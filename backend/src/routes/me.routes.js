const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const planRules = require('../validators/treatmentPlans.validators');
const me = require('../controllers/me.controller');

// Espace patient : uniquement son propre dossier, en lecture seule
router.get('/dossier', authenticate, authorize('patient'), asyncHandler(me.record));
router.get('/dossier/pdf', authenticate, authorize('patient'), asyncHandler(me.recordPdf));
router.get('/dossier/treatment-plans', authenticate, authorize('patient'), asyncHandler(me.treatmentPlans));
router.get('/dossier/treatment-plans/:planId/pdf', authenticate, authorize('patient'), validate(planRules.byPlan), asyncHandler(me.treatmentPlanPdf));

module.exports = router;
