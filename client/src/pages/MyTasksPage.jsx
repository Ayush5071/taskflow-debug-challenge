import { useState } from 'react';
import { Link } from 'react-router-dom';
import { userService } from '../services/authService';
import { useAsync } from '../hooks/useAsync';
import { EmptyState, ErrorState, LoadingState, PriorityBadge, StatusBadge } from '../components/ui';
import { formatDate, isOverdue } from '../services/format';

const VIEWS = [
  { id: 'open', label: 'Open', status: 'todo,in_progress,in_review' },
  { id: 'done', label: 'Completed', status: 'done' },
  { id: 'all', label: 'All', status: '' },
];

export default function MyTasksPage() {
  const [view, setView] = useState(VIEWS[0]);
  const { data, error, loading, reload } = useAsync(() => userService.myTasks(view.status), [view.status]);
  const tasks = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My tasks</h1>
          <p className="text-sm text-slate-500">Work assigned to you across all of your projects.</p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1" role="tablist">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view.id === v.id}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${view.id === v.id ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              onClick={() => setView(v)}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data && <LoadingState label="Loading your tasks…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && tasks.length === 0 && <EmptyState title="Nothing here" description="No tasks assigned to you in this view." />}
      {tasks.length > 0 && (
        <ul className="card divide-y divide-slate-100">
          {tasks.map((t) => (
            <li key={t.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-slate-900">{t.title}</p>
                {t.projectSummary && (
                  <Link to={`/projects/${t.projectSummary.id}`} className="text-xs text-brand-700 hover:underline">
                    {t.projectSummary.key} · {t.projectSummary.name}
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={t.status} />
                <PriorityBadge priority={t.priority} />
                <span className={`text-xs ${isOverdue(t) ? 'font-medium text-rose-600' : 'text-slate-500'}`}>Due {formatDate(t.dueDate)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
