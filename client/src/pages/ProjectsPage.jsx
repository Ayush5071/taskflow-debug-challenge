import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { projectService } from '../services/projectService';
import { useAsync } from '../hooks/useAsync';
import { Avatar, Badge, EmptyState, ErrorState, InlineError, LoadingState, Modal } from '../components/ui';

const COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];
const SWATCH = {
  indigo: 'bg-indigo-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  sky: 'bg-sky-500',
  violet: 'bg-violet-500',
};

export const projectSwatch = (color) => SWATCH[color] || SWATCH.indigo;

function NewProjectModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', key: '', description: '', color: 'indigo' });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { project } = await projectService.create({ ...form, key: form.key.toUpperCase() });
      onCreated(project);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New project"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn-primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create project'}
          </button>
        </>
      }
    >
      <form id="project-form" className="space-y-4" onSubmit={handleSubmit}>
        <InlineError error={error} />
        <div>
          <label className="label" htmlFor="project-name">
            Name
          </label>
          <input id="project-name" className="input" required minLength={2} maxLength={80} value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="project-key">
            Key <span className="font-normal text-slate-400">(2-6 characters, e.g. WEB)</span>
          </label>
          <input id="project-key" className="input uppercase" required maxLength={6} value={form.key} onChange={set('key')} />
        </div>
        <div>
          <label className="label" htmlFor="project-description">
            Description
          </label>
          <textarea id="project-description" className="input" maxLength={1000} value={form.description} onChange={set('description')} />
        </div>
        <fieldset>
          <legend className="label">Colour</legend>
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={form.color === c}
                onClick={() => setForm((f) => ({ ...f, color: c }))}
                className={`h-7 w-7 rounded-full ${SWATCH[c]} ${form.color === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
              />
            ))}
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const { data, error, loading, reload } = useAsync(() => projectService.list(), []);
  const projects = data?.data || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-slate-500">Everything your teams are working on.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
          + New project
        </button>
      </div>

      {loading && !data && <LoadingState label="Loading projects…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && projects.length === 0 && (
        <EmptyState
          title="No projects yet"
          description="Create your first project, then invite teammates and add tasks."
          action={
            <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
              Create a project
            </button>
          }
        />
      )}

      {projects.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const pct = p.taskCounts.total ? Math.round((p.taskCounts.done / p.taskCounts.total) * 100) : 0;
            return (
              <li key={p.id}>
                <Link to={`/projects/${p.id}`} className="card block h-full p-5 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-lg text-xs font-bold text-white ${projectSwatch(p.color)}`}>
                        {p.key}
                      </span>
                      <div>
                        <h2 className="font-semibold text-slate-900">{p.name}</h2>
                        <p className="text-xs text-slate-500">{p.members.length} members</p>
                      </div>
                    </div>
                    <Badge className={p.myRole === 'admin' ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-slate-50 text-slate-600 ring-slate-200'}>
                      {p.myRole}
                    </Badge>
                  </div>
                  <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-slate-600">{p.description || 'No description'}</p>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>
                        {p.taskCounts.done}/{p.taskCounts.total} tasks done
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="mt-4 flex -space-x-2">
                    {p.members.slice(0, 6).map((m) => (
                      <span key={m.user.id} className="rounded-full ring-2 ring-white">
                        <Avatar user={m.user} />
                      </span>
                    ))}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <NewProjectModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(project) => {
          setCreating(false);
          navigate(`/projects/${project.id}`);
        }}
      />
    </div>
  );
}
