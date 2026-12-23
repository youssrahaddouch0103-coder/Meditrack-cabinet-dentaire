const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
// Le champ specialty est peuplé (populate) : le modèle Specialty doit être enregistré avec User (MTD-58)
require('./Specialty');

const ROLES = ['patient', 'dentiste', 'assistant', 'admin'];
const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: [true, 'Le prénom est obligatoire'], trim: true, maxlength: 60 },
    // Obligatoire à l'inscription (validateur), facultatif pour les comptes créés par le seed
    lastName: { type: String, trim: true, maxlength: 60, default: '' },
    email: {
      type: String,
      required: [true, "L'email est obligatoire"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email invalide']
    },
    phone: { type: String, trim: true, maxlength: 20 },
    password: { type: String, required: true, minlength: 8, select: false },
    role: { type: String, enum: ROLES, default: 'patient' },
    // Renseignés pour les dentistes uniquement
    specialty: { type: mongoose.Schema.Types.ObjectId, ref: 'Specialty' },
    title: { type: String, trim: true, maxlength: 80 },
    // Compte patient : dossier médical rattaché par le dentiste (MTD-18)
    patientRecord: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', unique: true, sparse: true },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
    // Blocage temporaire après trop d'échecs au code 2FA
    lockUntil: Date
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
  return next();
});

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil > new Date());
};

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    delete ret.password;
    return ret;
  }
});

const User = mongoose.model('User', userSchema);
User.ROLES = ROLES;

module.exports = User;
