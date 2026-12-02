const { Activity, User } = require('../models');

/** Normalise a value so two snapshots can be compared and stored as plain JSON. */
function normalise(value) {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalise);
  if (typeof value === 'object' && value._bsontype === 'ObjectId') return String(value);
  if (typeof value === 'object' && value._id) return String(value._id);
  return value;
}

/**
 * Compute field-level changes between two task snapshots.
 * Returns [{ field, from, to }] only for fields whose value differs.
 */
function diffFields(before, after, fields) {
  const changes = [];
  for (const field of fields) {
    const from = normalise(before ? before[field] : null);
    const to = normalise(after ? after[field] : null);
    if (JSON.stringify(from) !== JSON.stringify(to)) changes.push({ field, from, to });
  }
  return changes;
}

/**
 * Common context for task-related events. `actor` defaults to the task reporter
 * for system generated events; request handlers pass the acting user explicitly.
 */
function taskActivityContext(task, actor) {
  return {
    project: task.project,
    task: task._id,
    taskTitle: task.title,
    actor: actor || task.reporter,
  };
}

async function recordActivity({ project, task = null, taskTitle = null, actor, action, changes = [], meta }) {
  return Activity.create({ project, task, taskTitle, actor, action, changes, meta });
}

function toActivityDTO(activity) {
  const obj = typeof activity.toObject === 'function' ? activity.toObject() : activity;
  return {
    id: String(obj._id),
    project: String(obj.project),
    task: obj.task ? String(obj.task) : null,
    taskTitle: obj.taskTitle || null,
    actor: User.toSummary(obj.actor),
    action: obj.action,
    changes: obj.changes || [],
    meta: obj.meta,
    createdAt: obj.createdAt,
  };
}

module.exports = { diffFields, taskActivityContext, recordActivity, toActivityDTO, normalise };
