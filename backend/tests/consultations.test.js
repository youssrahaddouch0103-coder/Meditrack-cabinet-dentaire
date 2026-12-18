const request = require('supertest');
const app = require('../src/app');
const Appointment = require('../src/models/Appointment');
const Consultation = require('../src/models/Consultation');
const Patient = require('../src/models/Patient');
const AccessLog = require('../src/models/AccessLog');
const { createUser } = require('./helpers');
const { addDays, cabinetNow } = require('../src/services/availability');

const TODAY = cabinetNow().date;
const YESTERDAY = addDays(TODAY, -1);
const TOMORROW = addDays(TODAY, 1);

const REPORT = {
  reason: 'Douleur molaire',
  examination: 'Carie profonde sur la 36, test au froid positif',
  diagnosis: 'Pulpite irréversible de la 36',
  notes: 'Dévitalisation prévue au prochain rendez-vous'
};

async function setup({ linked = true } = {}) {
  const dentist = await createUser('dentiste', { firstName: 'Tarik', lastName: '' });
  const account = await createUser('patient', { firstName: 'Sara', lastName: 'Alaoui' });
  const record = await Patient.create({
    firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01', phone: '0600000000', createdBy: dentist.user.id
  });
  if (linked) await account.user.updateOne({ patientRecord: record.id });
  const rdv = (extra = {}) => Appointment.create({
    patient: account.user.id, dentist: dentist.user.id, date: YESTERDAY, start: '09:00', end: '09:30', reason: 'Contrôle', ...extra
  });
  return { dentist, account, record, rdv };
}

beforeAll(() => Promise.all([Appointment.init(), Consultation.init()]));

