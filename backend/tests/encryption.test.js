const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const env = require('../src/config/env');
const encryptPatientMedicalFields = require('../src/migrations/encryptPatientMedicalFields');
const { encrypt, decrypt, encryptJson } = require('../src/utils/fieldCrypto');
const { createUser } = require('./helpers');

const sensitive = {
  firstName: 'Chiffre',
  lastName: 'Exemple',
  birthDate: '1995-03-12',
  phone: '+212 600 111 111',
  medicalHistory: ['Antécédent secret fictif'],
  allergies: ['Allergie secrète fictive'],
  ongoingTreatments: ['Traitement secret fictif']
};

describe('chiffrement AES des champs médicaux (MTD-19)', () => {
  it('chiffre puis déchiffre un texte, avec un IV différent à chaque fois', () => {
    const a = encrypt('Pénicilline');
    const b = encrypt('Pénicilline');
    expect(a).not.toEqual(b);
    expect(a).not.toContain('Pénicilline');
    expect(decrypt(a)).toBe('Pénicilline');
  });

  it('détecte un texte chiffré modifié', () => {
    const payload = encrypt('Latex');
    const last = payload.slice(-3);
    const tampered = payload.slice(0, -3) + (last === 'AAA' ? 'BBB' : 'AAA');
    expect(() => decrypt(tampered)).toThrow();
  });

  it('refuse de démarrer sans ENCRYPTION_KEY valide', () => {
    const original = env.encryptionKey;
    try {
      env.encryptionKey = '';
      expect(() => env.assertSecrets()).toThrow(/ENCRYPTION_KEY/);
      env.encryptionKey = 'trop-court';
      expect(() => env.assertSecrets()).toThrow(/ENCRYPTION_KEY/);
    } finally {
      env.encryptionKey = original;
    }
  });

  it('stocke les rubriques médicales chiffrées en base et les renvoie en clair', async () => {
    const { auth } = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(auth).send(sensitive).expect(201);

    expect(body.patient).toMatchObject({
      medicalHistory: sensitive.medicalHistory,
      allergies: sensitive.allergies,
      ongoingTreatments: sensitive.ongoingTreatments
    });
    expect(body.patient.allergiesEnc).toBeUndefined();

    const raw = await mongoose.connection.collection('patients')
      .findOne({ _id: new mongoose.Types.ObjectId(body.patient.id) });
    expect(raw.allergiesEnc.startsWith('enc:v1:')).toBe(true);
    expect(raw.allergies).toBeUndefined();
    expect(JSON.stringify(raw)).not.toMatch(/secr/);
  });

  it('chiffre aussi les modifications et les déchiffre dans la liste', async () => {
    const { auth } = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(auth).send(sensitive).expect(201);

    await request(app).put(`/api/patients/${body.patient.id}`).set(auth)
      .send({ allergies: ['Pénicilline fictive'] }).expect(200);

    const raw = await mongoose.connection.collection('patients')
      .findOne({ _id: new mongoose.Types.ObjectId(body.patient.id) });
    expect(JSON.stringify(raw)).not.toContain('Pénicilline');

    const list = await request(app).get('/api/patients?search=Chiffre').set(auth).expect(200);
    const found = list.body.patients.find((p) => p.id === body.patient.id);
    expect(found.allergies).toEqual(['Pénicilline fictive']);
  });
});

describe('migration des dossiers patients (MTD-19)', () => {
  it('préserve les rubriques existantes et ne rechiffre pas après un redémarrage', async () => {
    const { user, auth } = await createUser('dentiste');
    const patients = mongoose.connection.collection('patients');
    const { insertedId } = await patients.insertOne({
      ...sensitive,
      birthDate: new Date(sensitive.birthDate),
      createdBy: user._id
    });

    expect(await encryptPatientMedicalFields()).toBe(1);
    const migrated = await patients.findOne({ _id: insertedId });
    for (const field of ['medicalHistory', 'allergies', 'ongoingTreatments']) {
      expect(migrated[field]).toBeUndefined();
      expect(migrated[`${field}Enc`]).toMatch(/^enc:v1:/);
    }

    const { body } = await request(app).get(`/api/patients/${insertedId}`).set(auth).expect(200);
    expect(body.patient).toMatchObject({
      medicalHistory: sensitive.medicalHistory,
      allergies: sensitive.allergies,
      ongoingTreatments: sensitive.ongoingTreatments
    });
    expect(await encryptPatientMedicalFields()).toBe(0);
    expect(await patients.findOne({ _id: insertedId })).toEqual(migrated);
  });

  it('conserve une rubrique déjà chiffrée quand une ancienne valeur coexiste', async () => {
    const patients = mongoose.connection.collection('patients');
    const allergiesEnc = encryptJson(['Allergie fictive à jour']);
    const { insertedId } = await patients.insertOne({
      allergies: ['Allergie fictive obsolète'],
      allergiesEnc,
      medicalHistory: null,
      medicalHistoryEnc: null
    });

    expect(await encryptPatientMedicalFields()).toBe(1);
    const migrated = await patients.findOne({ _id: insertedId });
    expect(migrated.allergiesEnc).toBe(allergiesEnc);
    expect(migrated.allergies).toBeUndefined();
    expect(migrated.medicalHistory).toBeUndefined();
    expect(migrated.medicalHistoryEnc).toMatch(/^enc:v1:/);
  });

  it('garde le document intact si une rubrique préexistante est illisible', async () => {
    const patients = mongoose.connection.collection('patients');
    const original = {
      medicalHistory: ['Antécédent fictif'],
      allergies: ['Allergie fictive historique'],
      allergiesEnc: 'chiffrement-invalide'
    };
    const { insertedId } = await patients.insertOne(original);

    await expect(encryptPatientMedicalFields()).rejects.toThrow();
    expect(await patients.findOne({ _id: insertedId })).toEqual({ ...original, _id: insertedId });
  });
});

describe('journal des accès (MTD-19)', () => {
  it('enregistre création, consultation et modification, sans valeurs médicales', async () => {
    const { user, auth } = await createUser('dentiste');
    const { body } = await request(app).post('/api/patients').set(auth).send(sensitive).expect(201);
    const id = body.patient.id;

    await request(app).get(`/api/patients/${id}`).set(auth).expect(200);
    await request(app).put(`/api/patients/${id}`).set(auth).send({ allergies: ['Latex fictif'] }).expect(200);

    const res = await request(app).get(`/api/patients/${id}/access-log`).set(auth).expect(200);
    expect(res.body.entries.map((e) => e.action).sort()).toEqual(['consultation', 'creation', 'modification']);
    expect(res.body.entries[0].user.id).toBe(user.id);
    expect(JSON.stringify(res.body)).not.toContain('Latex fictif');
    expect(res.body.entries.find((e) => e.action === 'modification').fields).toEqual(['allergies']);
  });

  it("interdit le journal à l'assistant(e)", async () => {
    const { auth } = await createUser('dentiste');
    const { auth: assistant } = await createUser('assistant');
    const { body } = await request(app).post('/api/patients').set(auth).send(sensitive).expect(201);
    await request(app).get(`/api/patients/${body.patient.id}/access-log`).set(assistant).expect(403);
  });
});
