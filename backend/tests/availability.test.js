const request = require('supertest');
const app = require('../src/app');
const { createUser } = require('./helpers');
const Availability = require('../src/models/Availability');
const { buildSlots, findOverlap, addDays, cabinetNow } = require('../src/services/availability');

const week = {
  slotDuration: 30,
  weekly: [
    { day: 1, start: '09:00', end: '12:00' },
    { day: 1, start: '14:00', end: '16:00' },
    { day: 3, start: '09:00', end: '10:00' }
  ],
  closedDays: [{ date: '2030-01-07', reason: 'Congé' }]
};

describe('Calcul des créneaux', () => {
  const past = { date: '2000-01-01', minutes: 0 };

  it('découpe chaque plage selon la durée des créneaux', () => {
    // 2030-01-14 est un lundi
    const [day] = buildSlots(week, '2030-01-14', '2030-01-14', past);
    expect(day.slots).toHaveLength(10);
    expect(day.slots[0]).toEqual({ start: '09:00', end: '09:30' });
    expect(day.slots[5]).toEqual({ start: '11:30', end: '12:00' });
    expect(day.slots[6]).toEqual({ start: '14:00', end: '14:30' });
    expect(day.slots[9]).toEqual({ start: '15:30', end: '16:00' });
  });

  it("ne propose rien un jour fermé ni un jour sans plage", () => {
    const days = buildSlots(week, '2030-01-07', '2030-01-08', past);
    expect(days[0]).toMatchObject({ date: '2030-01-07', closed: true, reason: 'Congé', slots: [] });
    expect(days[1]).toMatchObject({ date: '2030-01-08', closed: false, slots: [] });
  });

  it("retire les créneaux déjà passés aujourd'hui et les jours passés", () => {
    const now = { date: '2030-01-14', minutes: 10 * 60 + 5 };
    const days = buildSlots(week, '2030-01-13', '2030-01-14', now);
    expect(days).toHaveLength(1);
    expect(days[0].slots[0]).toEqual({ start: '10:30', end: '11:00' });
  });

  it('repère les plages qui se chevauchent le même jour seulement', () => {
    expect(findOverlap(week.weekly)).toBeNull();
    expect(findOverlap([{ day: 2, start: '09:00', end: '12:00' }, { day: 3, start: '10:00', end: '11:00' }])).toBeNull();
    expect(findOverlap([{ day: 2, start: '09:00', end: '12:00' }, { day: 2, start: '11:30', end: '13:00' }])).not.toBeNull();
    expect(findOverlap([{ day: 2, start: '09:00', end: '12:00' }, { day: 2, start: '12:00', end: '13:00' }])).toBeNull();
  });
});

