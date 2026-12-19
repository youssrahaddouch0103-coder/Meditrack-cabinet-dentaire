const Patient = require('../models/Patient');
const AccessLog = require('../models/AccessLog');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { renderPatientPdf } = require('../services/patientPdf');
const { renderTreatmentQuotePdf } = require('../services/treatmentQuotePdf');
const { renderPrescriptionPdf } = require('../services/prescriptionPdf');
const plans = require('./treatmentPlans.controller');
const prescriptions = require('./prescriptions.controller');

// Le patient ne voit ni l'historique interne ni l'auteur des modifications
const HIDDEN = '-history';

/** Dossier rattaché au compte connecté ; 404 si le cabinet ne l'a pas encore rattaché. */
async function ownRecord(req) {
  const user = await User.findById(req.user.id).select('patientRecord');
  const patient = user?.patientRecord
    ? await Patient.findById(user.patientRecord).select(HIDDEN).populate('createdBy', 'firstName lastName title')
    : null;
  if (!patient) {
    throw ApiError.notFound("Votre dossier n'est pas encore disponible en ligne. Demandez au cabinet de le rattacher à votre compte.");
  }
  return patient;
}

// Journal des acces : les consultations et exports du patient sont traces comme ceux du personnel
const logAccess = (req, patientId, action) =>
  AccessLog.create({ user: req.user.id, patient: patientId, action, ip: req.ip });

exports.record = async (req, res) => {
  const patient = await ownRecord(req);
  await logAccess(req, patient.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ patient });
};

exports.recordPdf = async (req, res) => {
  const patient = await ownRecord(req);
  const pdf = await renderPatientPdf(patient.toJSON());
  await logAccess(req, patient.id, 'export-pdf');
  const name = `dossier-${patient.fileNumber || patient.id}.pdf`;
  res
    .set('Cache-Control', 'no-store')
    .set('Content-Type', 'application/pdf')
    .set('Content-Disposition', `attachment; filename="${name}"`)
    .send(pdf);
};

exports.treatmentPlans = async (req, res) => {
  const patient = await ownRecord(req);
  const treatmentPlans = await plans.list(patient.id);
  await plans.logAccess(req, patient.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ plans: treatmentPlans });
};

exports.treatmentPlanPdf = async (req, res) => {
  const patient = await ownRecord(req);
  const plan = await plans.findPlan(patient.id, req.params.planId);
  const pdf = await renderTreatmentQuotePdf(patient, plans.view(plan));
  await plans.logAccess(req, patient.id, 'export-pdf');
  res.set('Cache-Control', 'no-store').attachment(`devis-${plan.id}.pdf`).send(pdf);
};

exports.prescriptions = async (req, res) => {
  const patient = await ownRecord(req);
  const list = await prescriptions.list(patient.id);
  await prescriptions.logAccess(req, patient.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ prescriptions: list });
};

exports.prescriptionPdf = async (req, res) => {
  const patient = await ownRecord(req);
  const prescription = await prescriptions.findPrescription(patient.id, req.params.prescriptionId);
  const pdf = await renderPrescriptionPdf(patient, prescriptions.view(prescription));
  await prescriptions.logAccess(req, patient.id, 'export-pdf');
  res.set('Cache-Control', 'no-store').attachment(`ordonnance-${prescription.number || prescription.id}.pdf`).send(pdf);
};
