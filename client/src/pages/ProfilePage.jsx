import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { userService } from '../services/authService';
import { Avatar, InlineError } from '../components/ui';

const COLORS = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet', 'teal', 'orange'];

export default function ProfilePage() {
  const { user, setUser, acceptSession } = useAuth();
  const [form, setForm] = useState({ name: user.name, title: user.title || '', bio: user.bio || '', avatarColor: user.avatarColor });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [profileState, setProfileState] = useState({ error: null, saved: false });
  const [pwState, setPwState] = useState({ error: null, saved: false });

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileState({ error: null, saved: false });
    try {
      const { user: updated } = await userService.updateProfile(form);
      setUser(updated);
      setProfileState({ error: null, saved: true });
    } catch (err) {
      setProfileState({ error: err, saved: false });
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPwState({ error: null, saved: false });
    try {
      const session = await userService.changePassword(pw.currentPassword, pw.newPassword);
      acceptSession(session); // other devices are signed out; keep this one
      setPw({ currentPassword: '', newPassword: '' });
      setPwState({ error: null, saved: true });
    } catch (err) {
      setPwState({ error: err, saved: false });
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Avatar user={{ ...user, ...form }} size="h-14 w-14 text-lg" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
      </div>

      <form className="card space-y-4 p-5" onSubmit={saveProfile}>
        <h2 className="font-semibold">Profile</h2>
        <InlineError error={profileState.error} />
        {profileState.saved && <p className="text-sm text-emerald-700">Profile updated.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="profile-name">
              Name
            </label>
            <input id="profile-name" className="input" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className="label" htmlFor="profile-title">
              Job title
            </label>
            <input id="profile-title" className="input" value={form.title} onChange={set('title')} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="profile-bio">
            Bio
          </label>
          <textarea id="profile-bio" className="input" maxLength={500} value={form.bio} onChange={set('bio')} />
        </div>
        <fieldset>
          <legend className="label">Avatar colour</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={form.avatarColor === c}
                onClick={() => setForm((f) => ({ ...f, avatarColor: c }))}
                className={`rounded-full ${form.avatarColor === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
              >
                <Avatar user={{ name: c, avatarColor: c }} />
              </button>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn-primary">
          Save profile
        </button>
      </form>

      <form className="card space-y-4 p-5" onSubmit={savePassword}>
        <h2 className="font-semibold">Change password</h2>
        <p className="text-sm text-slate-500">Changing your password signs you out on every other device.</p>
        <InlineError error={pwState.error} />
        {pwState.saved && <p className="text-sm text-emerald-700">Password changed.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pw-current">
              Current password
            </label>
            <input
              id="pw-current"
              type="password"
              className="input"
              autoComplete="current-password"
              value={pw.currentPassword}
              onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))}
            />
          </div>
          <div>
            <label className="label" htmlFor="pw-new">
              New password
            </label>
            <input
              id="pw-new"
              type="password"
              className="input"
              autoComplete="new-password"
              minLength={8}
              value={pw.newPassword}
              onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))}
            />
          </div>
        </div>
        <button type="submit" className="btn-primary">
          Update password
        </button>
      </form>
    </div>
  );
}
