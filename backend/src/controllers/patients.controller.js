const { matchedData } = require('express-validator');
const Patient = require('../models/Patient');
const ApiError = require('../utils/ApiError');

const LIST_FIELDS = 'fileNumber firstName lastName birthDate phone email allergies updatedAt';
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.create = async (req, res) => {
  const fields = matchedData(req, { locations: ['body'] });
  const patient = await Patient.create({ ...fields, createdBy: req.user.id });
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

exports.getById = async (req, res) => {
  const patient = await Patient.findById(req.params.id).populate('createdBy', 'firstName lastName title');
  if (!patient) throw ApiError.notFound('Dossier patient introuvable');
  res.set('Cache-Control', 'no-store').json({ patient });
};
