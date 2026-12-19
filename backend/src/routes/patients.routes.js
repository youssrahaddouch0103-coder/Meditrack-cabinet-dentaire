const router = require('express').Router();
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const asyncHandler = require('../utils/asyncHandler');
const rules = require('../validators/patients.validators');
const patients = require('../controllers/patients.controller');
const consultations = require('../controllers/consultations.controller');
const consultationRules = require('../validators/consultations.validators');
const treatmentPlans = require('../controllers/treatmentPlans.controller');
const planRules = require('../validators/treatmentPlans.validators');
const prescriptions = require('../controllers/prescriptions.controller');
const prescriptionRules = require('../validators/prescriptions.validators');

router.use(authenticate);

// Consultation : dentiste et assistant(e). L'assistant(e) n'a aucun accès en écriture.
router.get('/', authorize('dentiste', 'assistant'), validate(rules.list), asyncHandler(patients.list));
router.get('/:id', authorize('dentiste', 'assistant'), validate(rules.byId), asyncHandler(patients.getById));

// Comptes-rendus de consultation du dossier (MTD-25) : lecture par le dentiste et l'assistant(e)
router.get('/:id/consultations', authorize('dentiste', 'assistant'), validate(consultationRules.byPatient), asyncHandler(consultations.listForPatient));

router.get('/:id/treatment-plans', authorize('dentiste'), validate(planRules.byPatient), asyncHandler(treatmentPlans.listForPatient));
router.post('/:id/treatment-plans', authorize('dentiste'), validate(planRules.create), asyncHandler(treatmentPlans.create));
router.put('/:id/treatment-plans/:planId', authorize('dentiste'), validate(planRules.update), asyncHandler(treatmentPlans.update));

// Ordonnances (MTD-26) : création réservée au dentiste ; lecture et PDF pour le dentiste et l'assistant(e)
router.get('/:id/prescriptions', authorize('dentiste', 'assistant'), validate(prescriptionRules.byPatient), asyncHandler(prescriptions.listForPatient));
router.post('/:id/prescriptions', authorize('dentiste'), validate(prescriptionRules.create), asyncHandler(prescriptions.create));
router.get('/:id/prescriptions/:prescriptionId/pdf', authorize('dentiste', 'assistant'), validate([...prescriptionRules.byPatient, ...prescriptionRules.byPrescription]), asyncHandler(prescriptions.downloadPdf));

// Journal des accès : dentiste et admin
router.get('/:id/access-log', authorize('dentiste', 'admin'), validate(rules.byId), asyncHandler(patients.accessLog));

router.post('/', authorize('dentiste'), validate(rules.create), asyncHandler(patients.create));

// Mise à jour réservée au dentiste (rubriques médicales et état des dents)
router.put('/:id', authorize('dentiste'), validate(rules.update), asyncHandler(patients.update));

module.exports = router;