describe('Compte-rendu de consultation (MTD-25)', () => {
  it("ouvre le rendez-vous sans compte-rendu, avec le dossier rattaché", async () => {
    const { dentist, record, rdv } = await setup();
    const a = await rdv();
    const { body } = await request(app).get(`/api/consultations/appointment/${a.id}`).set(dentist.auth).expect(200);
    expect(body.consultation).toBeNull();
    expect(body.appointment).toMatchObject({ date: YESTERDAY, start: '09:00', reason: 'Contrôle', patientRecord: record.id });
    expect(body.appointment.patient).toEqual({ firstName: 'Sara', lastName: 'Alaoui' });
  });

  it('enregistre le compte-rendu lié au rendez-vous et au dossier, chiffré en base', async () => {
    const { dentist, record, rdv } = await setup();
    const a = await rdv();
    const { body } = await request(app).post('/api/consultations').set(dentist.auth)
      .send({ appointmentId: a.id, ...REPORT }).expect(201);
    expect(body.consultation).toMatchObject({ ...REPORT, appointment: a.id, patient: record.id, date: YESTERDAY, start: '09:00' });

    const raw = await Consultation.collection.findOne({});
    expect(raw.diagnosisEnc).toMatch(/^enc:v1:/);
    expect(JSON.stringify(raw)).not.toContain('Pulpite');

    const again = await request(app).get(`/api/consultations/appointment/${a.id}`).set(dentist.auth).expect(200);
    expect(again.body.consultation.diagnosis).toBe(REPORT.diagnosis);
  });

  it("reprend le motif du rendez-vous et exige un diagnostic", async () => {
    const { dentist, rdv } = await setup();
    const a = await rdv();
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: a.id, diagnosis: '  ' }).expect(400);
    const { body } = await request(app).post('/api/consultations').set(dentist.auth)
      .send({ appointmentId: a.id, diagnosis: 'Gingivite' }).expect(201);
    expect(body.consultation).toMatchObject({ reason: 'Contrôle', examination: '', notes: '' });
  });

  it("apparaît dans l'historique du dossier et le journal des accès", async () => {
    const { dentist, record, rdv } = await setup();
    const a = await rdv();
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: a.id, ...REPORT }).expect(201);

    const { body } = await request(app).get(`/api/patients/${record.id}`).set(dentist.auth).expect(200);
    expect(body.patient.history.at(-1).fields).toEqual(['compte-rendu de consultation']);
    const log = await AccessLog.findOne({ patient: record.id, action: 'modification' });
    expect(log.fields).toEqual(['compte-rendu de consultation']);
  });

  it('liste les comptes-rendus du dossier, du plus récent au plus ancien', async () => {
    const { dentist, record, rdv } = await setup();
    const older = await rdv({ date: addDays(TODAY, -8) });
    const recent = await rdv();
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: older.id, diagnosis: 'Détartrage' }).expect(201);
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: recent.id, ...REPORT }).expect(201);

    const assistant = await createUser('assistant');
    const { body } = await request(app).get(`/api/patients/${record.id}/consultations`).set(assistant.auth).expect(200);
    expect(body.consultations.map((c) => c.diagnosis)).toEqual([REPORT.diagnosis, 'Détartrage']);
    expect(body.consultations[0].dentist).toMatchObject({ firstName: 'Tarik' });
  });

  it('modifie le compte-rendu, sans écrire dans l’historique si rien ne change', async () => {
    const { dentist, record, rdv } = await setup();
    const a = await rdv();
    const created = await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: a.id, ...REPORT }).expect(201);
    const id = created.body.consultation.id;

    const { body } = await request(app).put(`/api/consultations/${id}`).set(dentist.auth).send({ notes: 'Revoir dans 15 jours' }).expect(200);
    expect(body.consultation).toMatchObject({ diagnosis: REPORT.diagnosis, notes: 'Revoir dans 15 jours' });
    await request(app).put(`/api/consultations/${id}`).set(dentist.auth).send({ notes: 'Revoir dans 15 jours' }).expect(200);
    await request(app).put(`/api/consultations/${id}`).set(dentist.auth).send({ diagnosis: '' }).expect(400);

    const patient = await Patient.findById(record.id);
    expect(patient.history).toHaveLength(2);
  });

  it('refuse un rendez-vous à venir, annulé, déjà renseigné ou sans dossier rattaché', async () => {
    const { dentist, rdv } = await setup();
    const future = await rdv({ date: TOMORROW });
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: future.id, ...REPORT }).expect(400);
    const cancelled = await rdv({ start: '10:00', end: '10:30', status: 'annule' });
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: cancelled.id, ...REPORT }).expect(409);
    const done = await rdv({ start: '11:00', end: '11:30' });
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: done.id, ...REPORT }).expect(201);
    await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: done.id, ...REPORT }).expect(409);

    const other = await setup({ linked: false });
    const unlinked = await other.rdv();
    const res = await request(app).post('/api/consultations').set(other.dentist.auth).send({ appointmentId: unlinked.id, ...REPORT }).expect(409);
    expect(res.body.message).toMatch(/rattaché/);
  });

  it('est réservé au dentiste du rendez-vous', async () => {
    const { dentist, rdv } = await setup();
    const a = await rdv();
    const other = await createUser('dentiste');
    await request(app).get(`/api/consultations/appointment/${a.id}`).set(other.auth).expect(404);
    await request(app).post('/api/consultations').set(other.auth).send({ appointmentId: a.id, ...REPORT }).expect(404);

    const created = await request(app).post('/api/consultations').set(dentist.auth).send({ appointmentId: a.id, ...REPORT }).expect(201);
    await request(app).put(`/api/consultations/${created.body.consultation.id}`).set(other.auth).send({ notes: 'x' }).expect(404);

    for (const role of ['patient', 'assistant', 'admin']) {
      const user = await createUser(role);
      await request(app).post('/api/consultations').set(user.auth).send({ appointmentId: a.id, ...REPORT }).expect(403);
    }
    await request(app).get(`/api/consultations/appointment/${a.id}`).expect(401);
  });
});
