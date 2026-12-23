const crypto = require('crypto');
const Appointment = require('../models/Appointment');
const Availability = require('../models/Availability');
const Consultation = require('../models/Consultation');
const Patient = require('../models/Patient');
const Specialty = require('../models/Specialty');
const Supply = require('../models/Supply');
const User = require('../models/User');
const { Prescription } = require('../models/Prescription');
const { TreatmentPlan } = require('../models/TreatmentPlan');
const { addDays, cabinetNow, cabinetStart } = require('../services/availability');

/**
 * Données de démonstration (MTD-32) : patients avec dossier et compte en ligne, assistant(e),
 * deuxième dentiste, disponibilités, rendez-vous passés et à venir, comptes-rendus,
 * ordonnance, plan de traitement et stock. À lancer après le seed de base, une seule fois :
 * si les patients de démo existent déjà, rien n'est modifié.
 *
 * Les rendez-vous sont créés sans e-mail de confirmation ni SMS de rappel en attente :
 * lancer la démo n'envoie aucun message.
 */
const MARKER_EMAIL = 'sara.alaoui@example.com';

const PATIENTS = [
  { firstName: 'Sara', lastName: 'Alaoui', birthDate: '1990-05-01', phone: '0612345678', email: 'sara.alaoui@example.com', address: '12 avenue Hassan II, Meknès', allergies: ['Pénicilline'], medicalHistory: ['Asthme léger'], ongoingTreatments: [], teeth: { 36: 'carie', 26: 'obturee', 18: 'absente' }, account: true },
  { firstName: 'Omar', lastName: 'Bennani', birthDate: '1978-11-23', phone: '0661223344', email: 'omar.bennani@example.com', address: '5 rue de Fès, Meknès', allergies: [], medicalHistory: ['Diabète de type 2', 'Hypertension'], ongoingTreatments: ['Metformine 850 mg'], teeth: { 46: 'couronne', 47: 'devitalisee', 31: 'a-surveiller' }, account: true },
  { firstName: 'Khadija', lastName: 'El Amrani', birthDate: '2001-02-14', phone: '0677889900', email: 'khadija.elamrani@example.com', address: 'Résidence Al Andalous, Meknès', allergies: ['Latex'], medicalHistory: [], ongoingTreatments: [], teeth: { 13: 'a-surveiller', 23: 'a-surveiller' }, account: true },
  { firstName: 'Youssef', lastName: 'Tazi', birthDate: '1965-07-30', phone: '0655443322', email: 'youssef.tazi@example.com', address: '23 boulevard Moulay Ismail, Meknès', allergies: [], medicalHistory: ['Anticoagulants (fibrillation auriculaire)'], ongoingTreatments: ['Apixaban 5 mg'], teeth: { 36: 'implant', 37: 'absente', 16: 'obturee' }, account: true },
  { firstName: 'Leila', lastName: 'Chraibi', birthDate: '2015-09-09', phone: '0699112233', address: 'Hamria, Meknès', allergies: [], medicalHistory: [], ongoingTreatments: [], teeth: {}, account: false }
];

const SUPPLIES = [
  { name: 'Gants nitrile (boîte de 100)', quantity: 24, minimumQuantity: 10 },
  { name: 'Masques chirurgicaux (boîte de 50)', quantity: 15, minimumQuantity: 8 },
  { name: 'Anesthésique articaïne 4 % (cartouches)', quantity: 6, minimumQuantity: 20 },
  { name: 'Composite A2 (seringue)', quantity: 9, minimumQuantity: 5 },
  { name: 'Fil de suture résorbable', quantity: 3, minimumQuantity: 5 },
  { name: 'Pochettes de stérilisation', quantity: 300, minimumQuantity: 100 }
];

