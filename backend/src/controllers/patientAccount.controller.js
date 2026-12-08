const Patient = require('../models/Patient');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const ACCOUNT_FIELDS = 'firstName lastName email';

async function findPatientOr404(id) {
  const exists = await Patient.exists({ _id: id });
  if (!exists) throw ApiError.notFound('Dossier patient introuvable');
}

exports.get = async (req, res) => {
  await findPatientOr404(req.params.id);
  const account = await User.findOne({ patientRecord: req.params.id }).select(ACCOUNT_FIELDS);
  res.json({ account });
};

exports.link = async (req, res) => {
  await findPatientOr404(req.params.id);
  const user = await User.findOne({ email: req.body.email, role: 'patient' });
  if (!user) throw ApiError.notFound('Aucun compte patient avec cette adresse e-mail');
  if (user.patientRecord && String(user.patientRecord) !== req.params.id) {
    throw ApiError.conflict('Ce compte est déjà rattaché à un autre dossier');
  }
  const current = await User.findOne({ patientRecord: req.params.id });
  if (current && current.id !== user.id) {
    throw ApiError.conflict('Ce dossier est déjà rattaché à un autre compte');
  }
  user.patientRecord = req.params.id;
  await user.save();
  res.json({ account: { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email } });
};

exports.unlink = async (req, res) => {
  await findPatientOr404(req.params.id);
  await User.updateOne({ patientRecord: req.params.id }, { $unset: { patientRecord: 1 } });
  res.status(204).end();
};