describe('API des disponibilités', () => {
  it('renvoie une configuration vide au premier accès, puis celle enregistrée', async () => {
    const dentist = await createUser('dentiste');
    const empty = await request(app).get('/api/availability/me').set(dentist.auth).expect(200);
    expect(empty.body.availability).toMatchObject({ slotDuration: 30, weekly: [], closedDays: [] });

    const saved = await request(app).put('/api/availability/me').set(dentist.auth).send(week).expect(200);
    expect(saved.body.availability.weekly).toHaveLength(3);
    expect(saved.body.availability.closedDays).toEqual([{ date: '2030-01-07', reason: 'Congé' }]);

    const again = await request(app).put('/api/availability/me').set(dentist.auth)
      .send({ ...week, slotDuration: 60, closedDays: [] }).expect(200);
    expect(again.body.availability.slotDuration).toBe(60);
    expect(again.body.availability.closedDays).toEqual([]);
    expect(again.body.availability.id).toBe(saved.body.availability.id);
  });

  it('refuse les plages qui se chevauchent', async () => {
    const dentist = await createUser('dentiste');
    const { body } = await request(app).put('/api/availability/me').set(dentist.auth).send({
      ...week,
      weekly: [{ day: 1, start: '09:00', end: '12:00' }, { day: 1, start: '11:00', end: '13:00' }]
    }).expect(400);
    expect(body.details[0].message).toMatch(/lundi se chevauchent/);
  });

  it('refuse une plage à l’envers, trop courte, une heure invalide, une durée inconnue ou une date en double', async () => {
    const dentist = await createUser('dentiste');
    const put = (data) => request(app).put('/api/availability/me').set(dentist.auth).send({ ...week, ...data });
    await put({ weekly: [{ day: 1, start: '12:00', end: '09:00' }] }).expect(400);
    await put({ weekly: [{ day: 1, start: '09:00', end: '09:15' }] }).expect(400);
    await put({ weekly: [{ day: 1, start: '9h', end: '12:00' }] }).expect(400);
    await put({ weekly: [{ day: 7, start: '09:00', end: '12:00' }] }).expect(400);
    await put({ slotDuration: 25 }).expect(400);
    await put({ closedDays: [{ date: '2030-01-07' }, { date: '2030-01-07' }] }).expect(400);
    await put({ closedDays: [{ date: '2030-02-30' }] }).expect(400);
  });

  it('réserve la gestion des disponibilités au dentiste', async () => {
    for (const role of ['assistant', 'patient', 'admin']) {
      const user = await createUser(role);
      await request(app).get('/api/availability/me').set(user.auth).expect(403);
      await request(app).put('/api/availability/me').set(user.auth).send(week).expect(403);
    }
    await request(app).get('/api/availability/me').expect(401);
  });

  it('donne les créneaux libres d’un dentiste à un patient connecté', async () => {
    const dentist = await createUser('dentiste');
    const everyDay = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: '08:00', end: '23:59' }));
    const closedDate = addDays(cabinetNow().date, 2);
    await request(app).put('/api/availability/me').set(dentist.auth)
      .send({ slotDuration: 60, weekly: everyDay, closedDays: [{ date: closedDate, reason: 'Formation' }] }).expect(200);

    const patient = await createUser('patient');
    const { body } = await request(app).get(`/api/availability/${dentist.user.id}/slots`).set(patient.auth).expect(200);
    expect(body.days).toHaveLength(7);
    expect(body.slotDuration).toBe(60);
    const closed = body.days.find((d) => d.date === closedDate);
    expect(closed).toMatchObject({ closed: true, reason: 'Formation', slots: [] });
    expect(body.days[3].slots.length).toBe(15);
  });

  it('refuse un dentiste inconnu et une période trop longue ou inversée', async () => {
    const patient = await createUser('patient');
    const dentist = await createUser('dentiste');
    const other = await createUser('assistant');
    await request(app).get(`/api/availability/${other.user.id}/slots`).set(patient.auth).expect(404);
    await request(app).get('/api/availability/123/slots').set(patient.auth).expect(400);
    const from = addDays(cabinetNow().date, 1);
    await request(app).get(`/api/availability/${dentist.user.id}/slots?from=${from}&to=${addDays(from, 40)}`).set(patient.auth).expect(400);
    await request(app).get(`/api/availability/${dentist.user.id}/slots?from=${from}&to=${addDays(from, -1)}`).set(patient.auth).expect(400);
    const ok = await request(app).get(`/api/availability/${dentist.user.id}/slots?from=${from}&to=${addDays(from, 2)}`).set(patient.auth).expect(200);
    expect(ok.body.days.map((d) => d.date)).toEqual([from, addDays(from, 1), addDays(from, 2)]);
    expect(ok.body.days.every((d) => d.slots.length === 0)).toBe(true);
  });
});

describe('GET /api/availability/dentists (MTD-32)', () => {
  it('liste les dentistes actifs qui ont publié des horaires, pour un utilisateur connecté', async () => {
    const withHours = await createUser('dentiste', { firstName: 'Nadia', lastName: 'Berrada', title: 'Orthodontiste' });
    const noHours = await createUser('dentiste', { firstName: 'Sans', lastName: 'Horaires' });
    const inactive = await createUser('dentiste', { firstName: 'Ancien', lastName: 'Dentiste', active: false });
    await Availability.create({ dentist: withHours.user.id, slotDuration: 30, weekly: [{ day: 1, start: '09:00', end: '12:00' }], closedDays: [] });
    await Availability.create({ dentist: noHours.user.id, slotDuration: 30, weekly: [], closedDays: [] });
    await Availability.create({ dentist: inactive.user.id, slotDuration: 30, weekly: [{ day: 1, start: '09:00', end: '12:00' }], closedDays: [] });

    const patient = await createUser('patient');
    const { body } = await request(app).get('/api/availability/dentists').set(patient.auth).expect(200);
    expect(body.dentists).toEqual([{ id: withHours.user.id, firstName: 'Nadia', lastName: 'Berrada', title: 'Orthodontiste', specialty: null }]);
    expect(body.dentists[0].email).toBeUndefined();
    await request(app).get('/api/availability/dentists').expect(401);
  });
});
