import { STATUS_OPTIONS, PRIORITY_OPTIONS, SORT_OPTIONS, countActiveFilters } from '../services/taskQuery';

export default function TaskFilters({ filters, members = [], onChange, onReset }) {
  const active = countActiveFilters(filters);

  return (
    <div className="card grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto]">
      <label className="sr-only" htmlFor="task-search">
        Search tasks
      </label>
      <input
        id="task-search"
        className="input"
        type="search"
        placeholder="Search title or description…"
        value={filters.q}
        onChange={(e) => onChange({ q: e.target.value })}
      />

      <label className="sr-only" htmlFor="filter-status">
        Status
      </label>
      <select id="filter-status" className="input" value={filters.status} onChange={(e) => onChange({ status: e.target.value })}>
        <option value="">All statuses</option>
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="filter-priority">
        Priority
      </label>
      <select id="filter-priority" className="input" value={filters.priority} onChange={(e) => onChange({ priority: e.target.value })}>
        <option value="">All priorities</option>
        {PRIORITY_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="filter-assignee">
        Assignee
      </label>
      <select id="filter-assignee" className="input" value={filters.assignee} onChange={(e) => onChange({ assignee: e.target.value })}>
        <option value="">Anyone</option>
        <option value="me">Assigned to me</option>
        <option value="unassigned">Unassigned</option>
        {members.map((m) => (
          <option key={m.user.id} value={m.user.id}>
            {m.user.name}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="filter-sort">
        Sort
      </label>
      <select id="filter-sort" className="input" value={filters.sort} onChange={(e) => onChange({ sort: e.target.value })}>
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <button type="button" className="btn-ghost" onClick={onReset} disabled={active === 0}>
        Clear{active ? ` (${active})` : ''}
      </button>
    </div>
  );
}
