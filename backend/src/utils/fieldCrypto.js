const crypto = require('crypto');
const env = require('../config/env');

// AES-256-GCM : chiffre ET authentifie (toute modification des donnees est detectee).
const ALGORITHM = 'aes-256-gcm';
const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_PATTERN = /^[0-9a-fA-F]{64}$/;

function getKey() {
  if (!KEY_PATTERN.test(env.encryptionKey || '')) {
    throw new Error('ENCRYPTION_KEY manquante ou invalide (64 caracteres hexadecimaux).');
  }
  return Buffer.from(env.encryptionKey, 'hex');
}

/** Chiffre un texte. Un IV aleatoire est utilise a chaque appel : deux chiffrements du meme texte different. */
function encrypt(text) {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const data = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

function decrypt(payload) {
  if (typeof payload !== 'string' || !payload.startsWith(PREFIX)) {
    throw new Error('Donnee chiffree invalide.');
  }
  const buffer = Buffer.from(payload.slice(PREFIX.length), 'base64');
  const iv = buffer.subarray(0, IV_LENGTH);
  const tag = buffer.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const data = buffer.subarray(IV_LENGTH + TAG_LENGTH);
  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

const encryptJson = (value) => encrypt(JSON.stringify(value));
const decryptJson = (payload) => JSON.parse(decrypt(payload));

module.exports = { encrypt, decrypt, encryptJson, decryptJson, PREFIX };
