const request = require('supertest');
const app = require('../src/app');
const seed = require('../src/seed/seed');
const seedDemo = require('../src/seed/demo');
const Appointment = require('../src/models/Appointment');
const Consultation = require('../src/models/Consultation');
const Patient = require('../src/models/Patient');
const Supply = require('../src/models/Supply');
const User = require('../src/models/User');
const { Prescription } = require('../src/models/Prescription');
const { TreatmentPlan } = require('../src/models/TreatmentPlan');

const quiet = () => {};
const login = (email) => request(app).post('/api/auth/login').send({ email, password: 'Demo12345!' });

describe('Données de démonstration (npm run seed:demo)', () => {
  beforeAll(() => Appointment.init());

  it('exige le seed de base', async () => {
    await expect(seedDemo({ password: 'Demo12345!', log: quiet })).rejects.toThrow(/seed de base/);
  });

  it('remplit tous les modules, sans doublon au second lancement', async () => {
    await seed({ doctorPassword: 'Demo12345!', log: quiet });
    const report = await seedDemo({ password: 'Demo12345!', log: quiet });
    expect(report).toMatchObject({ created: true, patients: 5, appointments: 18, consultations: 5 });

    expect(await Patient.countDocuments()).toBe(5);
    expect(await User.countDocuments({ role: 'patient', patientRecord: { $exists: true } })).toBe(4);
    expect(await User.exists({ email: 'assistant@meditrack.ma', role: 'assistant' })).toBeTruthy();
    expect(await Appointment.countDocuments({ status: 'annule' })).toBe(3);
    expect(await Consultation.countDocuments()).toBe(5);
    expect(await Prescription.countDocuments()).toBe(1);
    expect(await TreatmentPlan.countDocuments()).toBe(2);
    expect(await Supply.countDocuments({ $expr: { $lt: ['$quantity', '$minimumQuantity'] } })).toBe(2);

    // Aucun e-mail ni SMS en attente pour les rendez-vous de démo
    const pending = await Appointment.countDocuments({ $or: [{ confirmationEmail: { $exists: true } }, { reminderSms: { $exists: true } }] });
    expect(pending).toBe(0);

    // Données médicales chiffrées comme le reste de l'application
    const raw = await Patient.collection.findOne({ email: 'sara.alaoui@example.com' });
    expect(raw.allergiesEnc).toMatch(/^enc:v1:/);
    expect(JSON.stringify(raw)).not.toContain('Pénicilline');

    expect(await seedDemo({ password: 'Demo12345!', log: quiet })).toEqual({ created: false });
    expect(await Appointment.countDocuments()).toBe(18);
  });

  it('crée des comptes utilisables dans la démo', async () => {
    await seed({ doctorPassword: 'Demo12345!', log: quiet });
    await seedDemo({ password: 'Demo12345!', log: quiet });
    for (const email of ['assistant@meditrack.ma', 'nadia.berrada@meditrack.ma', 'sara.alaoui@example.com']) {
      const res = await login(email);
      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
    }
    const sara = await login('sara.alaoui@example.com');
    const record = await request(app).get('/api/me/dossier').set({ Authorization: `Bearer ${sara.body.token}` });
    expect(record.status).toBe(200);
  });
});
