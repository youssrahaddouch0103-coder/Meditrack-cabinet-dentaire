const mongoose = require('mongoose');
const { encryptJson, decryptJson } = require('../utils/fieldCrypto');

const STATUSES = ['propose', 'accepte', 'refuse'];
const MAX_ITEMS = 40;
const MAX_SESSIONS = 100;
const MAX_RATE_CENTS = 99999999;
const MAX_PROCEDURE_LENGTH = 180;

const schema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  dentist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: STATUSES, default: 'propose', required: true },
  itemsEnc: { type: String, required: true }
}, { timestamps: true, optimisticConcurrency: true });

schema.index({ patient: 1, createdAt: -1 });

schema.virtual('items')
  .get(function readItems() { return this.itemsEnc ? decryptJson(this.itemsEnc) : []; })
  .set(function writeItems(items) { this.itemsEnc = encryptJson(items); });

const TreatmentPlan = mongoose.model('TreatmentPlan', schema);

module.exports = { TreatmentPlan, STATUSES, MAX_ITEMS, MAX_SESSIONS, MAX_RATE_CENTS, MAX_PROCEDURE_LENGTH };
