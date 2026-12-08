const Patient = require('../models/Patient');
const { decryptJson, encryptJson } = require('../utils/fieldCrypto');

const fields = Patient.ENCRYPTED_FIELDS;
const pending = { $or: fields.map((field) => ({ [field]: { $exists: true } })) };
const projection = Object.fromEntries(
  fields.flatMap((field) => [[field, 1], [`${field}Enc`, 1]])
);

function assertMedicalEntries(entries) {
  if (!Array.isArray(entries) || entries.some((entry) => typeof entry !== 'string')) {
    throw new Error('Migration des dossiers patients impossible : rubrique médicale invalide.');
  }
}

async function encryptPatientMedicalFields() {
  const patients = Patient.collection;
  let migrated = 0;

  // Utiliser la collection brute : le schéma actuel masque les anciennes rubriques.
  for await (const patient of patients.find(pending, { projection })) {
    const filter = { _id: patient._id };
    const encrypted = {};
    const plaintext = {};

    for (const field of fields) {
      if (!Object.hasOwn(patient, field)) continue;
      const encryptedField = `${field}Enc`;
      filter[field] = { $eq: patient[field] };
      plaintext[field] = '';

      if (patient[encryptedField] != null) {
        // La rubrique chiffrée représente une modification plus récente.
        assertMedicalEntries(decryptJson(patient[encryptedField]));
        filter[encryptedField] = { $eq: patient[encryptedField] };
      } else {
        filter[encryptedField] = Object.hasOwn(patient, encryptedField)
          ? { $type: 'null' }
          : { $exists: false };
        const entries = patient[field] ?? [];
        assertMedicalEntries(entries);
        encrypted[encryptedField] = encryptJson(entries);
      }
    }

    // Écrire et effacer ensemble, seulement si les valeurs lues sont toujours actuelles.
    const update = { $unset: plaintext };
    if (Object.keys(encrypted).length) update.$set = encrypted;
    const result = await patients.updateOne(filter, update);
    migrated += result.modifiedCount;
  }

  if (await patients.findOne(pending, { projection: { _id: 1 } })) {
    throw new Error('Des dossiers ont changé pendant la migration. Relancer la migration.');
  }
  return migrated;
}

module.exports = encryptPatientMedicalFields;
