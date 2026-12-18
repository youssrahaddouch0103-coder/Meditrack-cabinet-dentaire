const { body, param } = require('express-validator');
const { MAX_LENGTH } = require('../models/Consultation');

const text = (field, label, required = false) => {
  const chain = body(field);
  return (required ? chain.exists({ values: 'falsy' }).withMessage(`${label} est obligatoire`).bail() : chain.optional({ values: 'null' }))
    .isString().withMessage(`${label} doit être un texte`).bail()
    .trim()
    .isLength({ max: MAX_LENGTH[field] }).withMessage(`${label} : ${MAX_LENGTH[field]} caractères maximum`);
};

const fields = (diagnosisRequired) => [
  text('reason', 'Le motif'),
  text('examination', "L'examen"),
  text('diagnosis', 'Le diagnostic', diagnosisRequired)
    .custom((value) => value.length > 0).withMessage('Le diagnostic est obligatoire'),
  text('notes', 'Les notes')
];

exports.byAppointment = [param('appointmentId').isMongoId().withMessage('Identifiant invalide')];

exports.create = [
  body('appointmentId').isMongoId().withMessage('Rendez-vous invalide'),
  ...fields(true)
];

exports.update = [
  param('id').isMongoId().withMessage('Identifiant invalide'),
  ...fields(false)
];

exports.byPatient = [param('id').isMongoId().withMessage('Identifiant invalide')];
