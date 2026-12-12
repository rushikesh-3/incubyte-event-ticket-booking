import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { apiRequest } from '../src/api/apiClient';
import { AUTH_SESSION_STORAGE_KEY, saveAuthSession } from '../src/auth/sessionStorage';

const user = { id: 'user-7', name: 'Morgan Lee', email: 'morgan@example.com', role: 'USER' };
const admin = { id: 'admin-4', name: 'Avery Admin', email: 'avery@example.com', role: 'ADMIN' };

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
  };
}

function renderAt(path) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

async function fillRegisterForm(userEventInstance, { name = 'Morgan Lee', email = 'morgan@example.com', password = 'password123' } = {}) {
  if (name !== null) await userEventInstance.type(screen.getByLabelText(/your name/i), name);
  await userEventInstance.type(screen.getByLabelText(/email address/i), email);
  await userEventInstance.type(screen.getByLabelText(/^password$/i), password);
}

async function fillLoginForm(userEventInstance, { email = 'morgan@example.com', password = 'password123' } = {}) {
  await userEventInstance.type(screen.getByLabelText(/email address/i), email);
  await userEventInstance.type(screen.getByLabelText(/^password$/i), password);
}

describe('frontend authentication', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('registers with the backend and redirects to login without sending a role', async () => {
    const userEventInstance = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({
      message: 'User registered successfully',
      user,
    }, 201));
    renderAt('/register');
    await fillRegisterForm(userEventInstance);

    await userEventInstance.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/account is ready/i);
    expect(fetch).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({ method: 'POST' }));
    const requestOptions = fetch.mock.calls[0][1];
    expect(JSON.parse(requestOptions.body)).toEqual({ name: 'Morgan Lee', email: 'morgan@example.com', password: 'password123' });
    expect(requestOptions.headers.get('Authorization')).toBeNull();
    expect(window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('shows client registration validation errors without sending the request', async () => {
    const userEventInstance = userEvent.setup();
    renderAt('/register');
    await fillRegisterForm(userEventInstance, { password: 'short' });
    await userEventInstance.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/password must contain at least 8 characters/i);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('shows registration errors returned by the backend', async () => {
    const userEventInstance = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ error: { code: 'EMAIL_ALREADY_EXISTS', message: 'A user with this email already exists.' } }, 409));
    renderAt('/register');
    await fillRegisterForm(userEventInstance);
    await userEventInstance.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i);
  });

  it('logs in, persists only the safe user session and redirects to events', async () => {
    const userEventInstance = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ token: 'jwt-access-token', user }));
    renderAt('/login');
    await fillLoginForm(userEventInstance);
    await userEventInstance.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('heading', { name: /good plans start here/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
    expect(JSON.parse(window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY))).toEqual({ token: 'jwt-access-token', user });
    expect(window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).not.toContain('password');
    expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }));
    expect(fetch.mock.calls[0][1].headers.get('Authorization')).toBeNull();
  });

  it('displays the backend message for invalid login', async () => {
    const userEventInstance = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } }, 401));
    renderAt('/login');
    await fillLoginForm(userEventInstance);
    await userEventInstance.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('redirects unauthenticated users to login and returns them to their intended page after login', async () => {
    const userEventInstance = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ token: 'jwt-access-token', user }));
    renderAt('/bookings');

    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    await fillLoginForm(userEventInstance);
    await userEventInstance.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('allows an authenticated USER into normal user pages', () => {
    saveAuthSession({ token: 'user-token', user });
    renderAt('/bookings');
    expect(screen.getByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('redirects a USER away from the Admin Dashboard', async () => {
    saveAuthSession({ token: 'user-token', user });
    renderAt('/admin');

    expect(await screen.findByRole('heading', { name: /good plans start here/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /admin dashboard/i })).not.toBeInTheDocument();
  });

  it('allows an ADMIN into the Admin Dashboard', () => {
    saveAuthSession({ token: 'admin-token', user: admin });
    renderAt('/admin');

    expect(screen.getByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('clears session storage and redirects to login on logout', async () => {
    const userEventInstance = userEvent.setup();
    saveAuthSession({ token: 'admin-token', user: admin });
    renderAt('/admin');
    await userEventInstance.click(screen.getByRole('button', { name: /log out/i }));

    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    expect(window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('attaches the stored bearer token to authenticated API requests', async () => {
    saveAuthSession({ token: 'stored-token', user });
    fetch.mockResolvedValue(jsonResponse({ ok: true }));

    await apiRequest('/private/resource');

    expect(fetch.mock.calls[0][0]).toBe('/api/private/resource');
    expect(fetch.mock.calls[0][1].headers.get('Authorization')).toBe('Bearer stored-token');
  });
});
