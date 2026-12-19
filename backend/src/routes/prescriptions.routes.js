const router = require('express').Router();
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const rules = require('../validators/prescriptions.validators');
const prescriptions = require('../controllers/prescriptions.controller');

// Vérification publique via QR code : renvoie uniquement l'authenticité (aucune donnée médicale).
router.get('/verify/:code', validate(rules.verifyCode), asyncHandler(prescriptions.verify));

module.exports = router;
