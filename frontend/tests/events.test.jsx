import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

const event = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Design Weekender',
  description: 'A gathering for people who love making useful things.',
  venue: 'The Foundry, Mumbai',
  eventDate: '2030-09-12T12:00:00.000Z',
  ticketPrice: 1250,
  totalSeats: 300,
  availableSeats: 42,
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
  };
}

function renderAt(path = '/events') {
  window.history.pushState({}, '', path);
  return render(<App />);
}

describe('event listing and details', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('loads events and displays their information in INR with a details link', async () => {
    fetch.mockResolvedValue(jsonResponse({ events: [event] }));
    renderAt();

    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(screen.getByText(event.description)).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByText(/12 September 2030/)).toBeInTheDocument();
    expect(screen.getByText(/₹\s?1,250\.00/)).toBeInTheDocument();
    expect(screen.getByText(/42 seats available/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view details/i })).toHaveAttribute('href', `/events/${event._id}`);
    expect(fetch.mock.calls[0][0]).toBe('/api/events');
  });

  it('shows the loading state while the listing request is pending', async () => {
    let resolveRequest;
    fetch.mockReturnValue(new Promise((resolve) => { resolveRequest = resolve; }));
    renderAt();

    expect(screen.getByRole('status')).toHaveTextContent(/loading events/i);
    await act(async () => resolveRequest(jsonResponse({ events: [] })));
    expect(await screen.findByText(/there are no events to show right now/i)).toBeInTheDocument();
  });

  it('shows an empty state when the backend returns no events', async () => {
    fetch.mockResolvedValue(jsonResponse({ events: [] }));
    renderAt();

    expect(await screen.findByText(/there are no events to show right now/i)).toBeInTheDocument();
  });

  it('shows the backend error for a failed event listing request', async () => {
    fetch.mockResolvedValue(jsonResponse({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'Events are temporarily unavailable.' } }, 500));
    renderAt();

    expect(await screen.findByRole('alert')).toHaveTextContent('Events are temporarily unavailable.');
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('loads complete event details from the event ID in the route', async () => {
    fetch.mockResolvedValue(jsonResponse({ event }));
    renderAt(`/events/${event._id}`);

    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(screen.getByText(event.description)).toBeInTheDocument();
    expect(screen.getByText(event.venue)).toBeInTheDocument();
    expect(screen.getByText(/12 September 2030/)).toBeInTheDocument();
    expect(screen.getByText(/₹\s?1,250\.00/)).toBeInTheDocument();
    expect(screen.getByText('42 seats available')).toBeInTheDocument();
    expect(screen.getByText('300 seats')).toBeInTheDocument();
    expect(fetch.mock.calls[0][0]).toBe(`/api/events/${event._id}`);
  });

  it('shows a loading state while the event details request is pending', () => {
    fetch.mockReturnValue(new Promise(() => {}));
    renderAt(`/events/${event._id}`);

    expect(screen.getByRole('status')).toHaveTextContent(/loading event details/i);
  });

  it.each([
    ['invalid ID', 'not-an-object-id', 400, 'Event ID is invalid.'],
    ['missing event', '507f1f77bcf86cd799439099', 404, 'Event not found.'],
  ])('handles an %s response', async (_case, id, status, message) => {
    fetch.mockResolvedValue(jsonResponse({ error: { code: 'EVENT_ERROR', message } }, status));
    renderAt(`/events/${id}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('link', { name: /back to events/i })).toHaveAttribute('href', '/events');
  });

  it('navigates from an event card to its loaded detail page', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/events'
      ? jsonResponse({ events: [event] })
      : jsonResponse({ event })));
    renderAt();

    await user.click(await screen.findByRole('link', { name: /view details/i }));
    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(fetch).toHaveBeenLastCalledWith(`/api/events/${event._id}`, expect.any(Object));
  });
});
