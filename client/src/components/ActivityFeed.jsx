import { Avatar } from './ui';
import { relativeTime } from '../services/format';

const VERBS = {
  'project.created': 'created the project',
  'project.updated': 'updated project settings',
  'member.added': 'added a member',
  'member.removed': 'removed a member',
  'member.role_changed': 'changed a member role',
  'task.created': 'created',
  'task.updated': 'updated',
  'task.deleted': 'deleted',
};

function formatValue(v) {
  if (v === null || v === undefined || v === '') return '∅';
  if (Array.isArray(v)) return v.join(', ') || '∅';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  return String(v);
}

export function describeActivity(item) {
  const verb = VERBS[item.action] || item.action;
  const subject = item.taskTitle ? ` “${item.taskTitle}”` : item.meta?.name ? ` ${item.meta.name}` : '';
  return `${item.actor?.name || 'Someone'} ${verb}${subject}`;
}

export default function ActivityFeed({ items }) {
  return (
    <ol className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="card flex gap-3 p-3">
          <Avatar user={item.actor} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-800">{describeActivity(item)}</p>
            {item.changes?.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
                {item.changes.map((c) => (
                  <li key={c.field}>
                    <span className="font-medium text-slate-600">{c.field}</span>: {formatValue(c.from)} → {formatValue(c.to)}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-1 text-xs text-slate-400" title={new Date(item.createdAt).toLocaleString()}>
              {relativeTime(item.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
