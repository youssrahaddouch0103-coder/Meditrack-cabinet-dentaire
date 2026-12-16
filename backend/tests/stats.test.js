const request = require('supertest');
const app = require('../src/app');
const Appointment = require('../src/models/Appointment');
const { createUser } = require('./helpers');
const { addDays, cabinetNow } = require('../src/services/availability');
const { buildStats, mondayOf, monthStart } = require('../src/services/activityStats');

const NOW = { date: '2030-01-16', minutes: 12 * 60 }; // mercredi 16 janvier 2030, midi
const a = (date, start, status = 'confirme') => ({ date, start, status });

describe('Calcul des statistiques', () => {
  it('trouve le lundi et le début de mois', () => {
    expect(mondayOf('2030-01-16')).toBe('2030-01-14');
    expect(mondayOf('2030-01-13')).toBe('2030-01-07');
    expect(monthStart('2030-01-16', -5)).toBe('2029-08-01');
  });

  it('compte rendez-vous, consultations, annulations et à venir, avec le taux d’annulation', () => {
    const stats = buildStats([
      a('2030-01-14', '09:00'),
      a('2030-01-16', '11:00'),
      a('2030-01-16', '15:00'),
      a('2030-01-17', '09:00', 'annule'),
      a('2030-01-08', '10:00')
    ], 'semaine', NOW);
    expect(stats.totals).toEqual({ total: 5, consultations: 3, upcoming: 1, cancelled: 1, cancellationRate: 20, todayRemaining: 1 });
    expect(stats.series).toHaveLength(8);
    expect(stats.series[7]).toEqual({ key: '2030-01-14', total: 4, consultations: 2, upcoming: 1, cancelled: 1 });
    expect(stats.series[6]).toMatchObject({ key: '2030-01-07', total: 1, consultations: 1 });
    expect(stats.from).toBe('2029-11-26');
  });

  it('regroupe par mois sur 6 mois et ignore ce qui est plus ancien', () => {
    const stats = buildStats([a('2029-12-05', '09:00'), a('2030-01-02', '09:00', 'annule'), a('2029-01-01', '09:00')], 'mois', NOW);
    expect(stats.series.map((s) => s.key)).toEqual(['2029-08-01', '2029-09-01', '2029-10-01', '2029-11-01', '2029-12-01', '2030-01-01']);
    expect(stats.series[4].consultations).toBe(1);
    expect(stats.series[5].cancelled).toBe(1);
    expect(stats.totals.total).toBe(2);
    expect(stats.totals.cancellationRate).toBe(50);
  });

  it('renvoie un taux nul sans rendez-vous', () => {
    expect(buildStats([], 'semaine', NOW).totals.cancellationRate).toBe(0);
  });
});

describe('GET /api/stats/activity', () => {
  beforeAll(() => Appointment.init());

  it('ne compte que les rendez-vous du dentiste connecté', async () => {
    const dentist = await createUser('dentiste');
    const other = await createUser('dentiste');
    const patient = await createUser('patient');
    const today = cabinetNow().date;
    const base = { patient: patient.user.id, end: '09:30' };
    await Appointment.create([
      { ...base, dentist: dentist.user.id, date: addDays(today, -2), start: '09:00' },
      { ...base, dentist: dentist.user.id, date: addDays(today, -1), start: '09:00', status: 'annule' },
      { ...base, dentist: dentist.user.id, date: addDays(today, 2), start: '09:00' },
      { ...base, dentist: other.user.id, date: addDays(today, -2), start: '09:00' }
    ]);
    const { body } = await request(app).get('/api/stats/activity?period=mois').set(dentist.auth).expect(200);
    expect(body.period).toBe('mois');
    expect(body.totals).toMatchObject({ total: 3, consultations: 1, cancelled: 1, upcoming: 1 });
    expect(body.series).toHaveLength(6);
    const week = await request(app).get('/api/stats/activity').set(dentist.auth).expect(200);
    expect(week.body.series).toHaveLength(8);
  });

  it('refuse une période inconnue et les autres rôles', async () => {
    const dentist = await createUser('dentiste');
    await request(app).get('/api/stats/activity?period=annee').set(dentist.auth).expect(400);
    for (const role of ['patient', 'assistant', 'admin']) {
      const user = await createUser(role);
      await request(app).get('/api/stats/activity').set(user.auth).expect(403);
    }
  });
});
