import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { saveAuthSession } from '../src/auth/sessionStorage';

const testUser = { id: 'user-1', name: 'Test User', email: 'test@example.com', role: 'USER' };

function renderAt(path, role) {
  window.sessionStorage.clear();
  if (role) saveAuthSession({ token: 'test-token', user: { ...testUser, role } });
  window.history.pushState({}, '', path);
  if (path.startsWith('/events/')) {
    fetch.mockResolvedValue(jsonResponse({ event: { _id: 'event-123', title: 'Test Event', description: 'A test.', venue: 'Main Hall', eventDate: '2030-09-12T12:00:00.000Z', ticketPrice: 100, totalSeats: 20, availableSeats: 18 } }));
  }
  return render(<App />);
}

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' }, json: async () => body };
}

describe('application routes', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ events: [] })));
  });
  afterEach(() => vi.unstubAllGlobals());
  it('renders the application shell and the events empty state', async () => {
    renderAt('/events');

    expect(screen.getByRole('link', { name: /gather/i })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /main navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /good plans start here/i })).toBeInTheDocument();
    expect(await screen.findByText(/there are no events to show right now/i)).toBeInTheDocument();
  });

  it('navigates between pages using the application links', async () => {
    const user = userEvent.setup();
    renderAt('/events');

    await user.click(screen.getByRole('link', { name: 'Log in' }));
    expect(screen.getByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /create an account/i }));
    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();
  });

  it.each([
    ['/login', /log in to gather/i],
    ['/register', /create your account/i],
    ['/events', /good plans start here/i],
    ['/events/event-123', /test event/i],
    ['/bookings', /my bookings/i, 'USER'],
    ['/admin', /admin dashboard/i, 'ADMIN'],
  ])('renders the correct page at %s', async (path, heading, role) => {
    renderAt(path, role);
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('shows a not-found page for unknown routes', () => {
    renderAt('/this-route-does-not-exist');

    expect(screen.getByText(/404 · page not found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse events/i })).toBeInTheDocument();
  });
});
