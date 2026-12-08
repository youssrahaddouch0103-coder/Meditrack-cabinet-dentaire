const router = require('express').Router({ mergeParams: true });
const { body, param } = require('express-validator');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const account = require('../controllers/patientAccount.controller');

const byId = param('id').isMongoId().withMessage('Identifiant invalide');

// Le dentiste rattache (ou détache) le compte en ligne d'un patient à son dossier
router.use(authenticate, authorize('dentiste'));

router.get('/', validate([byId]), asyncHandler(account.get));
router.put(
  '/',
  validate([byId, body('email').isString().bail().trim().isEmail().withMessage('Adresse e-mail invalide').customSanitizer((v) => v.toLowerCase())]),
  asyncHandler(account.link)
);
router.delete('/', validate([byId]), asyncHandler(account.unlink));

module.exports = router;
