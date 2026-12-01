import { useEffect, useState } from 'react';
import { InlineError, Modal } from './ui';
import { STATUS_OPTIONS, PRIORITY_OPTIONS } from '../services/taskQuery';
import { toDateInputValue } from '../services/format';

const EMPTY = { title: '', description: '', status: 'todo', priority: 'medium', assignee: '', dueDate: '', labels: '' };

function toForm(task) {
  if (!task) return EMPTY;
  return {
    title: task.title,
    description: task.description || '',
    status: task.status,
    priority: task.priority,
    assignee: task.assignee?.id || '',
    dueDate: toDateInputValue(task.dueDate),
    labels: (task.labels || []).join(', '),
  };
}

function toPayload(form) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    status: form.status,
    priority: form.priority,
    assignee: form.assignee || null,
    dueDate: form.dueDate ? new Date(`${form.dueDate}T12:00:00.000Z`).toISOString() : null,
    labels: form.labels
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean),
  };
}

/**
 * Create or edit a task. When `task` is provided the modal is in edit mode and
 * `onSubmit` receives the payload; the parent sends it with the task version.
 */
export default function TaskFormModal({ open, task, members, canDelete, onClose, onSubmit, onDelete }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const editing = Boolean(task);

  useEffect(() => {
    if (open) {
      setForm(toForm(task));
      setError(null);
    }
  }, [open, task]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(toPayload(form));
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    setSaving(true);
    try {
      await onDelete();
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit task' : 'New task'}
      wide
      footer={
        <>
          {editing && canDelete && (
            <button type="button" className="btn-danger mr-auto" onClick={handleDelete} disabled={saving}>
              Delete
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="task-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Create task'}
          </button>
        </>
      }
    >
      <form id="task-form" className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        {error && (
          <div className="sm:col-span-2">
            <InlineError error={error} />
            {error.code === 'VERSION_CONFLICT' && (
              <p className="mt-2 text-sm text-slate-600">Close this dialog and reopen the task to load the latest version.</p>
            )}
          </div>
        )}
        <div className="sm:col-span-2">
          <label className="label" htmlFor="task-title">
            Title
          </label>
          <input id="task-title" className="input" required minLength={2} maxLength={160} value={form.title} onChange={set('title')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="task-description">
            Description
          </label>
          <textarea id="task-description" className="input min-h-[96px]" maxLength={5000} value={form.description} onChange={set('description')} />
        </div>
        <div>
          <label className="label" htmlFor="task-status">
            Status
          </label>
          <select id="task-status" className="input" value={form.status} onChange={set('status')}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="task-priority">
            Priority
          </label>
          <select id="task-priority" className="input" value={form.priority} onChange={set('priority')}>
            {PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="task-assignee">
            Assignee
          </label>
          <select id="task-assignee" className="input" value={form.assignee} onChange={set('assignee')}>
            <option value="">Unassigned</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="task-due">
            Due date
          </label>
          <input id="task-due" type="date" className="input" value={form.dueDate} onChange={set('dueDate')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="task-labels">
            Labels <span className="font-normal text-slate-400">(comma separated, max 8)</span>
          </label>
          <input id="task-labels" className="input" value={form.labels} onChange={set('labels')} placeholder="frontend, bug" />
        </div>
      </form>
    </Modal>
  );
}
