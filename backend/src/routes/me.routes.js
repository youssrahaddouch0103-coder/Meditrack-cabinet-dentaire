const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const asyncHandler = require('../utils/asyncHandler');
const me = require('../controllers/me.controller');

// Espace patient : uniquement son propre dossier, en lecture seule
router.get('/dossier', authenticate, authorize('patient'), asyncHandler(me.record));
router.get('/dossier/pdf', authenticate, authorize('patient'), asyncHandler(me.recordPdf));

module.exports = router;