// Rendez-vous : [jours par rapport à aujourd'hui, heure, patient, dentiste, motif, statut]
const APPOINTMENTS = [
  [-33, '09:00', 0, 'tarik', 'Détartrage', 'confirme'],
  [-30, '10:00', 1, 'tarik', 'Contrôle annuel', 'confirme'],
  [-26, '14:30', 3, 'tarik', 'Douleur sous la couronne', 'confirme'],
  [-23, '09:30', 2, 'nadia', 'Bilan orthodontique', 'confirme'],
  [-19, '11:00', 1, 'tarik', 'Dent cassée', 'annule'],
  [-16, '15:00', 0, 'tarik', 'Sensibilité au froid', 'confirme'],
  [-12, '10:30', 2, 'nadia', 'Pose des gouttières', 'confirme'],
  [-9, '09:00', 3, 'tarik', 'Contrôle implant', 'confirme'],
  [-7, '16:00', 1, 'tarik', 'Contrôle glycémie et gencives', 'annule'],
  [-5, '11:30', 2, 'nadia', 'Contrôle des gouttières', 'confirme'],
  [-2, '09:30', 0, 'tarik', 'Douleur molaire en bas à gauche', 'confirme'],
  [-1, '14:00', 1, 'tarik', 'Détartrage', 'confirme'],
  [1, '10:00', 3, 'tarik', 'Contrôle', 'confirme'],
  [2, '09:00', 0, 'tarik', 'Dévitalisation de la 36', 'confirme'],
  [3, '15:30', 2, 'nadia', 'Changement de gouttières', 'confirme'],
  [6, '11:00', 1, 'tarik', 'Détartrage', 'annule'],
  [8, '14:30', 0, 'tarik', 'Pose de la couronne', 'confirme'],
  [10, '10:30', 3, 'nadia', 'Avis orthodontique', 'confirme']
];

const REPORTS = {
  '-33': { examination: 'Tartre important sur le bloc incisivo-canin inférieur, gencive inflammatoire.', diagnosis: 'Gingivite liée à la plaque', notes: 'Détartrage complet réalisé. Conseils de brossage.' },
  '-26': { examination: 'Percussion douloureuse sur la 46 couronnée, radio : lésion apicale.', diagnosis: 'Parodontite apicale chronique de la 46', notes: 'Reprise de traitement canalaire à prévoir.' },
  '-16': { examination: 'Carie occlusale profonde sur la 36, test au froid positif.', diagnosis: 'Carie dentinaire profonde de la 36', notes: 'Soin provisoire. Surveiller la sensibilité.' },
  '-9': { examination: 'Implant 36 stable, gencive saine, radio sans perte osseuse.', diagnosis: 'Implant ostéo-intégré, pas de complication', notes: 'Contrôle dans un an.' },
  '-2': { examination: 'Douleur spontanée et prolongée au froid sur la 36. Radio rétro-alvéolaire : atteinte pulpaire.', diagnosis: 'Pulpite irréversible de la 36', notes: 'Prescription antalgique. Dévitalisation de la 36 au prochain rendez-vous.' }
};

const WEEKLY = [1, 2, 3, 4, 5].flatMap((day) => [
  { day, start: '09:00', end: '12:30' },
  { day, start: '14:00', end: '18:00' }
]).concat([{ day: 6, start: '09:00', end: '12:00' }]);

const plus30 = (hhmm) => {
  const m = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) + 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

