const mongoose = require('mongoose');

/** Compteurs nommés, incrémentés de façon atomique (numéros de dossier, etc.). */
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 }
  },
  { versionKey: false }
);

counterSchema.statics.next = async function next(name) {
  const counter = await this.findByIdAndUpdate(name, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return counter.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
