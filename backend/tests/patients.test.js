const request = require('supertest');
const app = require('../src/app');
const Patient = require('../src/models/Patient');
const { createUser } = require('./helpers');

const valid = {
  firstName: ' Camille ',
  lastName: 'Exemple',
  birthDate: '1998-02-28',
  email: 'CAMILLE@EXAMPLE.COM',
  phone: '+212 600 000 000',
  address: 'Adresse de test',
  medicalHistory: ['Antécédent fictif'],
  allergies: ['Allergie fictive'],
  ongoingTreatments: ['Traitement fictif']
};

describe('POST /api/patients', () => {
  it('enregistre le dossier, son créateur et les 32 dents FDI à initialiser', async () => {
    const { user, auth } = await createUser('dentiste');
    const { body, headers } = await request(app).post('/api/patients').set(auth)
      .send({ ...valid, odontogram: [], createdBy: null }).expect(201);

    expect(headers['cache-control']).toBe('no-store');
    expect(body.patient).toMatchObject({
      ...valid,
      firstName: 'Camille',
      email: 'camille@example.com',
      birthDate: '1998-02-28T00:00:00.000Z',
      createdBy: user.id
    });
    expect(body.patient.odontogram.map(({ number }) => number)).toEqual([
      11, 12, 13, 14, 15, 16, 17, 18,
      21, 22, 23, 24, 25, 26, 27, 28,
      31, 32, 33, 34, 35, 36, 37, 38,
      41, 42, 43, 44, 45, 46, 47, 48
    ]);
    expect(body.patient.odontogram.every(({ status }) => status === 'non-renseigne')).toBe(true);
    const saved = await Patient.findById(body.patient.id);
    expect(JSON.parse(JSON.stringify(saved))).toEqual(body.patient);
  });

  it('accepte les coordonnées par téléphone seul et les rubriques médicales vides', async () => {
    const { auth } = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(auth).send({
      firstName: 'Camille', lastName: 'Exemple', birthDate: '1998-02-28', phone: '0600000000'
    }).expect(201);
    expect(body.patient).toMatchObject({ medicalHistory: [], allergies: [], ongoingTreatments: [] });
  });

  it('accepte les coordonnées par e-mail seul', async () => {
    const { auth } = await createUser('dentiste');
    const { phone, ...data } = valid;
    await request(app).post('/api/patients').set(auth).send(data).expect(201);
  });

  it('signale les champs obligatoires, dont un moyen de contact', async () => {
    const { auth } = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(auth).send({ firstName: ' ' }).expect(400);
    expect(body.details.map(({ field }) => field)).toEqual(
      expect.arrayContaining(['firstName', 'lastName', 'birthDate', 'phone'])
    );
    expect(await Patient.countDocuments()).toBe(0);
  });

  it('refuse une date impossible ou future et des entrées médicales invalides', async () => {
    const { auth } = await createUser('dentiste');
    for (const fields of [
      { birthDate: '2023-02-29' },
      { birthDate: '9999-01-01' },
      { allergies: 'Texte libre' },
      { ongoingTreatments: [{}] }
    ]) {
      await request(app).post('/api/patients').set(auth).send({ ...valid, ...fields }).expect(400);
    }
    expect(await Patient.countDocuments()).toBe(0);
  });

  it('répond 401 sans connexion et ne crée aucun dossier', async () => {
    await request(app).post('/api/patients').send(valid).expect(401);
    expect(await Patient.countDocuments()).toBe(0);
  });

  it.each(['assistant', 'patient', 'admin'])('refuse la création au rôle %s', async (role) => {
    const { auth } = await createUser(role);
    await request(app).post('/api/patients').set(auth).send(valid).expect(403);
    expect(await Patient.countDocuments()).toBe(0);
  });
});

describe('Numéro de dossier', () => {
  it('attribue un numéro unique et croissant à chaque dossier', async () => {
    const { auth } = await createUser('dentiste');
    const first = await request(app).post('/api/patients').set(auth).send(valid).expect(201);
    const second = await request(app).post('/api/patients').set(auth).send(valid).expect(201);
    expect(first.body.patient.fileNumber).toMatch(/^P-\d{6}$/);
    expect(second.body.patient.fileNumber).not.toBe(first.body.patient.fileNumber);
    expect(Number(second.body.patient.fileNumber.slice(2))).toBe(Number(first.body.patient.fileNumber.slice(2)) + 1);
  });
});

