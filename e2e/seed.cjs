// Exécution depuis /app dans le conteneur API de la recette E2E.
const mongoose = require('mongoose');
const User = require('./src/models/User');
const Patient = require('./src/models/Patient');

const uri = 'mongodb://mongo:27017/meditrack_e2e';
const password = 'MediTrack-Fictif-E2E-31!';
const dentistEmail = 'dentiste-e2e@example.com';
const patientEmail = 'patient-e2e@example.com';

async function seed() {
  if (process.env.MONGO_URI !== uri) throw new Error('La base Docker meditrack_e2e est requise.');
  await mongoose.connect(uri);

  const dentist = await User.findOne({ email: dentistEmail }) ?? await User.create({
    email: dentistEmail, password, firstName: 'Amine', lastName: 'E2E', role: 'dentiste'
  });
  const record = await Patient.findOne({ email: patientEmail }) ?? await Patient.create({
    firstName: 'Nora', lastName: 'E2E', birthDate: '1995-04-06', email: patientEmail,
    phone: '0600000031', createdBy: dentist.id
  });
  const patient = await User.findOne({ email: patientEmail });
  if (patient) {
    await patient.updateOne({ patientRecord: record.id });
  } else {
    await User.create({
      email: patientEmail, password, firstName: 'Nora', lastName: 'E2E', role: 'patient', patientRecord: record.id
    });
  }
}

seed().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(() => mongoose.disconnect());
