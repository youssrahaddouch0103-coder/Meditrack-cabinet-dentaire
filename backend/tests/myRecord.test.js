const request = require('supertest');
const app = require('../src/app');
const Patient = require('../src/models/Patient');
const User = require('../src/models/User');
const AccessLog = require('../src/models/AccessLog');
const { createUser } = require('./helpers');

async function setup() {
  const dentist = await createUser('dentiste');
  const patient = await Patient.create({
    firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01', phone: '0600000000',
    allergies: ['Pénicilline'], medicalHistory: ['Diabète'], ongoingTreatments: [], createdBy: dentist.user.id
  });
  const account = await createUser('patient', { email: 'sara@example.com' });
  return { dentist, patient, account };
}

describe('Rattachement du compte patient (dentiste)', () => {
  it('rattache un compte patient existant par e-mail, puis le renvoie', async () => {
    const { dentist, patient } = await setup();
    const { body } = await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth)
      .send({ email: ' SARA@example.com ' }).expect(200);
    expect(body.account.email).toBe('sara@example.com');
    const got = await request(app).get(`/api/patients/${patient.id}/account`).set(dentist.auth).expect(200);
    expect(got.body.account.email).toBe('sara@example.com');
  });

  it('refuse une adresse sans compte patient, ou un compte du personnel', async () => {
    const { dentist, patient } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'inconnu@example.com' }).expect(404);
    const staff = await createUser('assistant');
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: staff.user.email }).expect(404);
  });

  it('empêche de rattacher un compte à deux dossiers, ou deux comptes au même dossier', async () => {
    const { dentist, patient, account } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);
    const other = await Patient.create({ firstName: 'Omar', lastName: 'Chraibi', birthDate: '1985-01-01', phone: '0600000001', createdBy: dentist.user.id });
    await request(app).put(`/api/patients/${other.id}/account`).set(dentist.auth).send({ email: account.user.email }).expect(409);
    await createUser('patient', { email: 'autre@example.com' });
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'autre@example.com' }).expect(409);
  });

  it('détache le compte', async () => {
    const { dentist, patient, account } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);
    await request(app).delete(`/api/patients/${patient.id}/account`).set(dentist.auth).expect(204);
    expect((await User.findById(account.user.id)).patientRecord).toBeUndefined();
  });

  it('répond 404 pour un dossier inconnu', async () => {
    const { dentist } = await setup();
    await request(app).get('/api/patients/507f1f77bcf86cd799439011/account').set(dentist.auth).expect(404);
  });

  it.each(['assistant', 'patient', 'admin'])('refuse le rattachement au rôle %s', async (role) => {
    const { patient } = await setup();
    const { auth } = await createUser(role);
    await request(app).put(`/api/patients/${patient.id}/account`).set(auth).send({ email: 'sara@example.com' }).expect(403);
  });
});

describe('GET /api/me/dossier (patient)', () => {
  it('renvoie uniquement son propre dossier, sans historique interne', async () => {
    const { dentist, patient, account } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);
    const { body, headers } = await request(app).get('/api/me/dossier').set(account.auth).expect(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(body.patient).toMatchObject({ lastName: 'Alaoui', allergies: ['Pénicilline'], fileNumber: patient.fileNumber });
    expect(body.patient).not.toHaveProperty('history');
  });

  it("répond 404 avec un message clair tant que le dossier n'est pas rattaché", async () => {
    const { account } = await setup();
    const { body } = await request(app).get('/api/me/dossier').set(account.auth).expect(404);
    expect(body.message).toMatch(/rattacher/);
  });

  it("n'offre aucune route de modification au patient", async () => {
    const { dentist, patient, account } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);
    await request(app).put(`/api/patients/${patient.id}`).set(account.auth).send({ allergies: [] }).expect(403);
    await request(app).get(`/api/patients/${patient.id}`).set(account.auth).expect(403);
    await request(app).put('/api/me/dossier').set(account.auth).send({ allergies: [] }).expect(404);
  });

  it.each(['dentiste', 'assistant', 'admin'])("refuse l'espace patient au rôle %s", async (role) => {
    const { auth } = await createUser(role);
    await request(app).get('/api/me/dossier').set(auth).expect(403);
  });

  it('exporte la fiche en PDF', async () => {
    const { dentist, patient, account } = await setup();
    await request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);
    const res = await request(app).get('/api/me/dossier/pdf').set(account.auth)
      .buffer(true).parse((r, cb) => { const d = []; r.on('data', (c) => d.push(c)); r.on('end', () => cb(null, Buffer.concat(d))); })
      .expect(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain(`dossier-${patient.fileNumber}.pdf`);
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuse le PDF sans dossier rattaché', async () => {
    const { account } = await setup();
    await request(app).get('/api/me/dossier/pdf').set(account.auth).expect(404);
  });
});
describe("Journal des acces : acces du patient (MTD-61)", () => {
  const link = (dentist, patient) =>
    request(app).put(`/api/patients/${patient.id}/account`).set(dentist.auth).send({ email: 'sara@example.com' }).expect(200);

  it('inscrit la consultation et l export PDF du patient, visibles par le dentiste', async () => {
    const { dentist, patient, account } = await setup();
    await link(dentist, patient);
    await request(app).get('/api/me/dossier').set(account.auth).expect(200);
    await request(app).get('/api/me/dossier/pdf').set(account.auth)
      .buffer(true).parse((r, cb) => { const d = []; r.on('data', (c) => d.push(c)); r.on('end', () => cb(null, Buffer.concat(d))); })
      .expect(200);

    const { body } = await request(app).get(`/api/patients/${patient.id}/access-log`).set(dentist.auth).expect(200);
    expect(body.entries.map((e) => e.action).sort()).toEqual(['consultation', 'export-pdf']);
    body.entries.forEach((e) => expect(e.user.id).toBe(account.user.id));
    expect(JSON.stringify(body)).not.toContain('nicilline');
  });

  it("n'inscrit rien quand le patient n'a pas de dossier rattache", async () => {
    const { account } = await setup();
    await request(app).get('/api/me/dossier').set(account.auth).expect(404);
    await request(app).get('/api/me/dossier/pdf').set(account.auth).expect(404);
    expect(await AccessLog.countDocuments()).toBe(0);
  });

  it("n'inscrit rien pour un acces refuse", async () => {
    const { dentist, patient } = await setup();
    await link(dentist, patient);
    const { auth } = await createUser('assistant');
    await request(app).get('/api/me/dossier').set(auth).expect(403);
    expect(await AccessLog.countDocuments()).toBe(0);
  });
});
