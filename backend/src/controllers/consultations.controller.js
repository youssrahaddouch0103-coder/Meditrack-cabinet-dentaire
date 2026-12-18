const { matchedData } = require('express-validator');
const Appointment = require('../models/Appointment');
const Consultation = require('../models/Consultation');
const Patient = require('../models/Patient');
const AccessLog = require('../models/AccessLog');
const ApiError = require('../utils/ApiError');
const { cabinetNow, toMinutes } = require('../services/availability');

const PATIENT = 'firstName lastName patientRecord';
const WHO = 'firstName lastName title';
const HISTORY_LABEL = 'compte-rendu de consultation';

const logAccess = (req, patientId, action, fields = []) =>
  AccessLog.create({ user: req.user.id, patient: patientId, action, fields, ip: req.ip });

/** Rendez-vous du dentiste connecté, avec le patient (nom et dossier rattaché). */
async function findOwnAppointment(req, id) {
  const appointment = await Appointment.findOne({ _id: id, dentist: req.user.id }).populate('patient', PATIENT);
  if (!appointment) throw ApiError.notFound('Rendez-vous introuvable');
  return appointment;
}

function appointmentView(appointment) {
  const p = appointment.patient;
  return {
    id: appointment.id,
    date: appointment.date,
    start: appointment.start,
    end: appointment.end,
    status: appointment.status,
    reason: appointment.reason,
    patient: p ? { firstName: p.firstName, lastName: p.lastName } : null,
    patientRecord: p && p.patientRecord ? String(p.patientRecord) : null
  };
}

const hasStarted = (appointment, now = cabinetNow()) =>
  appointment.date < now.date || (appointment.date === now.date && toMinutes(appointment.start) <= now.minutes);

/** Rubriques envoyées (le motif du rendez-vous sert de motif par défaut). */
function pickFields(req) {
  const data = matchedData(req, { locations: ['body'] });
  return Consultation.FIELDS.reduce((acc, field) => {
    if (data[field] !== undefined && data[field] !== null) acc[field] = data[field];
    return acc;
  }, {});
}

async function addToHistory(req, patientId) {
  await Patient.updateOne({ _id: patientId }, { $push: { history: { by: req.user.id, fields: [HISTORY_LABEL] } } });
  await logAccess(req, patientId, 'modification', [HISTORY_LABEL]);
}

/** Rendez-vous et compte-rendu existant (ou null) : ouvre le formulaire depuis l'agenda. */
exports.getByAppointment = async (req, res) => {
  const appointment = await findOwnAppointment(req, req.params.appointmentId);
  const consultation = await Consultation.findOne({ appointment: appointment.id });
  if (consultation) await logAccess(req, consultation.patient, 'consultation', [HISTORY_LABEL]);
  res.set('Cache-Control', 'no-store').json({ appointment: appointmentView(appointment), consultation });
};

exports.create = async (req, res) => {
  const appointment = await findOwnAppointment(req, req.body.appointmentId);
  if (appointment.status !== 'confirme') throw ApiError.conflict('Ce rendez-vous a été annulé');
  if (!hasStarted(appointment)) throw ApiError.badRequest('Le compte-rendu se saisit une fois le rendez-vous commencé');

  const patientRecord = appointment.patient && appointment.patient.patientRecord;
  if (!patientRecord) {
    throw ApiError.conflict("Le compte de ce patient n'est rattaché à aucun dossier : rattachez-le depuis son dossier patient");
  }

  const fields = pickFields(req);
  if (!fields.reason && appointment.reason) fields.reason = appointment.reason;

  let consultation;
  try {
    consultation = await Consultation.create({
      appointment: appointment.id,
      patient: patientRecord,
      dentist: req.user.id,
      date: appointment.date,
      start: appointment.start,
      ...fields
    });
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict('Ce rendez-vous a déjà un compte-rendu');
    throw err;
  }
  await addToHistory(req, patientRecord);
  res.set('Cache-Control', 'no-store').status(201).json({ consultation });
};

exports.update = async (req, res) => {
  const consultation = await Consultation.findOne({ _id: req.params.id, dentist: req.user.id });
  if (!consultation) throw ApiError.notFound('Compte-rendu introuvable');

  const fields = pickFields(req);
  const changed = Object.keys(fields).filter((field) => consultation[field] !== fields[field]);
  if (changed.length > 0) {
    for (const field of changed) consultation.set(field, fields[field]);
    await consultation.save();
    await addToHistory(req, consultation.patient);
  }
  res.set('Cache-Control', 'no-store').json({ consultation });
};

/** Comptes-rendus d'un dossier, du plus récent au plus ancien. */
exports.listForPatient = async (req, res) => {
  const exists = await Patient.exists({ _id: req.params.id });
  if (!exists) throw ApiError.notFound('Dossier patient introuvable');
  const consultations = await Consultation.find({ patient: req.params.id })
    .sort({ date: -1, start: -1 }).limit(200).populate('dentist', WHO);
  await logAccess(req, req.params.id, 'consultation', ['comptes-rendus']);
  res.set('Cache-Control', 'no-store').json({ consultations });
};
