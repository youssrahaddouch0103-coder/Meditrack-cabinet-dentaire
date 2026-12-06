const { body, param, query } = require('express-validator');
const Patient = require('../models/Patient');

const requiredName = (field, label) => body(field)
  .isString().withMessage(`${label} obligatoire`).bail()
  .trim().isLength({ min: 1, max: 60 }).withMessage(`${label} obligatoire (60 caractères maximum)`);

const medicalFields = ['medicalHistory', 'allergies', 'ongoingTreatments'];

exports.create = [
  requiredName('firstName', 'Prénom'),
  requiredName('lastName', 'Nom'),
  body('birthDate')
    .isString().bail()
    .matches(/^\d{4}-\d{2}-\d{2}$/).bail()
    .isISO8601({ strict: true }).withMessage('Date de naissance invalide').bail()
    .custom((date) => date >= '0001-01-01' && date <= new Date().toISOString().slice(0, 10))
    .withMessage('Date de naissance hors limites'),
  body('phone')
    .custom((phone, { req }) => [phone, req.body.email].some((value) =>
      typeof value === 'string' && value.trim().length > 0
    ))
    .withMessage('Un téléphone ou une adresse e-mail est obligatoire'),
  body('phone').optional()
    .isString().bail().trim().isLength({ min: 6, max: 20 }).bail()
    .matches(/^(?=(?:\D*\d){6})\+?[0-9 ().-]+$/)
    .withMessage('Téléphone invalide'),
  body('email').optional()
    .isString().bail().trim().isEmail().withMessage('Adresse e-mail invalide'),
  body('address').optional()
    .isString().bail().trim().isLength({ max: 250 }).withMessage('Adresse trop longue'),
  ...medicalFields.flatMap((field) => [
    body(field).optional().isArray({ max: 50 }).withMessage('Liste attendue (50 entrées maximum)'),
    body(`${field}.*`)
      .isString().bail().trim().isLength({ min: 1, max: 300 })
      .withMessage('Une entrée doit contenir entre 1 et 300 caractères')
  ])
];

exports.list = [
  query('search').optional().isString().bail().trim().isLength({ max: 60 }).withMessage('Recherche trop longue'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page invalide').toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limite entre 1 et 50').toInt()
];

exports.byId = [param('id').isMongoId().withMessage('Identifiant invalide')];

// Mise à jour : seules les rubriques médicales et l'état des dents sont modifiables.
// Les rubriques envoyées remplacent les anciennes ; celles qui sont absentes restent telles quelles.
exports.update = [
  ...exports.byId,
  body().custom((data) => {
    if (!data || typeof data !== 'object') return false;
    return [...medicalFields, 'odontogram'].some((field) => data[field] !== undefined);
  }).withMessage('Aucune modification fournie'),
  ...medicalFields.flatMap((field) => [
    body(field).optional().isArray({ max: 50 }).withMessage('Liste attendue (50 entrées maximum)'),
    body(`${field}.*`)
      .isString().bail().trim().isLength({ min: 1, max: 300 })
      .withMessage('Une entrée doit contenir entre 1 et 300 caractères')
  ]),
  body('odontogram').optional().isArray({ min: 1, max: 32 }).withMessage('Liste de 1 à 32 dents attendue'),
  body('odontogram.*.number')
    .isInt().bail().toInt()
    .isIn(Patient.TOOTH_NUMBERS).withMessage('Numéro de dent inconnu (numérotation FDI)'),
  body('odontogram.*.status')
    .isString().bail().isIn(Patient.TOOTH_STATUSES).withMessage('État de dent inconnu'),
  body('odontogram').optional().custom((teeth) => {
    const numbers = Array.isArray(teeth) ? teeth.map((t) => t && t.number) : [];
    return new Set(numbers).size === numbers.length;
  }).withMessage('Une même dent ne peut apparaître qu\'une fois')
];
