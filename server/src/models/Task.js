const mongoose = require('mongoose');

const TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done'];
const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const taskSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 160 },
    description: { type: String, trim: true, maxlength: 5000, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'medium' },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dueDate: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    labels: {
      type: [{ type: String, trim: true, maxlength: 24 }],
      default: [],
      validate: [(v) => v.length <= 8, 'A task can have at most 8 labels'],
    },
    // Optimistic concurrency counter. Incremented on every successful update.
    version: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

taskSchema.index({ project: 1, status: 1, priority: 1 });
taskSchema.index({ project: 1, createdAt: -1 });
taskSchema.index({ assignee: 1, status: 1 });

taskSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    ret.id = String(ret._id);
    delete ret._id;
    return ret;
  },
});

taskSchema.statics.STATUSES = TASK_STATUSES;
taskSchema.statics.PRIORITIES = TASK_PRIORITIES;

module.exports = mongoose.model('Task', taskSchema);
