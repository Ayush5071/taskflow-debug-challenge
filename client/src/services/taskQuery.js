// Helpers that translate the task list UI state into API query strings.

export const STATUS_OPTIONS = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'in_review', label: 'In review' },
  { value: 'done', label: 'Done' },
];

export const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Newest first' },
  { value: 'createdAt', label: 'Oldest first' },
  { value: 'dueDate', label: 'Due date' },
  { value: '-updatedAt', label: 'Recently updated' },
  { value: 'title', label: 'Title A-Z' },
];

export const DEFAULT_TASK_FILTERS = {
  status: '',
  priority: '',
  assignee: '',
  q: '',
  sort: '-createdAt',
  page: 1,
  limit: 10,
};

/**
 * Build the query string for GET /api/projects/:id/tasks.
 * Empty filters are omitted; page/limit/sort are always sent.
 */
export function buildTaskQuery(filters = {}) {
  const f = { ...DEFAULT_TASK_FILTERS, ...filters };
  const params = new URLSearchParams();

  if (f.status) params.set('status', f.status);
  if (f.priority) params.set('priority', f.priority);
  if (f.assignee) params.set('assignee', f.assignee);
  if (typeof f.q === 'string' && f.q.trim()) params.set('q', f.q.trim());

  params.set('sort', f.sort || DEFAULT_TASK_FILTERS.sort);
  params.set('page', String(Math.max(1, Number(f.page) || 1)));
  params.set('limit', String(Math.max(1, Number(f.limit) || DEFAULT_TASK_FILTERS.limit)));
  return params.toString();
}

/** Count how many user-facing filters are active (for the "Clear filters" UI). */
export function countActiveFilters(filters = {}) {
  return ['status', 'priority', 'assignee', 'q'].filter((k) => {
    const v = filters[k];
    return typeof v === 'string' ? v.trim() !== '' : Boolean(v);
  }).length;
}

export const labelFor = (options, value) => options.find((o) => o.value === value)?.label || value;
