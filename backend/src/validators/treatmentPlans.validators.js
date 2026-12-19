const { body, param } = require('express-validator');
const Patient = require('../models/Patient');
const { STATUSES, MAX_ITEMS, MAX_SESSIONS, MAX_RATE_CENTS, MAX_PROCEDURE_LENGTH } = require('../models/TreatmentPlan');

const byPatient = [param('id').isMongoId().withMessage('Dossier patient invalide')];
const byPlan = [param('planId').isMongoId().withMessage('Plan de traitement invalide')];
const integer = (field, min, max = Number.MAX_SAFE_INTEGER) =>
  body(field).custom((value) => Number.isSafeInteger(value) && value >= min && value <= max);

const items = () => [
  body('items').isArray({ min: 1, max: MAX_ITEMS }).withMessage(`Saisissez entre 1 et ${MAX_ITEMS} actes`),
  body('items.*.tooth').custom((value) => Patient.TOOTH_NUMBERS.includes(value)).withMessage('Numéro de dent FDI invalide'),
  body('items.*.procedure').isString().withMessage("Saisissez le libellé de l'acte").bail().trim()
    .isLength({ min: 1, max: MAX_PROCEDURE_LENGTH }).withMessage(`Le libellé doit contenir entre 1 et ${MAX_PROCEDURE_LENGTH} caractères`),
  integer('items.*.sessions', 1, MAX_SESSIONS).withMessage(`Le nombre de séances doit être compris entre 1 et ${MAX_SESSIONS}`),
  integer('items.*.rateCents', 0, MAX_RATE_CENTS).withMessage('Tarif en centimes invalide')
];

exports.byPatient = byPatient;
exports.byPlan = byPlan;
exports.create = [...byPatient, ...items()];
exports.update = [
  ...byPatient, ...byPlan, ...items(),
  body('status').custom((value) => STATUSES.includes(value)).withMessage('Statut invalide'),
  integer('version', 0).withMessage('Version invalide')
];
