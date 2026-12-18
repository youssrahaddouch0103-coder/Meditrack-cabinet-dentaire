const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const rules = require('../validators/consultations.validators');
const consultations = require('../controllers/consultations.controller');

// Saisie du compte-rendu : le dentiste du rendez-vous uniquement
router.use(authenticate, authorize('dentiste'));

router.get('/appointment/:appointmentId', validate(rules.byAppointment), asyncHandler(consultations.getByAppointment));
router.post('/', validate(rules.create), asyncHandler(consultations.create));
router.put('/:id', validate(rules.update), asyncHandler(consultations.update));

module.exports = router;
