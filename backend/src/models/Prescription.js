const crypto = require('crypto');
const mongoose = require('mongoose');
const Counter = require('./Counter');
const { encrypt, decrypt, encryptJson, decryptJson } = require('../utils/fieldCrypto');

const MAX_ITEMS = 20;
const MAX_MEDICATION_LENGTH = 150;
const MAX_DOSAGE_LENGTH = 200;
const MAX_DURATION_LENGTH = 100;
const MAX_NOTES_LENGTH = 2000;

// Contenu médical chiffré (AES-256-GCM) : seuls itemsEnc et notesEnc sont stockés en base.
const prescriptionSchema = new mongoose.Schema(
  {
    number: { type: String, unique: true, sparse: true },
    verificationCode: {
      type: String,
      unique: true,
      required: true,
      default: () => crypto.randomBytes(16).toString('hex')
    },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    dentist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issuedAt: { type: Date, required: true, default: Date.now },
    itemsEnc: { type: String, required: true },
    notesEnc: { type: String }
  },
  { timestamps: true }
);

prescriptionSchema.index({ patient: 1, issuedAt: -1 });

prescriptionSchema.virtual('items')
  .get(function readItems() {
    return this.itemsEnc ? decryptJson(this.itemsEnc) : [];
  })
  .set(function writeItems(items) {
    const cleaned = Array.isArray(items)
      ? items.map((item) => ({
          medication: String(item?.medication ?? '').trim(),
          dosage: String(item?.dosage ?? '').trim(),
          duration: String(item?.duration ?? '').trim()
        }))
      : [];
    this.set('itemsEnc', encryptJson(cleaned));
  });

prescriptionSchema.virtual('notes')
  .get(function readNotes() {
    return this.notesEnc ? decrypt(this.notesEnc) : '';
  })
  .set(function writeNotes(value) {
    const text = String(value ?? '').trim();
    this.set('notesEnc', text ? encrypt(text) : undefined);
  });

prescriptionSchema.pre('validate', function checkContent(next) {
  const items = this.get('items');
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_ITEMS) {
    this.invalidate('items', `Saisissez entre 1 et ${MAX_ITEMS} médicament(s)`);
  } else {
    for (const item of items) {
      if (!item.medication || item.medication.length > MAX_MEDICATION_LENGTH) {
        this.invalidate('items', `Médicament invalide (1 à ${MAX_MEDICATION_LENGTH} caractères)`);
      }
      if (!item.dosage || item.dosage.length > MAX_DOSAGE_LENGTH) {
        this.invalidate('items', `Posologie invalide (1 à ${MAX_DOSAGE_LENGTH} caractères)`);
      }
      if (!item.duration || item.duration.length > MAX_DURATION_LENGTH) {
        this.invalidate('items', `Durée invalide (1 à ${MAX_DURATION_LENGTH} caractères)`);
      }
    }
  }
  const notes = this.get('notes');
  if (notes.length > MAX_NOTES_LENGTH) {
    this.invalidate('notes', `Les notes ne doivent pas dépasser ${MAX_NOTES_LENGTH} caractères`);
  }
  next();
});

prescriptionSchema.pre('save', async function assignNumber(next) {
  if (this.isNew && !this.number) {
    const year = new Date(this.issuedAt || Date.now()).getUTCFullYear();
    const seq = await Counter.next(`prescription-${year}`);
    this.number = `ORD-${year}-${String(seq).padStart(5, '0')}`;
  }
  next();
});

const Prescription = mongoose.model('Prescription', prescriptionSchema);

module.exports = {
  Prescription,
  MAX_ITEMS,
  MAX_MEDICATION_LENGTH,
  MAX_DOSAGE_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_NOTES_LENGTH
};
