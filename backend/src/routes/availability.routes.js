const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const rules = require('../validators/availability.validators');
const availability = require('../controllers/availability.controller');

router.use(authenticate);

// Le dentiste gère ses propres disponibilités
router.get('/me', authorize('dentiste'), asyncHandler(availability.getMine));
router.put('/me', authorize('dentiste'), validate(rules.update), asyncHandler(availability.updateMine));

// Dentistes qui ont publié leurs horaires : liste proposée au patient pour réserver (MTD-32)
router.get('/dentists', asyncHandler(availability.dentists));

// Créneaux libres d'un dentiste : tout utilisateur connecté (le patient en aura besoin pour réserver)
router.get('/:dentistId/slots', validate(rules.slots), asyncHandler(availability.slots));

module.exports = router;
