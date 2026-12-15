const request = require('supertest');
const app = require('../src/app');
const Appointment = require('../src/models/Appointment');
const Availability = require('../src/models/Availability');
const { createUser } = require('./helpers');
const { addDays, cabinetNow, cabinetStart } = require('../src/services/availability');

// Prochain lundi (au moins 2 jours devant nous) et le mardi suivant
function nextMonday() {
  let date = addDays(cabinetNow().date, 2);
  while (new Date(`${date}T00:00:00Z`).getUTCDay() !== 1) date = addDays(date, 1);
  return date;
}

const MONDAY = nextMonday();
const TUESDAY = addDays(MONDAY, 1);
const WEDNESDAY = addDays(MONDAY, 2);

async function setup() {
  const dentist = await createUser('dentiste');
  await Availability.create({
    dentist: dentist.user.id,
    slotDuration: 30,
    weekly: [{ day: 1, start: '09:00', end: '11:00' }, { day: 2, start: '14:00', end: '16:00' }],
    closedDays: [{ date: WEDNESDAY, reason: 'Conge' }]
  });
  const patient = await createUser('patient');
  const book = async (who, date, start) =>
    (await request(app).post('/api/appointments').set(who.auth).send({ dentist: dentist.user.id, date, start }).expect(201)).body.appointment;
  const move = (who, id, data) => request(app).patch(`/api/appointments/${id}`).set(who.auth).send(data);
  return { dentist, patient, book, move };
}

const raw = (id) => Appointment.findById(id).select('+startsAt +reminderSms').lean();

beforeAll(() => Appointment.init());

