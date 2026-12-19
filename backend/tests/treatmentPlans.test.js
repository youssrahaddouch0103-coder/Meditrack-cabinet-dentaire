const request = require('supertest');
const app = require('../src/app');
const Patient = require('../src/models/Patient');
const AccessLog = require('../src/models/AccessLog');
const { TreatmentPlan } = require('../src/models/TreatmentPlan');
const { createUser } = require('./helpers');

const items = [
  { tooth: 36, procedure: 'Soin de la molaire', sessions: 3, rateCents: 12345 },
  { tooth: 12, procedure: 'Contrôle', sessions: 1, rateCents: 2500 }
];

async function setup() {
  const dentist = await createUser('dentiste');
  const patient = await createUser('patient');
  const makeRecord = () => Patient.create({
    firstName: 'Nora', lastName: 'Démo', birthDate: '1995-04-06', phone: '0600000000', createdBy: dentist.user.id
  });
  const record = await makeRecord();
  await patient.user.updateOne({ patientRecord: record.id });
  return { dentist, patient, record, makeRecord, endpoint: `/api/patients/${record.id}/treatment-plans` };
}

const create = (endpoint, dentist, payload = { items }) => request(app).post(endpoint).set(dentist.auth).send(payload);

describe('Plan de traitement et devis (MTD-27)', () => {
  it('calcule les montants en centimes et chiffre les actes conservés dans le dossier', async () => {
    const { dentist, endpoint, record } = await setup();
    const { body } = await create(endpoint, dentist, { items, totalCents: 1, status: 'accepte' }).expect(201);
    expect(body.plan).toMatchObject({ status: 'propose', totalCents: 39535, version: 0 });
    expect(body.plan.items.map((item) => item.amountCents)).toEqual([37035, 2500]);

    const raw = await TreatmentPlan.collection.findOne({});
    expect(raw.itemsEnc).toMatch(/^enc:v1:/);
    expect(raw.items).toBeUndefined();
    expect(body.plan.itemsEnc).toBeUndefined();
    expect(await AccessLog.exists({ patient: record.id, user: dentist.user.id, action: 'creation' })).not.toBeNull();
    const list = await request(app).get(endpoint).set(dentist.auth).expect(200);
    expect(list.body.plans).toEqual([body.plan]);
  });

  it('refuse les actes invalides, un dossier absent et les autres rôles', async () => {
    const { dentist, patient, endpoint } = await setup();
    const assistant = await createUser('assistant');
    for (const invalid of [[], [null], [{ ...items[0], tooth: 99 }], [{ ...items[0], sessions: 1.5 }],
      [{ ...items[0], rateCents: -1 }], [{ ...items[0], procedure: '  ' }]]) {
      await create(endpoint, dentist, { items: invalid }).expect(400);
    }
    await create('/api/patients/507f1f77bcf86cd799439011/treatment-plans', dentist).expect(404);
    await create(endpoint, patient).expect(403);
    await request(app).get(endpoint).set(assistant.auth).expect(403);
    expect(await TreatmentPlan.countDocuments()).toBe(0);
  });

  it.each(['accepte', 'refuse'])('passe à %s et refuse les mises à jour périmées ou après clôture', async (status) => {
    const { endpoint, dentist, makeRecord } = await setup();
    const { body: { plan } } = await create(endpoint, dentist).expect(201);
    const update = (payload, url = `${endpoint}/${plan.id}`) => request(app).put(url).set(dentist.auth).send(payload);
    const amended = [{ ...items[0], sessions: 2 }];
    const { body } = await update({ items: amended, status: 'propose', version: 0 }).expect(200);
    expect(body.plan).toMatchObject({ status: 'propose', totalCents: 24690, version: 1 });
    await update({ items, status, version: 0 }).expect(409);
    const other = await makeRecord();
    await update({ items, status, version: 1 }, `/api/patients/${other.id}/treatment-plans/${plan.id}`).expect(404);
    const final = await update({ items: amended, status, version: 1 }).expect(200);
    expect(final.body.plan).toMatchObject({ totalCents: 24690, status, version: 2 });
    await update({ items, status: 'propose', version: 2 }).expect(409);
  });

  it('réserve la liste et le PDF au patient rattaché au dossier et journalise le téléchargement', async () => {
    const { dentist, patient, record, endpoint, makeRecord } = await setup();
    const { body: { plan } } = await create(endpoint, dentist).expect(201);
    const otherRecord = await makeRecord();
    const other = await createUser('patient', { patientRecord: otherRecord.id });
    const unlinked = await createUser('patient');
    const mine = '/api/me/dossier/treatment-plans';
    const pdf = `${mine}/${plan.id}/pdf`;

    await request(app).get(pdf).expect(401);
    await request(app).get(pdf).set(dentist.auth).expect(403);
    await request(app).get(pdf).set(other.auth).expect(404);
    await request(app).get(mine).set(unlinked.auth).expect(404);
    expect((await request(app).get(mine).set(other.auth).expect(200)).body.plans).toEqual([]);
    const list = await request(app).get(mine).set(patient.auth).expect(200).expect('Cache-Control', 'no-store');
    expect(list.body.plans).toEqual([plan]);
    const file = await request(app).get(pdf).set(patient.auth).expect(200)
      .expect('Content-Type', /application\/pdf/).expect('Content-Disposition', `attachment; filename="devis-${plan.id}.pdf"`);
    expect(file.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(await AccessLog.exists({ patient: record.id, user: patient.user.id, action: 'export-pdf' })).not.toBeNull();
  });
});
