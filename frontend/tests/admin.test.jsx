import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { saveAuthSession } from '../src/auth/sessionStorage';

const admin = { id: 'admin-1', name: 'Admin User', email: 'admin@example.com', role: 'ADMIN' };
const event = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Design Weekender',
  description: 'A gathering for makers.',
  venue: 'The Foundry, Mumbai',
  eventDate: '2030-09-12T12:00:00.000Z',
  ticketPrice: 1250,
  totalSeats: 300,
  availableSeats: 42,
};

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' }, json: async () => body };
}

function renderAdmin(role = 'ADMIN') {
  window.sessionStorage.clear();
  if (role) saveAuthSession({ token: 'admin-token', user: { ...admin, role } });
  window.history.pushState({}, '', '/admin');
  return render(<App />);
}

async function fillEventForm(user, { title = 'New Gathering', date = '2030-10-15T18:30', price = '750', seats = '80' } = {}) {
  await user.type(screen.getByLabelText(/title/i), title);
  await user.type(screen.getByLabelText(/description/i), 'An evening of talks and ideas.');
  await user.type(screen.getByLabelText(/venue/i), 'Studio Hall');
  await user.type(screen.getByLabelText(/event date/i), date);
  await user.type(screen.getByLabelText(/ticket price/i), price);
  await user.type(screen.getByLabelText(/total seats/i), seats);
}

