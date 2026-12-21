const Appointment = require('../models/Appointment');
const Specialty = require('../models/Specialty');
const User = require('../models/User');
const { cabinetNow } = require('../services/availability');
const { buildReport, toCsv } = require('../services/specialtyReport');

const pad = (n) => String(n).padStart(2, '0');

/** Agregation MongoDB : rendez-vous groupes par specialite du dentiste. */
async function specialtyReport(req) {
  const { from, to } = req.query;
  const now = cabinetNow();
  const time = `${pad(Math.floor(now.minutes / 60))}:${pad(now.minutes % 60)}`;

  const date = {};
  if (from) date.$gte = from;
  if (to) date.$lte = to;

  const isPast = {
    $or: [
      { $lt: ['$date', now.date] },
      { $and: [{ $eq: ['$date', now.date] }, { $lte: ['$start', time] }] }
    ]
  };
  const kept = { $ne: ['$status', 'annule'] };
  const count = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });

  const rows = await Appointment.aggregate([
    { $match: Object.keys(date).length ? { date } : {} },
    { $lookup: { from: User.collection.name, localField: 'dentist', foreignField: '_id', as: 'dentistDoc' } },
    { $unwind: { path: '$dentistDoc', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: '$dentistDoc.specialty',
        dentists: { $addToSet: '$dentist' },
        total: { $sum: 1 },
        consultations: count({ $and: [kept, isPast] }),
        upcoming: count({ $and: [kept, { $not: [isPast] }] }),
        cancelled: count({ $eq: ['$status', 'annule'] })
      }
    },
    { $lookup: { from: Specialty.collection.name, localField: '_id', foreignField: '_id', as: 'specialty' } },
    { $unwind: { path: '$specialty', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        slug: '$specialty.slug',
        name: '$specialty.name',
        dentists: { $size: '$dentists' },
        total: 1,
        consultations: 1,
        upcoming: 1,
        cancelled: 1
      }
    }
  ]);

  const specialties = await Specialty.find({ active: true }).select('slug name').lean();
  return buildReport(rows, specialties, { from, to });
}

exports.specialties = async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await specialtyReport(req));
};

exports.specialtiesCsv = async (req, res) => {
  const csv = toCsv(await specialtyReport(req));
  res.set('Cache-Control', 'no-store')
    .set('Content-Type', 'text/csv; charset=utf-8')
    .set('Content-Disposition', 'attachment; filename="rapport-specialites.csv"')
    .send(csv);
};