async function seedDemo({ password, log = console.log } = {}) {
  if (await Patient.exists({ email: MARKER_EMAIL })) {
    log('Données de démo déjà présentes : rien à faire.');
    return { created: false };
  }
  const tarik = await User.findOne({ email: 'tarik@meditrack.ma' });
  if (!tarik) throw new Error('Lancez d’abord le seed de base : npm run seed');

  const demoPassword = password || crypto.randomBytes(9).toString('base64url');
  if (demoPassword.length < 8) throw new Error('DEMO_PASSWORD trop court (8 caractères minimum)');

  const ortho = await Specialty.findOne({ slug: 'orthodontie' });
  let nadia = await User.findOne({ email: 'nadia.berrada@meditrack.ma' });
  if (!nadia) {
    nadia = await User.create({ firstName: 'Nadia', lastName: 'Berrada', email: 'nadia.berrada@meditrack.ma', title: 'Orthodontiste', specialty: ortho && ortho._id, role: 'dentiste', password: demoPassword });
  }
  if (!(await User.exists({ email: 'assistant@meditrack.ma' }))) {
    await User.create({ firstName: 'Salma', lastName: 'Idrissi', email: 'assistant@meditrack.ma', role: 'assistant', password: demoPassword });
  }
  const dentists = { tarik, nadia };
  for (const dentist of [tarik, nadia]) {
    await Availability.updateOne(
      { dentist: dentist._id },
      { $setOnInsert: { dentist: dentist._id, slotDuration: 30, weekly: WEEKLY, closedDays: [] } },
      { upsert: true }
    );
  }

  // Dossiers patients et comptes en ligne rattachés
  const records = [];
  const accounts = [];
  for (const p of PATIENTS) {
    const record = new Patient({
      firstName: p.firstName, lastName: p.lastName, birthDate: p.birthDate, phone: p.phone, email: p.email,
      address: p.address, allergies: p.allergies, medicalHistory: p.medicalHistory, ongoingTreatments: p.ongoingTreatments,
      createdBy: tarik._id
    });
    const changed = [];
    for (const [number, status] of Object.entries(p.teeth)) {
      const tooth = record.odontogram.find((t) => t.number === Number(number));
      if (tooth && status) { tooth.status = status; changed.push(`dent ${number}`); }
    }
    if (changed.length) record.history.push({ by: tarik._id, fields: changed });
    await record.save();
    records.push(record);
    accounts.push(p.account
      ? await User.create({ firstName: p.firstName, lastName: p.lastName, email: p.email, password: demoPassword, role: 'patient', patientRecord: record._id })
      : null);
  }

  // Rendez-vous passés et à venir, puis comptes-rendus des consultations passées
  const today = cabinetNow().date;
  let consultations = 0;
  for (const [offset, start, index, who, reason, status] of APPOINTMENTS) {
    const date = addDays(today, offset);
    const dentist = dentists[who];
    const appointment = await Appointment.create({
      patient: accounts[index]._id, dentist: dentist._id, date, start, end: plus30(start), reason, status,
      startsAt: cabinetStart(date, start)
    });
    const report = REPORTS[String(offset)];
    if (report && status === 'confirme') {
      await Consultation.create({
        appointment: appointment._id, patient: records[index]._id, dentist: dentist._id, date, start, reason, ...report
      });
      await Patient.updateOne({ _id: records[index]._id }, { $push: { history: { by: dentist._id, fields: ['compte-rendu de consultation'] } } });
      consultations += 1;
    }
  }

  // Ordonnance et plan de traitement de Sara Alaoui (pulpite de la 36)
  const sara = records[0];
  await Prescription.create({
    patient: sara._id, dentist: tarik._id, issuedAt: new Date(`${addDays(today, -2)}T10:00:00Z`),
    items: [
      { medication: 'Paracétamol 1 g', dosage: '1 comprimé toutes les 6 heures si douleur', duration: '5 jours' },
      { medication: 'Ibuprofène 400 mg', dosage: '1 comprimé 3 fois par jour au cours des repas', duration: '3 jours' }
    ],
    notes: 'Allergie à la pénicilline : pas d’amoxicilline.'
  });
  await TreatmentPlan.create({
    patient: sara._id, dentist: tarik._id, status: 'accepte',
    items: [
      { tooth: 36, procedure: 'Traitement endodontique (dévitalisation)', sessions: 2, rateCents: 120000 },
      { tooth: 36, procedure: 'Couronne céramo-métallique', sessions: 2, rateCents: 250000 },
      { tooth: 26, procedure: 'Remplacement de l’obturation', sessions: 1, rateCents: 40000 }
    ]
  });
  await TreatmentPlan.create({
    patient: records[1]._id, dentist: tarik._id, status: 'propose',
    items: [{ tooth: 46, procedure: 'Reprise de traitement canalaire', sessions: 2, rateCents: 150000 }]
  });

  // Stock du cabinet (deux fournitures sous le minimum pour montrer l'alerte)
  for (const s of SUPPLIES) {
    if (!(await Supply.exists({ name: s.name }))) await Supply.create(s);
  }

  log(`Patients de démo : ${records.length} dossiers, ${accounts.filter(Boolean).length} comptes en ligne`);
  log(`Rendez-vous : ${APPOINTMENTS.length} (dont ${consultations} comptes-rendus), 1 ordonnance, 2 plans de traitement, ${SUPPLIES.length} fournitures`);
  log(`Comptes de démo (mot de passe : ${password ? '(DEMO_PASSWORD)' : demoPassword}) :`);
  log('  assistant@meditrack.ma (assistant·e), nadia.berrada@meditrack.ma (orthodontiste)');
  log(`  patients : ${PATIENTS.filter((p) => p.account).map((p) => p.email).join(', ')}`);
  return { created: true, patients: records.length, appointments: APPOINTMENTS.length, consultations };
}

module.exports = seedDemo;
