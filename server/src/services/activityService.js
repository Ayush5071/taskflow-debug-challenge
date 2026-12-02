
const { Activity, User } = require('../models');

/**
 * Normalise values so snapshots can be compared and stored as plain JSON.
 */
function normalise(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(normalise);
  }

  if (typeof value === 'object') {
    if (value._bsontype === 'ObjectId') {
      return String(value);
    }

    if (value._id) {
      return String(value._id);
    }

    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        normalise(val),
      ])
    );
  }

  return value;
}

/**
 * Compute field-level changes between two task snapshots.
 * Returns [{ field, from, to }] only when values differ.
 */
function diffFields(before, after, fields) {
  const changes = [];

  for (const field of fields) {
    const from = normalise(before?.[field]);
    const to = normalise(after?.[field]);

    if (JSON.stringify(from) !== JSON.stringify(to)) {
      changes.push({
        field,
        from,
        to,
      });
    }
  }

  return changes;
}

/**
 * Common context for task-related events.
 * Actor defaults to the task reporter for system-generated events.
 */
function taskActivityContext(task) {
  return {
    project: task.project,
    task: task._id,
    taskTitle: task.title,
    actor: task.reporter,
  };
}

/**
 * Create an activity record.
 */
async function recordActivity({
  project,
  task = null,
  taskTitle = null,
  actor,
  action,
  changes = [],
  meta = {},
}) {
  return Activity.create({
    project,
    task,
    taskTitle,
    actor,
    action,
    changes,
    meta,
  });
}

/**
 * Convert an activity document into an API-friendly DTO.
 */
function toActivityDTO(activity) {
  const obj =
    typeof activity.toObject === 'function'
      ? activity.toObject()
      : activity;

  return {
    id: obj._id ? String(obj._id) : null,
    project: obj.project ? String(obj.project) : null,
    task: obj.task ? String(obj.task) : null,
    taskTitle: obj.taskTitle || null,
    actor: obj.actor ? User.toSummary(obj.actor) : null,
    action: obj.action,
    changes: obj.changes || [],
    meta: obj.meta || {},
    createdAt: obj.createdAt || null,
  };
}

module.exports = {
  diffFields,
  taskActivityContext,
  recordActivity,
  toActivityDTO,
  normalise,
};
