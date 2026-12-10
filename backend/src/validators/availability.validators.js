const { body, param, query } = require('express-validator');
const { SLOT_DURATIONS } = require('../models/Availability');
const { TIME_RE, toMinutes, findOverlap, overlapMessage } = require('../services/availability');

const isoDate = (chain) => chain
  .isString().bail()
  .matches(/^\d{4}-\d{2}-\d{2}$/).bail()
  .isISO8601({ strict: true });

exports.update = [
  body('slotDuration')
    .isInt().bail().toInt()
    .isIn(SLOT_DURATIONS).withMessage(`Durée d'un créneau : ${SLOT_DURATIONS.join(', ')} minutes`),
  body('weekly').isArray({ max: 50 }).withMessage('Liste des plages attendue (50 maximum)'),
  body('weekly.*.day').isInt({ min: 0, max: 6 }).withMessage('Jour invalide').toInt(),
  body('weekly.*.start').isString().bail().matches(TIME_RE).withMessage('Heure de début invalide (HH:MM)'),
  body('weekly.*.end').isString().bail().matches(TIME_RE).withMessage('Heure de fin invalide (HH:MM)')
    .bail()
    .custom((end, { req, path }) => {
      const index = Number(path.match(/\[(\d+)\]/)[1]);
      const { start } = req.body.weekly[index] || {};
      if (typeof start !== 'string' || !TIME_RE.test(start)) return true;
      return toMinutes(end) - toMinutes(start) >= Number(req.body.slotDuration || 0);
    })
    .withMessage('Une plage doit finir après son début et contenir au moins un créneau'),
  body('weekly')
    .custom((weekly) => {
      const valid = weekly.every((r) => r && Number.isInteger(r.day) && TIME_RE.test(r.start) && TIME_RE.test(r.end));
      if (!valid) return true;
      const overlap = findOverlap(weekly);
      if (overlap) throw new Error(overlapMessage(overlap));
      return true;
    }),
  body('closedDays').isArray({ max: 366 }).withMessage('Liste des jours fermés attendue (366 maximum)'),
  isoDate(body('closedDays.*.date')).withMessage('Date de fermeture invalide'),
  body('closedDays.*.reason').optional({ values: 'falsy' })
    .isString().bail().trim().isLength({ max: 120 }).withMessage('Motif trop long (120 caractères maximum)'),
  body('closedDays')
    .custom((days) => new Set(days.map((d) => d && d.date)).size === days.length)
    .withMessage('Une même date de fermeture est saisie deux fois')
];

exports.slots = [
  param('dentistId').isMongoId().withMessage('Identifiant invalide'),
  isoDate(query('from').optional()).withMessage('Date de début invalide'),
  isoDate(query('to').optional()).withMessage('Date de fin invalide')
];
