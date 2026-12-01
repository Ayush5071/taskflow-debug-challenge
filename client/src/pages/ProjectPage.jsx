import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useProject } from '../hooks/useProject';
import { useTasks } from '../hooks/useTasks';
import { useAsync } from '../hooks/useAsync';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import TaskFilters from '../components/TaskFilters';
import TaskTable from '../components/TaskTable';
import TaskFormModal from '../components/TaskFormModal';
import Pagination from '../components/Pagination';
import DashboardPanel from '../components/DashboardPanel';
import ActivityFeed from '../components/ActivityFeed';
import MemberManager from '../components/MemberManager';
import { EmptyState, ErrorState, InlineError, LoadingState } from '../components/ui';
import { projectSwatch } from './ProjectsPage';

/* ------------------------------- Tasks tab ------------------------------- */

function TasksTab({ project, isAdmin }) {
  const { tasks, pagination, filters, updateFilters, resetFilters, error, loading, reload } = useTasks(project.id);
  const [editing, setEditing] = useState(null); // task | 'new' | null
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [notice, setNotice] = useState(null);

  const handleSubmit = async (payload) => {
    if (editing === 'new') {
      await taskService.create(project.id, payload);
    } else {
      await taskService.update(project.id, editing.id, payload, editing.version);
    }
    setEditing(null);
    reload();
  };

  const handleStatusChange = async (task, status) => {
    setBusyTaskId(task.id);
    setNotice(null);
    try {
      await taskService.update(project.id, task.id, { status }, task.version);
    } catch (err) {
      setNotice(err);
    } finally {
      setBusyTaskId(null);
      reload();
    }
  };

  const handleDelete = async () => {
    await taskService.remove(project.id, editing.id);
    setEditing(null);
    reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <TaskFiltersSummary pagination={pagination} />
        <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
          + New task
        </button>
      </div>
      <TaskFilters filters={filters} members={project.members} onChange={updateFilters} onReset={resetFilters} />
      {notice && <InlineError error={notice} />}

      {loading && tasks.length === 0 && <LoadingState label="Loading tasks…" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && tasks.length === 0 && (
        <EmptyState
          title="No tasks match"
          description="Try clearing filters, or create a new task for this project."
          action={
            <button type="button" className="btn-secondary" onClick={resetFilters}>
              Clear filters
            </button>
          }
        />
      )}
      {tasks.length > 0 && (
        <div className={loading ? 'opacity-60 transition' : 'transition'}>
          <TaskTable tasks={tasks} onOpen={setEditing} onStatusChange={handleStatusChange} busyTaskId={busyTaskId} />
        </div>
      )}
      <Pagination pagination={pagination} onPageChange={(page) => updateFilters({ page })} />

      <TaskFormModal
        open={editing !== null}
        task={editing === 'new' ? null : editing}
        members={project.members}
        canDelete={isAdmin}
        onClose={() => setEditing(null)}
        onSubmit={handleSubmit}
        onDelete={handleDelete}
      />
    </div>
  );
}

function TaskFiltersSummary({ pagination }) {
  if (!pagination) return <span />;
  return (
    <p className="text-sm text-slate-500">
      <span className="font-medium text-slate-700">{pagination.total}</span> task{pagination.total === 1 ? '' : 's'}
    </p>
  );
}

/* ----------------------------- Dashboard tab ----------------------------- */

function DashboardTab({ projectId }) {
  const { data, error, loading, reload } = useAsync(() => projectService.dashboard(projectId), [projectId]);
  if (loading && !data) return <LoadingState label="Crunching numbers…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return <DashboardPanel dashboard={data.dashboard} />;
}

/* ------------------------------ Activity tab ----------------------------- */

function ActivityTab({ projectId }) {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(() => projectService.activity(projectId, { page }), [projectId, page]);
  if (loading && !data) return <LoadingState label="Loading activity…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data.data.length) return <EmptyState title="No activity yet" description="Changes to tasks and members will show up here." />;
  return (
    <div className="space-y-4">
      <ActivityFeed items={data.data} />
      <Pagination pagination={data.pagination} onPageChange={setPage} />
    </div>
  );
}

/* ------------------------------ Settings tab ----------------------------- */

function SettingsTab({ project, onSaved }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: project.name, description: project.description });
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setForm({ name: project.name, description: project.description }), [project]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    try {
      const { project: updated } = await projectService.update(project.id, form);
      onSaved(updated);
      setSaved(true);
    } catch (err) {
      setError(err);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${project.name}" and all of its tasks? This cannot be undone.`)) return;
    try {
      await projectService.remove(project.id);
      navigate('/projects');
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form className="card space-y-4 p-5" onSubmit={handleSubmit}>
        <h2 className="font-semibold">Project details</h2>
        <InlineError error={error} />
        {saved && <p className="text-sm text-emerald-700">Saved.</p>}
        <div>
          <label className="label" htmlFor="settings-name">
            Name
          </label>
          <input id="settings-name" className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </div>
        <div>
          <label className="label" htmlFor="settings-description">
            Description
          </label>
          <textarea
            id="settings-description"
            className="input"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>
        <button type="submit" className="btn-primary">
          Save
        </button>
      </form>
      <div className="card border-rose-200 p-5">
        <h2 className="font-semibold text-rose-700">Danger zone</h2>
        <p className="mt-1 text-sm text-slate-600">Deleting a project removes all of its tasks and history.</p>
        <button type="button" className="btn-danger mt-3" onClick={handleDelete}>
          Delete project
        </button>
      </div>
    </div>
  );
}

/* --------------------------------- Page ---------------------------------- */

const TABS = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'activity', label: 'Activity' },
  { id: 'members', label: 'Members' },
  { id: 'settings', label: 'Settings', adminOnly: true },
];

export default function ProjectPage() {
  const { projectId, tab = 'tasks' } = useParams();
  const { user } = useAuth();
  const { project, isAdmin, error, loading, reload, setProject } = useProject(projectId);

  if (loading && !project) return <LoadingState label="Loading project…" />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title={error.status === 404 ? 'Project not found' : 'Could not load project'}
        onRetry={error.status === 404 ? undefined : reload}
      />
    );
  }

  const tabs = TABS.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="space-y-6">
      <div>
        <Link to="/projects" className="text-sm text-slate-500 hover:text-slate-700">
          ← All projects
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-lg text-xs font-bold text-white ${projectSwatch(project.color)}`}>
            {project.key}
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
            <p className="text-sm text-slate-500">{project.description}</p>
          </div>
        </div>
      </div>

      <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0" aria-label="Project sections">
        {tabs.map((t) => (
          <NavLink
            key={t.id}
            to={`/projects/${projectId}/${t.id}`}
            className={() =>
              `whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                tab === t.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      {tab === 'tasks' && <TasksTab project={project} isAdmin={isAdmin} />}
      {tab === 'dashboard' && <DashboardTab projectId={project.id} />}
      {tab === 'activity' && <ActivityTab projectId={project.id} />}
      {tab === 'members' && (
        <MemberManager projectId={project.id} members={project.members} currentUserId={user?.id} isAdmin={isAdmin} onChanged={reload} />
      )}
      {tab === 'settings' && isAdmin && <SettingsTab project={project} onSaved={setProject} />}
    </div>
  );
}