describe('PATCH /api/appointments/:id (le patient deplace son rendez-vous)', () => {
  it('deplace vers un creneau libre, libere l ancien creneau et reprogramme le rappel', async () => {
    const { dentist, patient, book, move } = await setup();
    const rdv = await book(patient, MONDAY, '09:30');

    const { body, headers } = await move(patient, rdv.id, { date: TUESDAY, start: '14:00' }).expect(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(body.appointment).toMatchObject({ id: rdv.id, date: TUESDAY, start: '14:00', end: '14:30', status: 'confirme' });
    expect(body.appointment.dentist).toMatchObject({ id: dentist.user.id });

    const saved = await raw(rdv.id);
    expect(saved.startsAt).toEqual(cabinetStart(TUESDAY, '14:00'));
    expect(saved.reminderSms.attempts).toBe(0);
    expect(saved.reminderSms.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() - 1000);

    const free = async (date) => (await request(app).get(`/api/availability/${dentist.user.id}/slots?from=${date}&to=${date}`).set(patient.auth)).body.days[0].slots.map((s) => s.start);
    expect(await free(MONDAY)).toContain('09:30');
    expect(await free(TUESDAY)).not.toContain('14:00');
  });

  it('ne change rien quand le creneau demande est le creneau actuel', async () => {
    const { patient, book, move } = await setup();
    const rdv = await book(patient, MONDAY, '09:30');
    const { body } = await move(patient, rdv.id, { date: MONDAY, start: '09:30' }).expect(200);
    expect(body.appointment).toMatchObject({ date: MONDAY, start: '09:30' });
    expect(await Appointment.countDocuments()).toBe(1);
  });

  it('refuse un creneau deja pris (409) et laisse le rendez-vous en place', async () => {
    const { patient, book, move } = await setup();
    const other = await createUser('patient');
    const rdv = await book(patient, MONDAY, '09:30');
    await book(other, TUESDAY, '14:00');
    await move(patient, rdv.id, { date: TUESDAY, start: '14:00' }).expect(409);
    expect(await raw(rdv.id)).toMatchObject({ date: MONDAY, start: '09:30' });
  });

  it('accepte une seule demande quand deux patients visent le meme creneau libre', async () => {
    const { patient, book, move } = await setup();
    const other = await createUser('patient');
    const a = await book(patient, MONDAY, '09:00');
    const b = await book(other, MONDAY, '09:30');
    const results = await Promise.all([
      move(patient, a.id, { date: TUESDAY, start: '15:00' }),
      move(other, b.id, { date: TUESDAY, start: '15:00' })
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('refuse un creneau hors disponibilites, ferme, passe ou mal ecrit (400)', async () => {
    const { patient, book, move } = await setup();
    const rdv = await book(patient, MONDAY, '09:30');
    await move(patient, rdv.id, { date: TUESDAY, start: '14:10' }).expect(400);
    await move(patient, rdv.id, { date: TUESDAY, start: '09:00' }).expect(400);
    await move(patient, rdv.id, { date: WEDNESDAY, start: '09:00' }).expect(400);
    await move(patient, rdv.id, { date: '2020-01-06', start: '09:00' }).expect(400);
    await move(patient, rdv.id, { date: '2030-02-30', start: '09:00' }).expect(400);
    await move(patient, rdv.id, { date: TUESDAY, start: '2pm' }).expect(400);
    await move(patient, rdv.id, {}).expect(400);
    expect(await raw(rdv.id)).toMatchObject({ date: MONDAY, start: '09:30' });
  });

  it('refuse de deplacer un rendez-vous annule ou deja passe (409)', async () => {
    const { dentist, patient, book, move } = await setup();
    const cancelled = await book(patient, MONDAY, '09:00');
    await Appointment.updateOne({ _id: cancelled.id }, { status: 'annule' });
    await move(patient, cancelled.id, { date: TUESDAY, start: '14:00' }).expect(409);

    const past = await Appointment.create({
      patient: patient.user.id, dentist: dentist.user.id, date: '2020-01-06', start: '09:00', end: '09:30',
      startsAt: new Date('2020-01-06T09:00:00Z')
    });
    await move(patient, past.id, { date: TUESDAY, start: '14:00' }).expect(409);
  });

  it('repond 404 pour le rendez-vous d un autre patient ou inconnu, 400 pour un identifiant invalide', async () => {
    const { patient, book, move } = await setup();
    const other = await createUser('patient');
    const rdv = await book(patient, MONDAY, '09:30');
    await move(other, rdv.id, { date: TUESDAY, start: '14:00' }).expect(404);
    await move(patient, '507f1f77bcf86cd799439011', { date: TUESDAY, start: '14:00' }).expect(404);
    await move(patient, 'abc', { date: TUESDAY, start: '14:00' }).expect(400);
    expect(await raw(rdv.id)).toMatchObject({ date: MONDAY, start: '09:30' });
  });

  it('repond 401 sans connexion et 403 au personnel', async () => {
    const { patient, book } = await setup();
    const rdv = await book(patient, MONDAY, '09:30');
    await request(app).patch(`/api/appointments/${rdv.id}`).send({ date: TUESDAY, start: '14:00' }).expect(401);
    for (const role of ['dentiste', 'assistant', 'admin']) {
      const { auth } = await createUser(role);
      await request(app).patch(`/api/appointments/${rdv.id}`).set(auth).send({ date: TUESDAY, start: '14:00' }).expect(403);
    }
    expect(await raw(rdv.id)).toMatchObject({ date: MONDAY, start: '09:30' });
  });
});

describe('Agenda du dentiste : le deplacement met a jour l heure exacte et le rappel', () => {
  it('recalcule startsAt et reprogramme le rappel SMS', async () => {
    const { dentist, patient, book } = await setup();
    const rdv = await book(patient, MONDAY, '09:30');
    await request(app).patch(`/api/agenda/${rdv.id}`).set(dentist.auth).send({ date: TUESDAY, start: '14:00' }).expect(200);

    const saved = await raw(rdv.id);
    expect(saved.startsAt).toEqual(cabinetStart(TUESDAY, '14:00'));
    expect(saved.reminderSms.attempts).toBe(0);
    expect(saved.reminderSms.nextAttemptAt).toEqual(new Date(cabinetStart(TUESDAY, '14:00').getTime() - 24 * 3600 * 1000));
  });
});