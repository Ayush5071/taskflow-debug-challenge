const mongoose = require('mongoose');

const PROJECT_ROLES = ['admin', 'member'];

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: PROJECT_ROLES, default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z][A-Z0-9]{1,5}$/, 'Key must be 2-6 letters/digits starting with a letter'],
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    color: { type: String, trim: true, default: 'indigo' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true }
);

projectSchema.index({ 'members.user': 1 });

projectSchema.methods.findMember = function findMember(userId) {
  return this.members.find((m) => String(m.user?._id || m.user) === String(userId)) || null;
};

projectSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    return ret;
  },
});

projectSchema.statics.ROLES = PROJECT_ROLES;

module.exports = mongoose.model('Project', projectSchema);
