import { useState } from 'react';
import { Avatar, Badge, InlineError } from './ui';
import { projectService } from '../services/projectService';

export default function MemberManager({ projectId, members, currentUserId, isAdmin, onChanged }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('member');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await onChanged();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    run(async () => {
      await projectService.addMember(projectId, email.trim(), role);
      setEmail('');
      setRole('member');
    });
  };

  return (
    <div className="space-y-4">
      <InlineError error={error} />
      {isAdmin && (
        <form onSubmit={handleAdd} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label" htmlFor="member-email">
              Add member by email
            </label>
            <input
              id="member-email"
              className="input"
              type="email"
              required
              placeholder="teammate@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="member-role">
              Role
            </label>
            <select id="member-role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn-primary" disabled={busy}>
            Add
          </button>
        </form>
      )}

      <ul className="card divide-y divide-slate-100">
        {members.map((m) => (
          <li key={m.user.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Avatar user={m.user} size="h-9 w-9 text-sm" />
              <div>
                <p className="font-medium text-slate-900">
                  {m.user.name} {m.user.id === currentUserId && <span className="text-xs text-slate-400">(you)</span>}
                </p>
                <p className="text-sm text-slate-500">{m.user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin ? (
                <>
                  <label className="sr-only" htmlFor={`role-${m.user.id}`}>
                    Role for {m.user.name}
                  </label>
                  <select
                    id={`role-${m.user.id}`}
                    className="input py-1"
                    value={m.role}
                    disabled={busy}
                    onChange={(e) => run(() => projectService.updateMemberRole(projectId, m.user.id, e.target.value))}
                  >
                    <option value="member">Member</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    className="btn-ghost text-rose-600"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`Remove ${m.user.name} from this project?`)) {
                        run(() => projectService.removeMember(projectId, m.user.id));
                      }
                    }}
                  >
                    Remove
                  </button>
                </>
              ) : (
                <Badge className={m.role === 'admin' ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-slate-50 text-slate-600 ring-slate-200'}>
                  {m.role}
                </Badge>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