describe('admin event management', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('lists events and shows their date, venue, price and seat counts', async () => {
    fetch.mockResolvedValue(jsonResponse({ events: [event] }));
    renderAdmin();

    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(screen.getByText(/12 September 2030/)).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByText(/₹\s?1,250\.00/)).toBeInTheDocument();
    expect(screen.getByText(/300 total seats/)).toBeInTheDocument();
    expect(screen.getByText(/42 available/)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('/api/events', expect.any(Object));
  });

  it('shows loading, empty and API error states', async () => {
    let resolveEvents;
    fetch.mockReturnValue(new Promise((resolve) => { resolveEvents = resolve; }));
    const view = renderAdmin();
    expect(screen.getByRole('status')).toHaveTextContent(/loading events/i);
    await act(async () => resolveEvents(jsonResponse({ events: [] })));
    expect(await screen.findByText(/no events have been created yet/i)).toBeInTheDocument();

    fetch.mockReset().mockResolvedValue(jsonResponse({ error: { message: 'Events could not be loaded.' } }, 500));
    view.unmount();
    renderAdmin();
    expect(await screen.findByRole('alert')).toHaveTextContent(/events could not be loaded/i);
  });

  it('validates the create form and does not submit invalid values', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ events: [] }));
    renderAdmin();

    await user.click(await screen.findByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/title is required/i);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('creates an event without sending availableSeats and refreshes the listing', async () => {
    const user = userEvent.setup();
    const createdEvent = { ...event, _id: 'event-new', title: 'New Gathering', venue: 'Studio Hall', ticketPrice: 750, totalSeats: 80, availableSeats: 80 };
    fetch.mockImplementation((url, options) => {
      if (url === '/api/events' && options?.method === 'POST') return Promise.resolve(jsonResponse({ event: createdEvent }, 201));
      if (url === '/api/events') return Promise.resolve(jsonResponse({ events: fetch.mock.calls.some(([, request]) => request?.method === 'POST') ? [createdEvent] : [] }));
      return Promise.resolve(jsonResponse({}));
    });
    renderAdmin();

    await screen.findByRole('heading', { name: /create event/i });
    await fillEventForm(user);
    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('heading', { name: createdEvent.title })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/event created/i);
    const [, request] = fetch.mock.calls.find(([, options]) => options?.method === 'POST');
    expect(JSON.parse(request.body)).toEqual({
      title: 'New Gathering',
      description: 'An evening of talks and ideas.',
      venue: 'Studio Hall',
      eventDate: new Date('2030-10-15T18:30').toISOString(),
      ticketPrice: 750,
      totalSeats: 80,
    });
    expect(JSON.parse(request.body)).not.toHaveProperty('availableSeats');
  });

  it('shows backend validation errors from the create endpoint', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url, options) => Promise.resolve(url === '/api/events' && options?.method === 'POST'
      ? jsonResponse({ error: { message: 'eventDate must be in the future.' } }, 400)
      : jsonResponse({ events: [] })));
    renderAdmin();

    await screen.findByRole('heading', { name: /create event/i });
    await fillEventForm(user);
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/eventDate must be in the future/i);
  });

  it('populates the event form and saves edits with PATCH', async () => {
    const user = userEvent.setup();
    const updatedEvent = { ...event, title: 'Design Weekender Updated' };
    fetch.mockImplementation((url, options) => {
      if (url === '/api/events' && options?.method === 'PATCH') return Promise.resolve(jsonResponse({ event: updatedEvent }));
      if (url === '/api/events') return Promise.resolve(jsonResponse({ events: fetch.mock.calls.some(([, request]) => request?.method === 'PATCH') ? [updatedEvent] : [event] }));
      return Promise.resolve(jsonResponse({}));
    });
    renderAdmin();

    await user.click(await screen.findByRole('button', { name: `Edit ${event.title}` }));
    expect(screen.getByLabelText(/title/i)).toHaveValue(event.title);
    await user.clear(screen.getByLabelText(/title/i));
    await user.type(screen.getByLabelText(/title/i), updatedEvent.title);
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('heading', { name: updatedEvent.title })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/event updated/i);
    const [url, options] = fetch.mock.calls.find(([, request]) => request?.method === 'PATCH');
    expect(url).toBe(`/api/events/${event._id}`);
    expect(JSON.parse(options.body)).toMatchObject({ title: updatedEvent.title });
    expect(JSON.parse(options.body)).not.toHaveProperty('availableSeats');
  });

  it('confirms event deletion and reloads the list', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('confirm', vi.fn(() => true));
    fetch.mockImplementation((url, options) => {
      if (url === `/api/events/${event._id}` && options?.method === 'DELETE') return Promise.resolve({ ok: true, status: 204, headers: { get: () => '' } });
      if (url === '/api/events') return Promise.resolve(jsonResponse({ events: fetch.mock.calls.some(([, request]) => request?.method === 'DELETE') ? [] : [event] }));
      return Promise.resolve(jsonResponse({}));
    });
    renderAdmin();

    await user.click(await screen.findByRole('button', { name: `Delete ${event.title}` }));
    expect(confirm).toHaveBeenCalled();
    expect(await screen.findByText(/no events have been created yet/i)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(`/api/events/${event._id}`, expect.objectContaining({ method: 'DELETE' }));
  });

  it('does not delete when the confirmation is cancelled', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('confirm', vi.fn(() => false));
    fetch.mockResolvedValue(jsonResponse({ events: [event] }));
    renderAdmin();

    await user.click(await screen.findByRole('button', { name: `Delete ${event.title}` }));
    expect(confirm).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: event.title })).toBeInTheDocument();
  });

  it('redirects a USER away from the admin dashboard without showing admin actions', async () => {
    fetch.mockResolvedValue(jsonResponse({ events: [] }));
    renderAdmin('USER');

    expect(await screen.findByRole('heading', { name: /good plans start here/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create event/i })).not.toBeInTheDocument();
    expect(fetch.mock.calls.every(([url, options]) => url === '/api/events' && !options?.method)).toBe(true);
  });

  it('redirects unauthenticated access to login', async () => {
    fetch.mockResolvedValue(jsonResponse({ events: [] }));
    renderAdmin(null);
    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('clears an expired ADMIN session and redirects to login after an unauthorized response', async () => {
    fetch.mockResolvedValue(jsonResponse({ error: { message: 'Authentication token has expired.' } }, 401));
    renderAdmin();

    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    expect(window.sessionStorage.getItem('gather.auth.session')).toBeNull();
  });
});
