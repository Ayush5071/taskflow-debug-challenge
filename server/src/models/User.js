const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../config/env');

const AVATAR_COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet', 'teal', 'orange'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address'],
    },
    passwordHash: { type: String, required: true, select: false },
    title: { type: String, trim: true, maxlength: 80, default: '' },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    avatarColor: { type: String, enum: AVATAR_COLORS, default: 'indigo' },
    // Incremented to revoke every token issued before the change (logout / password change)
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, config.bcryptRounds);
};

userSchema.methods.verifyPassword = function verifyPassword(plain) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    delete ret.passwordHash;
    delete ret.tokenVersion;
    return ret;
  },
});

userSchema.statics.AVATAR_COLORS = AVATAR_COLORS;

/** Minimal public representation used when embedding users in other resources. */
userSchema.statics.toSummary = function toSummary(user) {
  if (!user) return null;
  if (!user.name) return { id: String(user._id || user) };
  return { id: String(user._id), name: user.name, email: user.email, avatarColor: user.avatarColor };
};

module.exports = mongoose.model('User', userSchema);
