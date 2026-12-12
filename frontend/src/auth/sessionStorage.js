export const AUTH_SESSION_STORAGE_KEY = 'gather.auth.session';

function isSafeUser(user) {
  return user && typeof user === 'object'
    && typeof user.id === 'string'
    && typeof user.name === 'string'
    && typeof user.email === 'string'
    && ['USER', 'ADMIN'].includes(user.role);
}

export function readAuthSession() {
  try {
    const storedValue = window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!storedValue) return null;

    const parsed = JSON.parse(storedValue);
    if (typeof parsed?.token !== 'string' || parsed.token.length === 0 || !isSafeUser(parsed.user)) {
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
      return null;
    }

    return {
      token: parsed.token,
      user: { id: parsed.user.id, name: parsed.user.name, email: parsed.user.email, role: parsed.user.role },
    };
  } catch {
    return null;
  }
}

export function saveAuthSession(session) {
  const safeSession = {
    token: session.token,
    user: { id: session.user.id, name: session.user.name, email: session.user.email, role: session.user.role },
  };
  window.sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, JSON.stringify(safeSession));
}

export function clearAuthSession() {
  window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
}
