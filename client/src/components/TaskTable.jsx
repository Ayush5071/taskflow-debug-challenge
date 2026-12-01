import { Avatar, PriorityBadge, StatusBadge } from './ui';
import { STATUS_OPTIONS } from '../services/taskQuery';
import { formatDate, isOverdue } from '../services/format';

/**
 * Responsive task list: table on desktop, cards on mobile.
 * `onStatusChange(task, status)` performs a quick status update.
 */
export default function TaskTable({ tasks, onOpen, onStatusChange, busyTaskId }) {
  return (
    <div className="card overflow-hidden">
      <table className="hidden w-full text-left text-sm md:table">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3 font-medium">Task</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Priority</th>
            <th className="px-4 py-3 font-medium">Assignee</th>
            <th className="px-4 py-3 font-medium">Due</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tasks.map((task) => (
            <tr key={task.id} className="hover:bg-slate-50">
              <td className="max-w-md px-4 py-3">
                <button type="button" className="text-left font-medium text-slate-900 hover:text-brand-700" onClick={() => onOpen(task)}>
                  {task.title}
                </button>
                {task.labels.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {task.labels.map((l) => (
                      <span key={l} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                        {l}
                      </span>
                    ))}
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                <label className="sr-only" htmlFor={`status-${task.id}`}>
                  Status for {task.title}
                </label>
                <select
                  id={`status-${task.id}`}
                  className="rounded-md border-slate-200 bg-transparent py-1 text-xs"
                  value={task.status}
                  disabled={busyTaskId === task.id}
                  onChange={(e) => onStatusChange(task, e.target.value)}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </td>
              <td className="px-4 py-3">
                <PriorityBadge priority={task.priority} />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <Avatar user={task.assignee} />
                  <span className="text-slate-600">{task.assignee?.name || 'Unassigned'}</span>
                </div>
              </td>
              <td className={`px-4 py-3 ${isOverdue(task) ? 'font-medium text-rose-600' : 'text-slate-600'}`}>
                {formatDate(task.dueDate)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="divide-y divide-slate-100 md:hidden">
        {tasks.map((task) => (
          <li key={task.id} className="space-y-2 p-4">
            <button type="button" className="text-left font-medium text-slate-900" onClick={() => onOpen(task)}>
              {task.title}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={task.status} />
              <PriorityBadge priority={task.priority} />
              <span className={`text-xs ${isOverdue(task) ? 'text-rose-600' : 'text-slate-500'}`}>Due {formatDate(task.dueDate)}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Avatar user={task.assignee} />
              {task.assignee?.name || 'Unassigned'}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
