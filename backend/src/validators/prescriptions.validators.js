const { body, param } = require('express-validator');
const {
  MAX_ITEMS,
  MAX_MEDICATION_LENGTH,
  MAX_DOSAGE_LENGTH,
  MAX_DURATION_LENGTH,
  MAX_NOTES_LENGTH
} = require('../models/Prescription');

const byPatient = [param('id').isMongoId().withMessage('Dossier patient invalide')];
const byPrescription = [param('prescriptionId').isMongoId().withMessage('Ordonnance invalide')];
const verifyCode = [
  param('code').isHexadecimal().isLength({ min: 16, max: 64 }).withMessage('Code de vérification invalide')
];

const textField = (field, label, max) =>
  body(field)
    .isString().withMessage(`${label} obligatoire`).bail()
    .trim()
    .isLength({ min: 1, max }).withMessage(`${label} : entre 1 et ${max} caractères`);

exports.byPatient = byPatient;
exports.byPrescription = byPrescription;
exports.verifyCode = verifyCode;
exports.create = [
  ...byPatient,
  body('items').isArray({ min: 1, max: MAX_ITEMS }).withMessage(`Saisissez entre 1 et ${MAX_ITEMS} médicament(s)`),
  textField('items.*.medication', 'Médicament', MAX_MEDICATION_LENGTH),
  textField('items.*.dosage', 'Posologie', MAX_DOSAGE_LENGTH),
  textField('items.*.duration', 'Durée', MAX_DURATION_LENGTH),
  body('notes')
    .optional({ values: 'null' })
    .isString().withMessage('Notes invalides').bail()
    .trim()
    .isLength({ max: MAX_NOTES_LENGTH }).withMessage(`Les notes ne doivent pas dépasser ${MAX_NOTES_LENGTH} caractères`)
];
