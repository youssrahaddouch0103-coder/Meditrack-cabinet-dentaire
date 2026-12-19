const ApiError = require('../utils/ApiError');
const Patient = require('../models/Patient');
const AccessLog = require('../models/AccessLog');
const { Prescription } = require('../models/Prescription');
const { renderPrescriptionPdf } = require('../services/prescriptionPdf');

const FIELD = 'ordonnance';
const DENTIST_SELECT = 'firstName lastName title';

const logAccess = (req, patient, action) =>
  AccessLog.create({ user: req.user.id, patient, action, fields: [FIELD], ip: req.ip });

function dentistSummary(dentist) {
  if (!dentist || typeof dentist !== 'object' || !dentist.firstName) return null;
  return {
    id: String(dentist._id || dentist.id),
    firstName: dentist.firstName,
    lastName: dentist.lastName || '',
    title: dentist.title || 'Dr'
  };
}

function view(prescription) {
  return {
    id: prescription.id,
    number: prescription.number,
    verificationCode: prescription.verificationCode,
    issuedAt: prescription.issuedAt,
    dentist: dentistSummary(prescription.dentist),
    items: prescription.items,
    notes: prescription.notes,
    createdAt: prescription.createdAt
  };
}

async function requirePatient(id) {
  const patient = await Patient.findById(id).select('firstName lastName fileNumber birthDate');
  if (!patient) throw ApiError.notFound('Dossier patient introuvable');
  return patient;
}

async function findPrescription(patient, id) {
  const prescription = await Prescription.findOne({ patient, _id: id }).populate('dentist', DENTIST_SELECT);
  if (!prescription) throw ApiError.notFound('Ordonnance introuvable');
  return prescription;
}

async function list(patient) {
  const prescriptions = await Prescription.find({ patient })
    .sort({ issuedAt: -1, _id: -1 })
    .populate('dentist', DENTIST_SELECT);
  return prescriptions.map(view);
}

exports.list = list;
exports.findPrescription = findPrescription;
exports.view = view;
exports.logAccess = logAccess;

exports.listForPatient = async (req, res) => {
  await requirePatient(req.params.id);
  const prescriptions = await list(req.params.id);
  await logAccess(req, req.params.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ prescriptions });
};

exports.create = async (req, res) => {
  await requirePatient(req.params.id);
  const prescription = new Prescription({ patient: req.params.id, dentist: req.user.id });
  prescription.items = req.body.items.map(({ medication, dosage, duration }) => ({ medication, dosage, duration }));
  if (req.body.notes) prescription.notes = req.body.notes;
  await prescription.save();
  await prescription.populate('dentist', DENTIST_SELECT);
  await Patient.updateOne({ _id: req.params.id }, { $push: { history: { by: req.user.id, fields: [FIELD] } } });
  await logAccess(req, req.params.id, 'creation');
  res.set('Cache-Control', 'no-store').status(201).json({ prescription: view(prescription) });
};

exports.downloadPdf = async (req, res) => {
  const patient = await requirePatient(req.params.id);
  const prescription = await findPrescription(patient.id, req.params.prescriptionId);
  const pdf = await renderPrescriptionPdf(patient, view(prescription));
  await logAccess(req, patient.id, 'export-pdf');
  res.set('Cache-Control', 'no-store').attachment(`ordonnance-${prescription.number || prescription.id}.pdf`).send(pdf);
};

/** Vérification publique par QR code : ne renvoie aucune donnée médicale ni identité patient. */
exports.verify = async (req, res) => {
  const prescription = await Prescription.findOne({ verificationCode: req.params.code })
    .populate('dentist', DENTIST_SELECT);
  if (!prescription) throw ApiError.notFound('Ordonnance introuvable');
  res.set('Cache-Control', 'no-store').json({
    valid: true,
    number: prescription.number,
    issuedAt: prescription.issuedAt,
    dentist: dentistSummary(prescription.dentist),
    lineCount: prescription.items.length
  });
};
