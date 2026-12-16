/** Statistiques d'activité d'un dentiste à partir de ses rendez-vous (calcul pur, testable). */
const { addDays, toMinutes } = require('./availability');

const WEEKS = 8;
const MONTHS = 6;

/** Lundi de la semaine d'une date « AAAA-MM-JJ ». */
function mondayOf(date) {
  const day = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -day);
}

/** Premier jour du mois, décalé de n mois. */
function monthStart(date, n = 0) {
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/** Classe un rendez-vous : consultation (honoré, passé), à venir, ou annulé. */
function kindOf(appointment, now) {
  if (appointment.status === 'annule') return 'cancelled';
  const past = appointment.date < now.date
    || (appointment.date === now.date && toMinutes(appointment.start) <= now.minutes);
  return past ? 'consultations' : 'upcoming';
}

const emptyBucket = (key) => ({ key, total: 0, consultations: 0, upcoming: 0, cancelled: 0 });

/** Début de la période affichée : 8 semaines ou 6 mois, période en cours comprise. */
function periodStart(period, today) {
  return period === 'mois' ? monthStart(today, -(MONTHS - 1)) : addDays(mondayOf(today), -7 * (WEEKS - 1));
}

/**
 * Totaux et série par semaine ou par mois.
 * Le taux d'annulation = annulés / tous les rendez-vous de la période.
 */
function buildStats(appointments, period, now) {
  const from = periodStart(period, now.date);
  const keys = period === 'mois'
    ? Array.from({ length: MONTHS }, (_, i) => monthStart(from, i))
    : Array.from({ length: WEEKS }, (_, i) => addDays(from, 7 * i));
  const buckets = new Map(keys.map((k) => [k, emptyBucket(k)]));
  const totals = emptyBucket('total');

  for (const a of appointments) {
    if (a.date < from) continue;
    const key = period === 'mois' ? monthStart(a.date) : mondayOf(a.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const kind = kindOf(a, now);
    for (const target of [bucket, totals]) {
      target.total += 1;
      target[kind] += 1;
    }
  }

  const rate = totals.total === 0 ? 0 : Math.round((totals.cancelled / totals.total) * 1000) / 10;
  const today = appointments.filter((a) => a.date === now.date && kindOf(a, now) === 'upcoming').length;
  delete totals.key;
  return { period, from, totals: { ...totals, cancellationRate: rate, todayRemaining: today }, series: [...buckets.values()] };
}

module.exports = { buildStats, periodStart, mondayOf, monthStart, kindOf };
