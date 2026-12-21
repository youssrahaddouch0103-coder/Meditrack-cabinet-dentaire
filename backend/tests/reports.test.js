const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const Appointment = require('../src/models/Appointment');
const Specialty = require('../src/models/Specialty');
const User = require('../src/models/User');
const { createUser } = require('./helpers');
const { buildReport, toCsv } = require('../src/services/specialtyReport');

const URL = '/api/reports/specialties';
const PAST = '2020-01-06';
const FUTURE = '2030-01-07';

async function setup() {
  const tag = crypto.randomBytes(3).toString('hex');
  const ortho = await Specialty.create({ slug: `ortho-${tag}`, name: `Orthodontie ${tag}` });
  const implants = await Specialty.create({ slug: `implants-${tag}`, name: `Implantologie ${tag}` });
  const d1 = await createUser('dentiste');
  const d2 = await createUser('dentiste');
  await User.updateOne({ _id: d1.user.id }, { specialty: ortho._id });
  await User.updateOne({ _id: d2.user.id }, { specialty: implants._id });
  const patient = await createUser('patient');
  const rdv = (dentist, date, start, status = 'confirme') => Appointment.create({
    patient: patient.user.id, dentist: dentist.user.id, date, start, end: start, status
  });
  await rdv(d1, PAST, '09:00');
  await rdv(d1, PAST, '09:30');
  await rdv(d1, FUTURE, '09:00');
  await rdv(d1, FUTURE, '09:30', 'annule');
  await rdv(d2, '2020-02-03', '09:00');
  const admin = await createUser('admin');
  return { ortho, implants, admin };
}

const row = (body, specialty) => body.rows.find((r) => r.slug === specialty.slug);
const binary = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('GET /api/reports/specialties', () => {
  it('regroupe les rendez-vous par specialite avec les totaux', async () => {
    const { ortho, implants, admin } = await setup();
    const { body, headers } = await request(app).get(URL).set(admin.auth).expect(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(row(body, ortho)).toMatchObject({
      name: ortho.name, dentists: 1, total: 4, consultations: 2, upcoming: 1, cancelled: 1, cancellationRate: 25
    });
    expect(row(body, implants)).toMatchObject({
      dentists: 1, total: 1, consultations: 1, upcoming: 0, cancelled: 0, cancellationRate: 0
    });
    expect(body.totals).toMatchObject({ total: 5, consultations: 3, upcoming: 1, cancelled: 1, cancellationRate: 20 });
    expect(body.from).toBeNull();
    expect(body.to).toBeNull();
  });

  it('filtre par periode et garde les specialites sans rendez-vous a zero', async () => {
    const { ortho, implants, admin } = await setup();
    const future = await request(app).get(`${URL}?from=2030-01-01`).set(admin.auth).expect(200);
    expect(row(future.body, ortho)).toMatchObject({ total: 2, consultations: 0, upcoming: 1, cancelled: 1, cancellationRate: 50 });
    expect(row(future.body, implants)).toMatchObject({ total: 0, dentists: 0, cancellationRate: 0 });

    const feb = await request(app).get(`${URL}?from=2020-02-01&to=2020-02-28`).set(admin.auth).expect(200);
    expect(row(feb.body, ortho)).toMatchObject({ total: 0 });
    expect(row(feb.body, implants)).toMatchObject({ total: 1 });
    expect(feb.body).toMatchObject({ from: '2020-02-01', to: '2020-02-28' });
  });

  it('refuse une periode invalide (400)', async () => {
    const { admin } = await setup();
    for (const q of ['from=abc', 'from=2020-13-01', 'to=2030-02-30', 'from=2030-01-02&to=2030-01-01', 'from=2020-01-01&from=2020-01-02']) {
      await request(app).get(`${URL}?${q}`).set(admin.auth).expect(400);
    }
  });

  it('repond 401 sans connexion et 403 aux autres roles', async () => {
    await setup();
    await request(app).get(URL).expect(401);
    for (const role of ['patient', 'dentiste', 'assistant']) {
      const { auth } = await createUser(role);
      await request(app).get(URL).set(auth).expect(403);
      await request(app).get(`${URL}/csv`).set(auth).expect(403);
    }
    await request(app).get(`${URL}/csv`).expect(401);
  });
});

describe('GET /api/reports/specialties/csv', () => {
  it('telecharge le rapport en CSV compatible Excel', async () => {
    const { ortho, admin } = await setup();
    const res = await request(app).get(`${URL}/csv`).set(admin.auth).buffer(true).parse(binary).expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="rapport-specialites\.csv"/);
    expect([...res.body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);

    const lines = res.body.toString('utf8').split('\r\n');
    expect(lines[0]).toBe("\uFEFFSp\u00e9cialit\u00e9;Dentistes actifs;Rendez-vous;Consultations;\u00c0 venir;Annul\u00e9s;Taux d'annulation (%)");
    expect(lines).toContain(`${ortho.name};1;4;2;1;1;25`);
    expect(lines).toContain('Total;2;5;3;1;1;20');
  });

  it('applique la periode au CSV', async () => {
    const { ortho, admin } = await setup();
    const res = await request(app).get(`${URL}/csv?from=2030-01-01`).set(admin.auth).buffer(true).parse(binary).expect(200);
    expect(res.body.toString('utf8').split('\r\n')).toContain(`${ortho.name};1;2;0;1;1;50`);
  });
});

describe('buildReport et toCsv', () => {
  it('protege les cellules CSV (guillemets, point-virgule, formules) et calcule les taux', () => {
    const report = buildReport([
      { slug: 'x', name: 'A;"B"', dentists: 1, total: 2, consultations: 1, upcoming: 0, cancelled: 1 },
      { slug: 'y', name: '=cmd', dentists: 1, total: 1, consultations: 1, upcoming: 0, cancelled: 0 }
    ], [], {});
    const lines = toCsv(report).split('\r\n');
    expect(lines[1]).toBe('"A;""B""";1;2;1;0;1;50');
    expect(lines[2]).toBe("'=cmd;1;1;1;0;0;0");
    expect(lines[3]).toBe('Total;2;3;2;0;1;33,3');
  });

  it('nomme les rendez-vous sans specialite', () => {
    const report = buildReport([{ dentists: 1, total: 1, consultations: 0, upcoming: 1, cancelled: 0 }], [], {});
    expect(report.rows[0]).toMatchObject({ slug: null, name: 'Sans sp\u00e9cialit\u00e9' });
  });
});