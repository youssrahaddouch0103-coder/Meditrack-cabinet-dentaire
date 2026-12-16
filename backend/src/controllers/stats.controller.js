const Appointment = require('../models/Appointment');
const { cabinetNow } = require('../services/availability');
const { buildStats, periodStart } = require('../services/activityStats');

/** Tableau de bord du dentiste connecté : rendez-vous, consultations, taux d'annulation, série. */
exports.activity = async (req, res) => {
  const period = req.query.period === 'mois' ? 'mois' : 'semaine';
  const now = cabinetNow();
  const from = periodStart(period, now.date);
  const appointments = await Appointment.find({ dentist: req.user.id, date: { $gte: from } })
    .select('date start status').lean();
  res.set('Cache-Control', 'no-store').json(buildStats(appointments, period, now));
};
