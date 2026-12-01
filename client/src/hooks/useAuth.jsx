import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { getToken, setToken, setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (getToken() ? 'loading' : 'anonymous'));
  const [sessionMessage, setSessionMessage] = useState('');

  const clearSession = useCallback((message = '') => {
    setToken(null);
    setUser(null);
    setStatus('anonymous');
    setSessionMessage(message);
  }, []);

  // Restore the session on page load
  useEffect(() => {
    if (!getToken()) return undefined;
    let cancelled = false;
    authService
      .me()
      .then(({ user: me }) => {
        if (!cancelled) {
          setUser(me);
          setStatus('authenticated');
        }
      })
      .catch(() => {
        if (!cancelled) clearSession('Your session has ended. Please sign in again.');
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Any 401 from an authenticated request ends the local session
  useEffect(() => {
    setUnauthorizedHandler(() => clearSession('Your session has ended. Please sign in again.'));
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const acceptSession = useCallback(({ token, user: nextUser }) => {
    setToken(token);
    setUser(nextUser);
    setStatus('authenticated');
    setSessionMessage('');
  }, []);

  const login = useCallback(async (email, password) => acceptSession(await authService.login(email, password)), [acceptSession]);

  const register = useCallback(
    async (name, email, password) => acceptSession(await authService.register(name, email, password)),
    [acceptSession]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      /* token may already be invalid - clear locally anyway */
    }
    clearSession('');
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, status, sessionMessage, login, register, logout, setUser, acceptSession }),
    [user, status, sessionMessage, login, register, logout, acceptSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
