import { Avatar } from './ui';
import { STATUS_OPTIONS, PRIORITY_OPTIONS } from '../services/taskQuery';

export function StatCard({ label, value, hint, tone = 'slate' }) {
  const tones = {
    slate: 'text-slate-900',
    rose: 'text-rose-600',
    emerald: 'text-emerald-600',
    brand: 'text-brand-700',
    amber: 'text-amber-600',
  };
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${tones[tone]}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function BarList({ title, entries }) {
  const max = Math.max(1, ...entries.map((e) => e.value));
  return (
    <div className="card p-4">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <ul className="mt-3 space-y-2">
        {entries.map((e) => (
          <li key={e.label} className="grid grid-cols-[96px_1fr_32px] items-center gap-2 text-sm">
            <span className="text-slate-600">{e.label}</span>
            <span className="h-2 rounded-full bg-slate-100">
              <span className="block h-2 rounded-full bg-brand-500" style={{ width: `${(e.value / max) * 100}%` }} />
            </span>
            <span className="text-right font-medium text-slate-700">{e.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CompletionTrend({ trend }) {
  const max = Math.max(1, ...trend.map((t) => t.count));
  const total = trend.reduce((s, t) => s + t.count, 0);
  return (
    <div className="card p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-slate-800">Completed in the last 7 days</h3>
        <span className="text-sm text-slate-500">{total} total</span>
      </div>
      <div className="mt-4 flex h-36 items-end gap-2" role="img" aria-label={`Completed tasks per day, ${total} in total`}>
        {trend.map((t) => (
          <div key={t.date} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-xs font-medium text-slate-600">{t.count}</span>
            <div className="w-full rounded-t bg-brand-500/80" style={{ height: `${Math.max(4, (t.count / max) * 100)}px` }} />
            <span className="text-[11px] text-slate-500">
              {new Date(`${t.date}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPanel({ dashboard }) {
  const { summary, byStatus, byPriority, completedTrend, workload } = dashboard;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total tasks" value={summary.total} />
        <StatCard label="Completed" value={summary.completed} tone="emerald" hint={`${summary.completionRate}% completion`} />
        <StatCard label="Open" value={summary.open} tone="brand" />
        <StatCard label="Overdue" value={summary.overdue} tone="rose" hint="Past due and not done" />
        <StatCard label="Due this week" value={summary.dueThisWeek} tone="amber" hint="Next 7 days" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <CompletionTrend trend={completedTrend} />
        <div className="card p-4">
          <h3 className="text-sm font-semibold text-slate-800">Open work by assignee</h3>
          {workload.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No open assigned tasks.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {workload.map((w) => (
                <li key={w.user.id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <Avatar user={w.user} />
                    {w.user.name || 'Unknown user'}
                  </span>
                  <span className="font-medium text-slate-700">{w.open}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <BarList title="Tasks by status" entries={STATUS_OPTIONS.map((o) => ({ label: o.label, value: byStatus[o.value] || 0 }))} />
        <BarList title="Tasks by priority" entries={PRIORITY_OPTIONS.map((o) => ({ label: o.label, value: byPriority[o.value] || 0 }))} />
      </div>
    </div>
  );
}
