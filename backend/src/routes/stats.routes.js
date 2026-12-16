const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { query } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const stats = require('../controllers/stats.controller');

// Statistiques d'activité du dentiste connecté (ses propres rendez-vous uniquement)
router.get(
  '/activity',
  authenticate,
  authorize('dentiste'),
  validate([query('period').optional().isIn(['semaine', 'mois']).withMessage('Période : semaine ou mois')]),
  asyncHandler(stats.activity)
);

module.exports = router;
