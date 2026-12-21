const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const reports = require('../controllers/reports.controller');
const rules = require('../validators/reports.validators');

// Rapports d'activite par specialite : administrateur uniquement
router.get('/specialties', authenticate, authorize('admin'), validate(rules.period), asyncHandler(reports.specialties));
router.get('/specialties/csv', authenticate, authorize('admin'), validate(rules.period), asyncHandler(reports.specialtiesCsv));

module.exports = router;