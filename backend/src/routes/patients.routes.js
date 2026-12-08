const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const rules = require('../validators/patients.validators');
const patients = require('../controllers/patients.controller');

router.use(authenticate);

// Consultation : dentiste et assistant(e). L'assistant(e) n'a aucun accès en écriture.
router.get('/', authorize('dentiste', 'assistant'), validate(rules.list), asyncHandler(patients.list));
router.get('/:id', authorize('dentiste', 'assistant'), validate(rules.byId), asyncHandler(patients.getById));

// Journal des accès : dentiste et admin
router.get('/:id/access-log', authorize('dentiste', 'admin'), validate(rules.byId), asyncHandler(patients.accessLog));

router.post('/', authorize('dentiste'), validate(rules.create), asyncHandler(patients.create));

// Mise à jour réservée au dentiste (rubriques médicales et état des dents)
router.put('/:id', authorize('dentiste'), validate(rules.update), asyncHandler(patients.update));

module.exports = router;
