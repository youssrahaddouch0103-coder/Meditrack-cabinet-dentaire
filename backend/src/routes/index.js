const router = require('express').Router();

router.use('/health', require('./health.routes'));
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./users.routes'));
router.use('/patients/:id/account', require('./patientAccount.routes'));
router.use('/patients', require('./patients.routes'));
router.use('/me', require('./me.routes'));
router.use('/availability', require('./availability.routes'));
router.use('/appointments', require('./appointments.routes'));
router.use('/stock', require('./stock.routes'));
router.use('/agenda', require('./agenda.routes'));
router.use('/stats', require('./stats.routes'));
router.use('/consultations', require('./consultations.routes'));
router.use('/prescriptions', require('./prescriptions.routes'));
router.use('/reports', require('./reports.routes'));

module.exports = router;
