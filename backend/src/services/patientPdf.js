const PDFDocument = require('pdfkit');

const TOOTH_LABELS = {
  'non-renseigne': 'Non renseigné',
  saine: 'Saine',
  carie: 'Carie',
  obturee: 'Obturée',
  couronne: 'Couronne',
  devitalisee: 'Dévitalisée',
  implant: 'Implant',
  absente: 'Absente',
  'a-surveiller': 'À surveiller'
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString('fr-FR', { timeZone: 'UTC' }) : '—');

/** Fiche patient au format PDF (A4), renvoyée sous forme de Buffer. */
function renderPatientPdf(patient) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: `Dossier ${patient.fileNumber || ''}`, Author: 'MediTrack' } });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const heading = (text) => {
      doc.moveDown(0.8).font('Helvetica-Bold').fontSize(13).fillColor('#0369a1').text(text);
      doc.moveDown(0.3).font('Helvetica').fontSize(11).fillColor('#0f172a');
    };
    const line = (label, value) => {
      doc.font('Helvetica-Bold').text(`${label} : `, { continued: true }).font('Helvetica').text(value || '—');
    };
    const list = (items) => {
      if (!items || items.length === 0) doc.fillColor('#64748b').text('Rien de signalé').fillColor('#0f172a');
      else items.forEach((item) => doc.text(`•  ${item}`));
    };

    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0f172a').text('MediTrack · Dossier patient');
    doc.font('Helvetica').fontSize(10).fillColor('#64748b')
      .text(`Dossier ${patient.fileNumber || '—'} · édité le ${formatDate(new Date())}`);

    heading('Identité et contact');
    line('Nom', `${(patient.lastName || '').toUpperCase()} ${patient.firstName || ''}`);
    line('Date de naissance', formatDate(patient.birthDate));
    line('Téléphone', patient.phone);
    line('E-mail', patient.email);
    line('Adresse', patient.address);

    heading('Allergies');
    list(patient.allergies);
    heading('Antécédents médicaux');
    list(patient.medicalHistory);
    heading('Traitements en cours');
    list(patient.ongoingTreatments);

    heading('Schéma dentaire (numérotation FDI)');
    const teeth = (patient.odontogram || []).filter((t) => t.status !== 'non-renseigne');
    if (teeth.length === 0) {
      doc.fillColor('#64748b').text('Aucune dent renseignée pour le moment.').fillColor('#0f172a');
    } else {
      teeth.forEach((t) => doc.text(`Dent ${t.number} : ${TOOTH_LABELS[t.status] || t.status}`));
    }

    doc.moveDown(2).fontSize(9).fillColor('#64748b')
      .text('Document personnel et confidentiel, généré depuis votre espace patient MediTrack.');
    doc.end();
  });
}

module.exports = { renderPatientPdf, TOOTH_LABELS };