describe('GET /api/patients', () => {
  async function seedPatients(dentist) {
    const names = [['Amine', 'Benali'], ['Sara', 'Alaoui'], ['Yasmine', 'Benjelloun'], ['Omar', 'Chraibi']];
    const created = [];
    for (const [firstName, lastName] of names) {
      created.push(await Patient.create({ firstName, lastName, birthDate: '1990-01-01', phone: '0600000000', createdBy: dentist.id }));
    }
    return created;
  }

  it('liste les dossiers triés par nom, avec la pagination', async () => {
    const { user, auth } = await createUser('dentiste');
    await seedPatients(user);
    const { body, headers } = await request(app).get('/api/patients?limit=3').set(auth).expect(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(body).toMatchObject({ page: 1, limit: 3, total: 4, pages: 2 });
    expect(body.patients.map((p) => p.lastName)).toEqual(['Alaoui', 'Benali', 'Benjelloun']);
    expect(body.patients[0]).not.toHaveProperty('medicalHistory');
    const page2 = await request(app).get('/api/patients?limit=3&page=2').set(auth).expect(200);
    expect(page2.body.patients.map((p) => p.lastName)).toEqual(['Chraibi']);
  });

  it('recherche par nom, prénom ou numéro de dossier, sans tenir compte de la casse', async () => {
    const { user, auth } = await createUser('assistant');
    const patients = await seedPatients(user);
    const byName = await request(app).get('/api/patients?search=benj').set(auth).expect(200);
    expect(byName.body.patients.map((p) => p.lastName)).toEqual(['Benjelloun']);
    const byFull = await request(app).get('/api/patients?search=amine%20ben').set(auth).expect(200);
    expect(byFull.body.patients.map((p) => p.lastName)).toEqual(['Benali']);
    const byNumber = await request(app).get(`/api/patients?search=${patients[3].fileNumber}`).set(auth).expect(200);
    expect(byNumber.body.patients.map((p) => p.lastName)).toEqual(['Chraibi']);
  });

  it('traite les caractères spéciaux de la recherche comme du texte', async () => {
    const { user, auth } = await createUser('dentiste');
    await seedPatients(user);
    const { body } = await request(app).get('/api/patients?search=.*').set(auth).expect(200);
    expect(body.total).toBe(0);
  });

  it('refuse une pagination invalide', async () => {
    const { auth } = await createUser('dentiste');
    await request(app).get('/api/patients?page=0').set(auth).expect(400);
    await request(app).get('/api/patients?limit=500').set(auth).expect(400);
  });

  it.each(['patient', 'admin'])('refuse la liste au rôle %s', async (role) => {
    const { auth } = await createUser(role);
    await request(app).get('/api/patients').set(auth).expect(403);
  });

  it('répond 401 sans connexion', async () => {
    await request(app).get('/api/patients').expect(401);
  });
});

describe('GET /api/patients/:id', () => {
  it('renvoie la fiche complète au dentiste et à l\'assistant(e)', async () => {
    const dentist = await createUser('dentiste');
    const { body: created } = await request(app).post('/api/patients').set(dentist.auth).send(valid).expect(201);
    for (const { auth } of [dentist, await createUser('assistant')]) {
      const { body } = await request(app).get(`/api/patients/${created.patient.id}`).set(auth).expect(200);
      expect(body.patient).toMatchObject({ fileNumber: created.patient.fileNumber, allergies: ['Allergie fictive'] });
      expect(body.patient.odontogram).toHaveLength(32);
      expect(body.patient.createdBy).toMatchObject({ firstName: 'Test', lastName: 'dentiste' });
    }
  });

  it('répond 404 pour un dossier inconnu et 400 pour un identifiant invalide', async () => {
    const { auth } = await createUser('dentiste');
    await request(app).get('/api/patients/507f1f77bcf86cd799439011').set(auth).expect(404);
    await request(app).get('/api/patients/abc').set(auth).expect(400);
  });

  it('refuse la fiche à un patient', async () => {
    const dentist = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(dentist.auth).send(valid).expect(201);
    const { auth } = await createUser('patient');
    await request(app).get(`/api/patients/${body.patient.id}`).set(auth).expect(403);
  });
});

describe('PUT /api/patients/:id', () => {
  async function createPatient(dentist) {
    return Patient.create({
      firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01', phone: '0600000000',
      allergies: ['Latex'], createdBy: dentist.id
    });
  }

  it('met à jour les rubriques médicales et l\'état d\'une dent, puis l\'inscrit dans l\'historique', async () => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    const { body, headers } = await request(app).put(`/api/patients/${patient.id}`).set(auth).send({
      medicalHistory: ['Diabète de type 2'],
      allergies: ['Pénicilline', 'Latex'],
      ongoingTreatments: ['Metformine'],
      odontogram: [{ number: 16, status: 'carie' }]
    }).expect(200);

    expect(headers['cache-control']).toBe('no-store');
    expect(body.patient).toMatchObject({
      medicalHistory: ['Diabète de type 2'],
      allergies: ['Pénicilline', 'Latex'],
      ongoingTreatments: ['Metformine']
    });
    expect(body.patient.odontogram.find((t) => t.number === 16).status).toBe('carie');
    expect(body.patient.odontogram.find((t) => t.number === 17).status).toBe('non-renseigne');
    expect(body.patient.history).toHaveLength(1);
    expect(body.patient.history[0].by).toMatchObject({ id: user.id, firstName: 'Test', lastName: 'dentiste' });
    expect(body.patient.history[0].fields).toEqual(['medicalHistory', 'allergies', 'ongoingTreatments', 'dent 16']);
    expect(new Date(body.patient.history[0].at).getTime()).toBeGreaterThan(Date.now() - 60000);

    const saved = await Patient.findById(patient.id);
    expect(saved.allergies).toEqual(['Pénicilline', 'Latex']);
    expect(saved.history).toHaveLength(1);
  });

  it('ne modifie que les rubriques envoyées', async () => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    const { body } = await request(app).put(`/api/patients/${patient.id}`).set(auth)
      .send({ ongoingTreatments: ['Aspirine'] }).expect(200);
    expect(body.patient.allergies).toEqual(['Latex']);
    expect(body.patient.ongoingTreatments).toEqual(['Aspirine']);
    expect(body.patient.history[0].fields).toEqual(['ongoingTreatments']);
  });

  it('ne recopie jamais les valeurs médicales dans l\'historique', async () => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    await request(app).put(`/api/patients/${patient.id}`).set(auth).send({ allergies: ['Pénicilline'] }).expect(200);
    const saved = await Patient.findById(patient.id).lean();
    expect(JSON.stringify(saved.history)).not.toContain('Pénicilline');
  });

  it('n\'ajoute rien à l\'historique quand rien n\'a changé', async () => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    const { body } = await request(app).put(`/api/patients/${patient.id}`).set(auth)
      .send({ allergies: ['Latex'], odontogram: [{ number: 11, status: 'non-renseigne' }] }).expect(200);
    expect(body.patient.history).toEqual([]);
  });

  it('conserve chaque modification dans l\'ordre, avec son auteur', async () => {
    const first = await createUser('dentiste');
    const second = await createUser('dentiste');
    const patient = await createPatient(first.user);
    await request(app).put(`/api/patients/${patient.id}`).set(first.auth).send({ allergies: ['Latex', 'Iode'] }).expect(200);
    await request(app).put(`/api/patients/${patient.id}`).set(second.auth)
      .send({ odontogram: [{ number: 36, status: 'couronne' }, { number: 37, status: 'saine' }] }).expect(200);
    const { body } = await request(app).get(`/api/patients/${patient.id}`).set(second.auth).expect(200);
    expect(body.patient.history.map((h) => h.by.id)).toEqual([first.user.id, second.user.id]);
    expect(body.patient.history[1].fields).toEqual(['dent 36', 'dent 37']);
  });

  it.each([
    ['aucune modification', {}],
    ['une liste d\'allergies qui n\'est pas une liste', { allergies: 'Latex' }],
    ['une entrée vide', { allergies: ['  '] }],
    ['une entrée trop longue', { medicalHistory: ['x'.repeat(301)] }],
    ['un numéro de dent inconnu', { odontogram: [{ number: 19, status: 'carie' }] }],
    ['un état de dent inconnu', { odontogram: [{ number: 16, status: 'cassee' }] }],
    ['la même dent deux fois', { odontogram: [{ number: 16, status: 'carie' }, { number: 16, status: 'saine' }] }]
  ])('refuse : %s', async (_label, payload) => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    await request(app).put(`/api/patients/${patient.id}`).set(auth).send(payload).expect(400);
    const saved = await Patient.findById(patient.id);
    expect(saved.allergies).toEqual(['Latex']);
    expect(saved.history).toHaveLength(0);
  });

  it('ignore les champs qui ne sont pas modifiables ici', async () => {
    const { user, auth } = await createUser('dentiste');
    const patient = await createPatient(user);
    const { body } = await request(app).put(`/api/patients/${patient.id}`).set(auth)
      .send({ allergies: ['Iode'], lastName: 'Pirate', history: [], createdBy: null }).expect(200);
    expect(body.patient.lastName).toBe('Alaoui');
    expect(body.patient.history).toHaveLength(1);
    expect(body.patient.createdBy).toMatchObject({ id: user.id });
  });

  it('répond 404 pour un dossier inconnu et 400 pour un identifiant invalide', async () => {
    const { auth } = await createUser('dentiste');
    await request(app).put('/api/patients/507f1f77bcf86cd799439011').set(auth).send({ allergies: ['Latex'] }).expect(404);
    await request(app).put('/api/patients/abc').set(auth).send({ allergies: ['Latex'] }).expect(400);
  });

  it('répond 401 sans connexion', async () => {
    const { user } = await createUser('dentiste');
    const patient = await createPatient(user);
    await request(app).put(`/api/patients/${patient.id}`).send({ allergies: [] }).expect(401);
  });

  it.each(['assistant', 'patient', 'admin'])('refuse la modification au rôle %s', async (role) => {
    const dentist = await createUser('dentiste');
    const patient = await createPatient(dentist.user);
    const { auth } = await createUser(role);
    await request(app).put(`/api/patients/${patient.id}`).set(auth).send({ allergies: ['Iode'] }).expect(403);
    const saved = await Patient.findById(patient.id);
    expect(saved.allergies).toEqual(['Latex']);
    expect(saved.history).toHaveLength(0);
  });
});
