const { query } = require('express-validator');

const dateParam = (name) => query(name)
  .optional()
  .isString().bail()
  .matches(/^\d{4}-\d{2}-\d{2}$/).bail()
  .isISO8601({ strict: true })
  .withMessage('Date invalide (AAAA-MM-JJ)');

exports.period = [
  dateParam('from'),
  dateParam('to'),
  query('to').custom((to, { req }) => {
    if (to && req.query.from && req.query.from > to) {
      throw new Error('La date de fin doit suivre la date de d\u00e9but');
    }
    return true;
  })
];