const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/fieldCrypto');

// Rubriques du compte-rendu, chiffrées comme les données médicales du dossier (MTD-19) :
// en base, seul "<rubrique>Enc" existe ; l'API lit et écrit la rubrique en clair.
const FIELDS = ['reason', 'examination', 'diagnosis', 'notes'];
const MAX_LENGTH = { reason: 300, examination: 3000, diagnosis: 2000, notes: 3000 };

/** Compte-rendu d'une consultation : un seul par rendez-vous, rattaché au dossier du patient. */
const consultationSchema = new mongoose.Schema(
  {
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, unique: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    dentist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Date et heure du rendez-vous, recopiées pour l'historique du dossier
    date: { type: String, required: true },
    start: { type: String, required: true },
    reasonEnc: String,
    examinationEnc: String,
    diagnosisEnc: String,
    notesEnc: String
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        for (const field of FIELDS) delete ret[`${field}Enc`];
        delete ret._id;
        return ret;
      }
    }
  }
);

for (const field of FIELDS) {
  consultationSchema.virtual(field)
    .get(function readEncrypted() {
      const stored = this.get(`${field}Enc`);
      return stored ? decrypt(stored) : '';
    })
    .set(function writeEncrypted(value) {
      const text = String(value ?? '').trim();
      this.set(`${field}Enc`, text ? encrypt(text) : undefined);
    });
}

consultationSchema.pre('validate', function checkFields(next) {
  if (!this.get('diagnosis')) this.invalidate('diagnosis', 'Le diagnostic est obligatoire');
  for (const field of FIELDS) {
    if (this.get(field).length > MAX_LENGTH[field]) {
      this.invalidate(field, `${field} : ${MAX_LENGTH[field]} caractères maximum`);
    }
  }
  next();
});

consultationSchema.index({ patient: 1, date: -1, start: -1 });

const Consultation = mongoose.model('Consultation', consultationSchema);
Consultation.FIELDS = FIELDS;
Consultation.MAX_LENGTH = MAX_LENGTH;

module.exports = Consultation;
