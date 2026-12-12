import { createContext, useContext, useMemo, useState } from 'react';
import { apiRequest } from '../api/apiClient';
import { clearAuthSession, readAuthSession, saveAuthSession } from './sessionStorage';

const AuthContext = createContext(null);

function getSafeLoginSession(result) {
  const user = result?.user;
  if (typeof result?.token !== 'string' || !result.token
    || !user || typeof user.id !== 'string' || typeof user.name !== 'string'
    || typeof user.email !== 'string' || !['USER', 'ADMIN'].includes(user.role)) {
    throw new Error('The server returned an invalid login response.');
  }

  return {
    token: result.token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readAuthSession());

  async function register({ name, email, password }) {
    return apiRequest('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ name, email, password }),
    });
  }

  async function login({ email, password }) {
    const result = await apiRequest('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    });
    const nextSession = getSafeLoginSession(result);
    saveAuthSession(nextSession);
    setSession(nextSession);
    return nextSession.user;
  }

  function logout() {
    clearAuthSession();
    setSession(null);
  }

  const value = useMemo(() => ({
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session?.token && session?.user),
    register,
    login,
    logout,
  }), [session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider.');
  return context;
}
