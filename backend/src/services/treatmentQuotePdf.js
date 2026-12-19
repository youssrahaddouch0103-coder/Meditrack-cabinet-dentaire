const PDFDocument = require('pdfkit');

const STATUS_LABELS = { propose: 'Proposé', accepte: 'Accepté', refuse: 'Refusé' };
const amounts = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (cents) => `${amounts.format(cents / 100).replace(/[\u00a0\u202f]/g, ' ')} MAD`;

function renderTreatmentQuotePdf(patient, plan) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'Devis de soins dentaires', Author: 'MediTrack' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0f172a').text('MediTrack · Devis de soins dentaires');
    doc.moveDown().font('Helvetica').fontSize(11)
      .text(`Patient : ${patient.firstName} ${patient.lastName}`)
      .text(`Dossier : ${patient.fileNumber || '—'}`)
      .text(`Établi le ${new Date(plan.createdAt).toLocaleDateString('fr-FR', { timeZone: 'Africa/Casablanca' })}`)
      .text(`Statut : ${STATUS_LABELS[plan.status]}`);

    for (const item of plan.items) {
      const heading = `Dent ${item.tooth} · ${item.procedure}`;
      const price = `${item.sessions} séance(s) × ${money(item.rateCents)} = ${money(item.amountCents)}`;
      doc.font('Helvetica-Bold');
      const height = doc.heightOfString(heading) + doc.heightOfString(price) + 20;
      if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
      doc.moveDown(0.8).text(heading).font('Helvetica').text(price);
    }

    doc.moveDown(1.2).font('Helvetica-Bold').fontSize(14).text(`Total du devis : ${money(plan.totalCents)}`);
    doc.moveDown().font('Helvetica').fontSize(9).fillColor('#64748b').text('Document personnel et confidentiel.');
    doc.end();
  });
}

module.exports = { renderTreatmentQuotePdf };
