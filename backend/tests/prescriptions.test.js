const request = require('supertest');
const app = require('../src/app');
const Patient = require('../src/models/Patient');
const AccessLog = require('../src/models/AccessLog');
const { Prescription } = require('../src/models/Prescription');
const { createUser } = require('./helpers');

const items = [
  { medication: 'Amoxicilline 1g', dosage: '1 comprimé matin et soir', duration: '6 jours' },
  { medication: 'Paracétamol 1000mg', dosage: '1 comprimé en cas de douleur (max 3/jour)', duration: '4 jours' }
];

async function setup() {
  const dentist = await createUser('dentiste');
  const patient = await createUser('patient');
  const assistant = await createUser('assistant');
  const makeRecord = () => Patient.create({
    firstName: 'Nora', lastName: 'Démo', birthDate: '1995-04-06', phone: '0600000000', createdBy: dentist.user.id
  });
  const record = await makeRecord();
  await patient.user.updateOne({ patientRecord: record.id });
  return {
    dentist,
    patient,
    assistant,
    record,
    makeRecord,
    endpoint: `/api/patients/${record.id}/prescriptions`
  };
}

const create = (endpoint, actor, payload = { items, notes: 'À prendre pendant les repas' }) =>
  request(app).post(endpoint).set(actor.auth).send(payload);

describe('Ordonnances numériques et PDF (MTD-26)', () => {
  it('crée une ordonnance numérotée, chiffre son contenu et trace la création', async () => {
    const { dentist, endpoint, record } = await setup();
    const { body } = await create(endpoint, dentist).expect(201);
    expect(body.prescription).toMatchObject({
      number: expect.stringMatching(/^ORD-\d{4}-00001$/),
      verificationCode: expect.stringMatching(/^[0-9a-f]{32}$/),
      items,
      notes: 'À prendre pendant les repas'
    });
    expect(body.prescription.itemsEnc).toBeUndefined();
    expect(body.prescription.notesEnc).toBeUndefined();

    const raw = await Prescription.collection.findOne({});
    expect(raw.itemsEnc).toMatch(/^enc:v1:/);
    expect(raw.notesEnc).toMatch(/^enc:v1:/);
    expect(JSON.stringify(raw)).not.toContain('Amoxicilline');
    expect(JSON.stringify(raw)).not.toContain('repas');

    const updatedPatient = await Patient.findById(record.id);
    expect(updatedPatient.history.some((h) => h.fields.includes('ordonnance'))).toBe(true);
    expect(await AccessLog.exists({ patient: record.id, user: dentist.user.id, action: 'creation', fields: 'ordonnance' }))
      .not.toBeNull();

    const list = await request(app).get(endpoint).set(dentist.auth).expect(200);
    expect(list.body.prescriptions).toEqual([body.prescription]);
  });

  it('valide les champs, refuse les accès non autorisés et laisse lire l’assistant', async () => {
    const { dentist, patient, assistant, endpoint } = await setup();
    for (const invalid of [
      [],
      [{ medication: '', dosage: '1/j', duration: '3j' }],
      [{ medication: 'Ibuprofène', dosage: '   ', duration: '3j' }],
      [{ medication: 'Ibuprofène', dosage: '1/j', duration: '' }],
      [{ medication: 'x'.repeat(151), dosage: '1/j', duration: '3j' }]
    ]) {
      await create(endpoint, dentist, { items: invalid }).expect(400);
    }
    await create('/api/patients/507f1f77bcf86cd799439011/prescriptions', dentist).expect(404);
    await create(endpoint, patient).expect(403);
    await create(endpoint, assistant).expect(403);
    await request(app).get(endpoint).expect(401);
    expect(await Prescription.countDocuments()).toBe(0);

    const { body: { prescription } } = await create(endpoint, dentist).expect(201);
    const assistantList = await request(app).get(endpoint).set(assistant.auth).expect(200);
    expect(assistantList.body.prescriptions).toHaveLength(1);
    const staffPdf = await request(app).get(`${endpoint}/${prescription.id}/pdf`).set(assistant.auth).expect(200)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', `attachment; filename="ordonnance-${prescription.number}.pdf"`);
    expect(staffPdf.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('réserve la liste et le PDF au patient rattaché au dossier et journalise le téléchargement', async () => {
    const { dentist, patient, record, endpoint, makeRecord } = await setup();
    const { body: { prescription } } = await create(endpoint, dentist).expect(201);
    const otherRecord = await makeRecord();
    const other = await createUser('patient', { patientRecord: otherRecord.id });
    const unlinked = await createUser('patient');
    const mine = '/api/me/dossier/prescriptions';
    const pdf = `${mine}/${prescription.id}/pdf`;

    await request(app).get(pdf).expect(401);
    await request(app).get(pdf).set(dentist.auth).expect(403);
    await request(app).get(pdf).set(other.auth).expect(404);
    await request(app).get(mine).set(unlinked.auth).expect(404);
    expect((await request(app).get(mine).set(other.auth).expect(200)).body.prescriptions).toEqual([]);

    const list = await request(app).get(mine).set(patient.auth).expect(200).expect('Cache-Control', 'no-store');
    expect(list.body.prescriptions).toEqual([prescription]);

    const file = await request(app).get(pdf).set(patient.auth).expect(200)
      .expect('Content-Type', /application\/pdf/)
      .expect('Content-Disposition', `attachment; filename="ordonnance-${prescription.number}.pdf"`);
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(file.body.length).toBeGreaterThan(2000);
    expect(await AccessLog.exists({ patient: record.id, user: patient.user.id, action: 'export-pdf', fields: 'ordonnance' }))
      .not.toBeNull();
  });

  it('vérifie publiquement le code QR sans divulguer de données médicales', async () => {
    const { dentist, endpoint } = await setup();
    const { body: { prescription } } = await create(endpoint, dentist).expect(201);

    const { body } = await request(app)
      .get(`/api/prescriptions/verify/${prescription.verificationCode}`)
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(body).toMatchObject({
      valid: true,
      number: prescription.number,
      lineCount: 2
    });
    expect(body.items).toBeUndefined();
    expect(body.notes).toBeUndefined();
    expect(body.patient).toBeUndefined();

    await request(app).get('/api/prescriptions/verify/not-a-hex-code').expect(400);
    await request(app).get('/api/prescriptions/verify/00000000000000000000000000000000').expect(404);
  });
});
