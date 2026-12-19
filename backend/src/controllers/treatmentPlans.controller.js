const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const Patient = require('../models/Patient');
const AccessLog = require('../models/AccessLog');
const { TreatmentPlan } = require('../models/TreatmentPlan');

const FIELD = 'plan de traitement et devis';

const logAccess = (req, patient, action) =>
  AccessLog.create({ user: req.user.id, patient, action, fields: [FIELD], ip: req.ip });

function view(plan) {
  const items = plan.items.map((item) => ({ ...item, amountCents: item.rateCents * item.sessions }));
  return {
    id: plan.id,
    items,
    totalCents: items.reduce((total, item) => total + item.amountCents, 0),
    status: plan.status,
    version: plan.__v,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt
  };
}

function inputItems(req) {
  return req.body.items.map(({ tooth, procedure, sessions, rateCents }) => ({ tooth, procedure, sessions, rateCents }));
}

async function requirePatient(id) {
  if (!await Patient.exists({ _id: id })) throw ApiError.notFound('Dossier patient introuvable');
}

async function findPlan(patient, id) {
  const plan = await TreatmentPlan.findOne({ patient, _id: id });
  if (!plan) throw ApiError.notFound('Plan de traitement introuvable');
  return plan;
}

async function list(patient) {
  const plans = await TreatmentPlan.find({ patient }).sort({ createdAt: -1, _id: -1 });
  return plans.map(view);
}

exports.list = list;
exports.findPlan = findPlan;
exports.view = view;
exports.logAccess = logAccess;

exports.listForPatient = async (req, res) => {
  await requirePatient(req.params.id);
  const plans = await list(req.params.id);
  await logAccess(req, req.params.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ plans });
};

exports.create = async (req, res) => {
  await requirePatient(req.params.id);
  const plan = new TreatmentPlan({ patient: req.params.id, dentist: req.user.id });
  plan.items = inputItems(req);
  await plan.save();
  await logAccess(req, req.params.id, 'creation');
  res.set('Cache-Control', 'no-store').status(201).json({ plan: view(plan) });
};

exports.update = async (req, res) => {
  const plan = await findPlan(req.params.id, req.params.planId);
  if (plan.status !== 'propose') throw ApiError.conflict('Un devis accepté ou refusé ne peut plus être modifié');
  const modified = () => ApiError.conflict('Le devis a changé. Rechargez la liste avant de réessayer.');
  if (plan.__v !== req.body.version) throw modified();

  plan.items = inputItems(req);
  plan.status = req.body.status;
  try {
    await plan.save();
  } catch (err) {
    if (err instanceof mongoose.Error.VersionError) throw modified();
    throw err;
  }
  await logAccess(req, req.params.id, 'modification');
  res.set('Cache-Control', 'no-store').json({ plan: view(plan) });
};
