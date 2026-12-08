const mongoose = require('mongoose');
const Counter = require('./Counter');
const { encryptJson, decryptJson } = require('../utils/fieldCrypto');

// Numérotation FDI des dents permanentes. L'état initial ne suppose aucun diagnostic.
const toothNumbers = Array.from({ length: 32 }, (_, index) =>
  (Math.floor(index / 8) + 1) * 10 + (index % 8) + 1
);

// États possibles d'une dent. 'non-renseigne' = pas encore examinée.
const TOOTH_STATUSES = [
  'non-renseigne', 'saine', 'carie', 'obturee', 'couronne',
  'devitalisee', 'implant', 'absente', 'a-surveiller'
];

const toothSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, enum: toothNumbers },
    status: { type: String, required: true, enum: TOOTH_STATUSES, default: 'non-renseigne' }
  },
  { _id: false }
);

// Historique des modifications : qui, quand et quelles rubriques.
// Les valeurs ne sont volontairement pas recopiées : elles resteraient en clair
// à côté des champs médicaux que le chiffrement (MTD-19) doit protéger.
const historySchema = new mongoose.Schema(
  {
    at: { type: Date, required: true, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fields: { type: [String], required: true }
  },
  { _id: false }
);

// Rubriques médicales chiffrées (AES-256-GCM). En base, seul "<rubrique>Enc" existe :
// c'est un texte chiffré. L'API continue de lire et d'écrire la rubrique en clair
// (propriété virtuelle) : le chiffrement est invisible pour le reste du code.
const ENCRYPTED_FIELDS = ['medicalHistory', 'allergies', 'ongoingTreatments'];
const MAX_ENTRY_LENGTH = 300;

const patientSchema = new mongoose.Schema(
  {
    // Numéro de dossier lisible, attribué à la création : P-000001, P-000002…
    fileNumber: { type: String, unique: true, sparse: true },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    birthDate: { type: Date, required: true, max: () => new Date() },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      required() { return !this.email; }
    },
    address: { type: String, trim: true, maxlength: 250 },
    medicalHistoryEnc: { type: String },
    allergiesEnc: { type: String },
    ongoingTreatmentsEnc: { type: String },
    odontogram: {
      type: [toothSchema],
      default: () => toothNumbers.map((number) => ({ number }))
    },
    history: { type: [historySchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      // Le texte chiffré ne sort jamais de l'API : seules les rubriques déchiffrées sont renvoyées.
      transform(doc, ret) {
        for (const field of ENCRYPTED_FIELDS) delete ret[`${field}Enc`];
        return ret;
      }
    }
  }
);

for (const field of ENCRYPTED_FIELDS) {
  patientSchema.virtual(field)
    .get(function readEncrypted() {
      // Rubrique non chargée (ex. la liste ne sélectionne que les allergies) : on ne renvoie rien.
      if (!this.isSelected(`${field}Enc`)) return undefined; // <-- NOUVEAU
      const stored = this.get(`${field}Enc`);
      return stored ? decryptJson(stored) : [];
    })
    .set(function writeEncrypted(list) {
      const entries = Array.isArray(list) ? list.map((item) => String(item).trim()) : [];
      this.set(`${field}Enc`, encryptJson(entries));
    });
}

// Les règles qui s'appliquaient aux entrées en clair (non vides, 300 caractères max) restent vérifiées.
patientSchema.pre('validate', function checkMedicalEntries(next) {
  for (const field of ENCRYPTED_FIELDS) {
    const entries = this.get(field);
    if (entries.some((entry) => entry.length === 0)) {
      this.invalidate(field, `${field} : une entrée est vide`);
    } else if (entries.some((entry) => entry.length > MAX_ENTRY_LENGTH)) {
      this.invalidate(field, `${field} : ${MAX_ENTRY_LENGTH} caractères maximum par entrée`);
    }
  }
  next();
});

patientSchema.index({ lastName: 1, firstName: 1 });

patientSchema.pre('save', async function assignFileNumber(next) {
  if (this.isNew && !this.fileNumber) {
    const seq = await Counter.next('patientFileNumber');
    this.fileNumber = `P-${String(seq).padStart(6, '0')}`;
  }
  next();
});

const Patient = mongoose.model('Patient', patientSchema);
Patient.TOOTH_STATUSES = TOOTH_STATUSES;
Patient.TOOTH_NUMBERS = toothNumbers;
Patient.ENCRYPTED_FIELDS = ENCRYPTED_FIELDS;

module.exports = Patient;