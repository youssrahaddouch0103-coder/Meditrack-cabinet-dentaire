const mongoose = require('mongoose');

const SLOT_DURATIONS = [15, 20, 30, 45, 60];

/** Plage d'ouverture hebdomadaire : jour (0 = dimanche … 6 = samedi), heures « HH:MM ». */
const rangeSchema = new mongoose.Schema(
  {
    day: { type: Number, min: 0, max: 6, required: true },
    start: { type: String, required: true },
    end: { type: String, required: true }
  },
  { _id: false }
);

/** Jour où le cabinet est fermé pour ce dentiste (congé, jour férié…). */
const closedDaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    reason: { type: String, trim: true, maxlength: 120 }
  },
  { _id: false }
);

/** Disponibilités d'un dentiste : une seule configuration par dentiste. */
const availabilitySchema = new mongoose.Schema(
  {
    dentist: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    slotDuration: { type: Number, enum: SLOT_DURATIONS, default: 30 },
    weekly: { type: [rangeSchema], default: [] },
    closedDays: { type: [closedDaySchema], default: [] }
  },
  { timestamps: true }
);

availabilitySchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    return ret;
  }
});

module.exports = mongoose.model('Availability', availabilitySchema);
module.exports.SLOT_DURATIONS = SLOT_DURATIONS;
