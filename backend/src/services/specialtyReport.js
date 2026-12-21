/** Rapport d'activite par specialite : calculs purs et export CSV. */
const NO_SPECIALTY = 'Sans sp\u00e9cialit\u00e9';
const HEADER = ['Sp\u00e9cialit\u00e9', 'Dentistes actifs', 'Rendez-vous', 'Consultations', '\u00c0 venir', 'Annul\u00e9s', "Taux d'annulation (%)"];

const rate = (cancelled, total) => (total === 0 ? 0 : Math.round((cancelled / total) * 1000) / 10);

/** rows : resultat de l'agregation ; specialties : specialites actives (affichees meme sans rendez-vous). */
function buildReport(rows, specialties, range) {
  const list = rows.map((r) => ({
    slug: r.slug || null,
    name: r.name || NO_SPECIALTY,
    dentists: r.dentists,
    total: r.total,
    consultations: r.consultations,
    upcoming: r.upcoming,
    cancelled: r.cancelled
  }));
  const seen = new Set(list.map((r) => r.slug));
  for (const s of specialties) {
    if (!seen.has(s.slug)) {
      list.push({ slug: s.slug, name: s.name, dentists: 0, total: 0, consultations: 0, upcoming: 0, cancelled: 0 });
    }
  }
  list.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'fr'));

  const sum = (key) => list.reduce((n, r) => n + r[key], 0);
  const totals = {
    dentists: sum('dentists'),
    total: sum('total'),
    consultations: sum('consultations'),
    upcoming: sum('upcoming'),
    cancelled: sum('cancelled')
  };
  totals.cancellationRate = rate(totals.cancelled, totals.total);

  return {
    from: (range && range.from) || null,
    to: (range && range.to) || null,
    rows: list.map((r) => ({ ...r, cancellationRate: rate(r.cancelled, r.total) })),
    totals
  };
}

/** Une cellule CSV : guillemets si besoin, et neutralisation des formules Excel. */
function cell(value) {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const decimal = (n) => String(n).replace('.', ',');

function toCsv(report) {
  const line = (r, name) => [name, r.dentists, r.total, r.consultations, r.upcoming, r.cancelled, decimal(r.cancellationRate)]
    .map(cell).join(';');
  const lines = [
    HEADER.map(cell).join(';'),
    ...report.rows.map((r) => line(r, r.name)),
    line(report.totals, 'Total')
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

module.exports = { buildReport, toCsv };