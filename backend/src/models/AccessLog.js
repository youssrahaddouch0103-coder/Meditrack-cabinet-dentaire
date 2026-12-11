const mongoose = require('mongoose');

// Journal des acces aux dossiers patients : qui, quand, quelle action.
// Seuls les noms des rubriques modifiees sont gardes, jamais les valeurs medicales.
const accessLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    action: { type: String, required: true, enum: ['creation', 'consultation', 'modification', 'export-pdf'] },
    fields: { type: [String], default: [] },
    ip: { type: String, maxlength: 64 },
    at: { type: Date, required: true, default: Date.now }
  },
  { toJSON: { virtuals: true, versionKey: false } }
);

module.exports = mongoose.model('AccessLog', accessLogSchema);
