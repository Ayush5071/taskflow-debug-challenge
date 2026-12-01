const mongoose = require('mongoose');

const ACTIVITY_ACTIONS = [
  'project.created',
  'project.updated',
  'member.added',
  'member.removed',
  'member.role_changed',
  'task.created',
  'task.updated',
  'task.deleted',
];

const changeSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    from: { type: mongoose.Schema.Types.Mixed, default: null },
    to: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null, index: true },
    // Snapshot so history stays readable after the task is deleted/renamed
    taskTitle: { type: String, default: null },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
    changes: { type: [changeSchema], default: [] },
    meta: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ project: 1, createdAt: -1 });

activitySchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    return ret;
  },
});

activitySchema.statics.ACTIONS = ACTIVITY_ACTIONS;

module.exports = mongoose.model('Activity', activitySchema);
