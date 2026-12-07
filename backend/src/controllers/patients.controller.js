const { matchedData } = require('express-validator');
const Patient = require('../models/Patient');
const AccessLog = require('../models/AccessLog');
const ApiError = require('../utils/ApiError');

// allergiesEnc : la liste affiche les allergies, qui sont déchiffrées à la lecture
const LIST_FIELDS = 'fileNumber firstName lastName birthDate phone email allergiesEnc updatedAt';
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const logAccess = (req, patientId, action, fields = []) =>
  AccessLog.create({ user: req.user.id, patient: patientId, action, fields, ip: req.ip });

exports.create = async (req, res) => {
  const fields = matchedData(req, { locations: ['body'] });
  const patient = await Patient.create({ ...fields, createdBy: req.user.id });
  await logAccess(req, patient.id, 'creation');
  res.set('Cache-Control', 'no-store').status(201).json({ patient });
};

exports.list = async (req, res) => {
  const page = req.query.page || 1;
  const limit = req.query.limit || 10;
  const search = (req.query.search || '').trim();

  const filter = {};
  if (search) {
    // Chaque mot doit apparaître dans le nom, le prénom ou le n° de dossier
    filter.$and = search.split(/\s+/).map((word) => {
      const pattern = new RegExp(escapeRegex(word), 'i');
      return { $or: [{ lastName: pattern }, { firstName: pattern }, { fileNumber: pattern }] };
    });
  }

  const [patients, total] = await Promise.all([
    Patient.find(filter).select(LIST_FIELDS).sort({ lastName: 1, firstName: 1, _id: 1 })
      .skip((page - 1) * limit).limit(limit),
    Patient.countDocuments(filter)
  ]);

  res.set('Cache-Control', 'no-store').json({
    patients,
    page,
    limit,
    total,
    pages: Math.max(1, Math.ceil(total / limit))
  });
};

const WHO = 'firstName lastName title';

exports.getById = async (req, res) => {
  const patient = await Patient.findById(req.params.id)
    .populate('createdBy', WHO)
    .populate('history.by', WHO);
  if (!patient) throw ApiError.notFound('Dossier patient introuvable');
  await logAccess(req, patient.id, 'consultation');
  res.set('Cache-Control', 'no-store').json({ patient });
};

const sameList = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]);

exports.update = async (req, res) => {
  const fields = matchedData(req, { locations: ['body'] });
  const patient = await Patient.findById(req.params.id);
  if (!patient) throw ApiError.notFound('Dossier patient introuvable');

  // Rubriques réellement modifiées (on n'enregistre rien si rien n'a changé)
  const changed = [];
  for (const field of Patient.ENCRYPTED_FIELDS) {
    if (fields[field] !== undefined && !sameList(patient[field], fields[field])) {
      patient.set(field, fields[field]);
      changed.push(field);
    }
  }
  for (const { number, status } of fields.odontogram || []) {
    const tooth = patient.odontogram.find((t) => t.number === number);
    if (tooth && tooth.status !== status) {
      tooth.status = status;
      changed.push(`dent ${number}`);
    }
  }

  if (changed.length > 0) {
    patient.history.push({ by: req.user.id, fields: changed });
    await patient.save();
    await logAccess(req, patient.id, 'modification', changed);
  }

  await patient.populate([{ path: 'createdBy', select: WHO }, { path: 'history.by', select: WHO }]);
  res.set('Cache-Control', 'no-store').json({ patient });
};

// Journal des accès d'un dossier (les 100 plus récents)
exports.accessLog = async (req, res) => {
  const exists = await Patient.exists({ _id: req.params.id });
  if (!exists) throw ApiError.notFound('Dossier patient introuvable');
  const entries = await AccessLog.find({ patient: req.params.id })
    .sort({ at: -1 }).limit(100).populate('user', WHO);
  res.set('Cache-Control', 'no-store').json({ entries });
};
