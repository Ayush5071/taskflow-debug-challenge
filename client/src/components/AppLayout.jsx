import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Avatar } from './ui';

const navClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export function Logo() {
  return (
    <Link to="/projects" className="flex items-center gap-2 font-semibold text-slate-900">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">✓</span>
      <span className="text-lg tracking-tight">TaskFlow</span>
    </Link>
  );
}

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Logo />
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              <NavLink to="/projects" className={navClass}>
                Projects
              </NavLink>
              <NavLink to="/my-tasks" className={navClass}>
                My tasks
              </NavLink>
            </nav>
          </div>
          <div className="hidden items-center gap-3 md:flex">
            <NavLink to="/profile" className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100">
              <Avatar user={user} />
              <span className="text-sm font-medium text-slate-700">{user?.name}</span>
            </NavLink>
            <button type="button" className="btn-secondary" onClick={handleLogout}>
              Sign out
            </button>
          </div>
          <button type="button" className="btn-ghost md:hidden" onClick={() => setMenuOpen((o) => !o)} aria-label="Toggle menu">
            ☰
          </button>
        </div>
        {menuOpen && (
          <nav className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3 md:hidden" onClick={() => setMenuOpen(false)}>
            <NavLink to="/projects" className={navClass}>
              Projects
            </NavLink>
            <NavLink to="/my-tasks" className={navClass}>
              My tasks
            </NavLink>
            <NavLink to="/profile" className={navClass}>
              Profile
            </NavLink>
            <button type="button" className="btn-secondary mt-2" onClick={handleLogout}>
              Sign out
            </button>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
