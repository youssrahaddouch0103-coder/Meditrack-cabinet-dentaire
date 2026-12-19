const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const env = require('../config/env');

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('fr-FR', { timeZone: 'Africa/Casablanca' }) : '—';

const dentistLabel = (dentist) => {
  if (!dentist) return 'Praticien MediTrack';
  const name = `${dentist.firstName || ''} ${dentist.lastName || ''}`.trim();
  return `${dentist.title || 'Dr'} ${name}`.trim();
};

/** Construit l'URL de vérification encodée dans le QR code. */
function buildVerificationUrl(verificationCode) {
  const base = (env.frontendUrl.split(',')[0] || 'http://localhost:8080').trim().replace(/\/+$/, '');
  return `${base}/verifier-ordonnance/${verificationCode}`;
}

/** Génère l'ordonnance médicale au format PDF (A4) avec en-tête, signature et QR code. */
async function renderPrescriptionPdf(patient, prescription) {
  const verifyUrl = buildVerificationUrl(prescription.verificationCode);
  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 110,
    margin: 1,
    errorCorrectionLevel: 'M'
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: {
        Title: `Ordonnance ${prescription.number || ''}`.trim(),
        Author: 'MediTrack'
      }
    });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const left = doc.page.margins.left;

    // En-tête cabinet
    doc.rect(left, 44, pageWidth, 4).fill('#0369a1');
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0f172a').text('MediTrack · Cabinet Dentaire', left, 58);
    doc.font('Helvetica').fontSize(10).fillColor('#475569')
      .text(dentistLabel(prescription.dentist), left, 84)
      .text(`Ordonnance n° ${prescription.number || '—'} · Émise le ${formatDate(prescription.issuedAt)}`, left, 98);

    doc.font('Helvetica-Bold').fontSize(13).fillColor('#0369a1')
      .text('ORDONNANCE MÉDICALE', left, 58, { width: pageWidth, align: 'right' });

    // Séparateur
    doc.moveTo(left, 122).lineTo(left + pageWidth, 122).strokeColor('#cbd5e1').lineWidth(1).stroke();

    // Informations patient
    doc.rect(left, 136, pageWidth, 56).fill('#f8fafc').strokeColor('#e2e8f0').stroke();
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0369a1').text('PATIENT', left + 14, 146);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a')
      .text(`${(patient.lastName || '').toUpperCase()} ${patient.firstName || ''}`.trim(), left + 14, 162);
    doc.font('Helvetica').fontSize(10).fillColor('#475569')
      .text(`Dossier : ${patient.fileNumber || '—'}`, left + 14, 162, { width: pageWidth - 28, align: 'right' });
    if (patient.birthDate) {
      doc.font('Helvetica').fontSize(9).fillColor('#64748b')
        .text(`Né(e) le ${formatDate(patient.birthDate)}`, left + 14, 178);
    }

    // Lignes de prescription
    doc.y = 216;
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#0f172a').text('Rp/', left, doc.y);
    doc.moveDown(0.6);

    prescription.items.forEach((item, index) => {
      const title = `${index + 1}. ${item.medication}`;
      const detail = `Posologie : ${item.dosage}   ·   Durée : ${item.duration}`;
      doc.font('Helvetica-Bold').fontSize(12);
      const blockHeight = doc.heightOfString(title, { width: pageWidth - 16 })
        + doc.font('Helvetica').fontSize(10.5).heightOfString(detail, { width: pageWidth - 28 }) + 22;
      if (doc.y + blockHeight > doc.page.height - 200) {
        doc.addPage();
        doc.y = 60;
      }
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a')
        .text(title, left + 8, doc.y, { width: pageWidth - 16 });
      doc.font('Helvetica').fontSize(10.5).fillColor('#334155')
        .text(detail, left + 20, doc.y + 3, { width: pageWidth - 28 });
      doc.moveDown(0.9);
    });

    if (prescription.notes) {
      if (doc.y + 80 > doc.page.height - 200) {
        doc.addPage();
        doc.y = 60;
      }
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0369a1').text('Recommandations', left);
      doc.moveDown(0.25);
      doc.font('Helvetica').fontSize(10).fillColor('#334155')
        .text(prescription.notes, left, doc.y, { width: pageWidth });
    }

    // Zone signature + QR code en bas de page
    const footerTop = Math.max(doc.y + 32, doc.page.height - 190);
    if (footerTop > doc.page.height - 150) doc.addPage();
    const blockY = footerTop > doc.page.height - 150 ? doc.page.height - 190 : footerTop;

    // QR code à gauche
    doc.image(qrBuffer, left, blockY, { width: 86, height: 86 });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a')
      .text("Vérifier l'authenticité", left + 98, blockY + 14);
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569')
      .text(`Réf. : ${prescription.verificationCode.slice(0, 12).toUpperCase()}`, left + 98, blockY + 29)
      .text('Scannez ce QR code pour confirmer', left + 98, blockY + 44)
      .text("la validité de l'ordonnance.", left + 98, blockY + 56);

    // Signature à droite
    const sigX = left + pageWidth - 195;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a')
      .text('Signature du praticien', sigX, blockY, { width: 195, align: 'center' });
    doc.moveTo(sigX + 20, blockY + 52)
      .bezierCurveTo(sigX + 55, blockY + 18, sigX + 95, blockY + 62, sigX + 135, blockY + 32)
      .bezierCurveTo(sigX + 150, blockY + 20, sigX + 162, blockY + 44, sigX + 178, blockY + 36)
      .strokeColor('#0369a1').lineWidth(1.6).stroke();
    doc.moveTo(sigX + 15, blockY + 60).lineTo(sigX + 180, blockY + 60)
      .strokeColor('#cbd5e1').lineWidth(0.75).stroke();
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a')
      .text(dentistLabel(prescription.dentist), sigX, blockY + 66, { width: 195, align: 'center' });
    doc.font('Helvetica').fontSize(8).fillColor('#64748b')
      .text(`Signé électroniquement · ${formatDate(prescription.issuedAt)}`, sigX, blockY + 80, { width: 195, align: 'center' });

    // Pied de page
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748b')
      .text(
        'Document médical personnel et confidentiel généré via MediTrack.',
        left,
        doc.page.height - 62,
        { width: pageWidth, align: 'center' }
      );

    doc.end();
  });
}

module.exports = { renderPrescriptionPdf, buildVerificationUrl };
