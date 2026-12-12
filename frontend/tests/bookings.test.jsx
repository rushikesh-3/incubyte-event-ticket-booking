import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { saveAuthSession } from '../src/auth/sessionStorage';

const event = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Design Weekender',
  description: 'A gathering for people who love making useful things.',
  venue: 'The Foundry, Mumbai',
  eventDate: '2030-09-12T12:00:00.000Z',
  ticketPrice: 1250,
  totalSeats: 300,
  availableSeats: 4,
};
const userSession = {
  token: 'test-token',
  user: { id: 'user-1', name: 'Test User', email: 'test@example.com', role: 'USER' },
};
const booking = {
  _id: 'booking-123',
  event: { ...event },
  quantity: 2,
  totalAmount: 2500,
  status: 'CONFIRMED',
  createdAt: '2030-08-01T10:00:00.000Z',
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
  };
}

function renderAt(path, authenticated = true) {
  window.sessionStorage.clear();
  if (authenticated) saveAuthSession(userSession);
  window.history.pushState({}, '', path);
  return render(<App />);
}

function eventThen(...remainingResponses) {
  fetch.mockImplementation((url) => Promise.resolve(url === '/api/events/event-123'
    ? jsonResponse({ event })
    : remainingResponses.shift()));
}

describe('frontend booking flow', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  it('selects a valid ticket quantity and calculates the total in INR', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse({ event }));
    renderAt('/events/event-123');

    const quantity = await screen.findByRole('spinbutton', { name: /ticket quantity/i });
    expect(quantity).toHaveAttribute('max', '4');
    await user.clear(quantity);
    await user.type(quantity, '3');
    expect(screen.getByText(/₹\s?3,750\.00/)).toBeInTheDocument();
  });

  it('books only the event ID and quantity, then confirms and navigates to My Bookings', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/events/event-123'
      ? jsonResponse({ event })
      : url === '/api/bookings'
        ? jsonResponse({ booking }, 201)
        : jsonResponse({ bookings: [booking] })));
    renderAt('/events/event-123');

    await user.click(await screen.findByRole('button', { name: /book tickets/i }));
    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    const [url, options] = fetch.mock.calls.find(([requestUrl]) => requestUrl === '/api/bookings');
    expect(url).toBe('/api/bookings');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ eventId: event._id, quantity: 1 });
    expect(JSON.parse(options.body)).not.toHaveProperty('userId');
    expect(JSON.parse(options.body)).not.toHaveProperty('totalAmount');
    expect(JSON.parse(options.body)).not.toHaveProperty('status');
  });

  it('redirects an unauthenticated booking attempt to login and returns after login', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/events/event-123'
      ? jsonResponse({ event })
      : url === '/api/auth/login'
        ? jsonResponse({ token: 'test-token', user: userSession.user })
        : jsonResponse({ booking }, 201)));
    renderAt('/events/event-123', false);

    await user.click(await screen.findByRole('button', { name: /log in to book/i }));
    expect(await screen.findByRole('heading', { name: /log in to gather/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/email address/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), 'correct-password');
    await user.click(screen.getByRole('button', { name: /^log in$/i }));

    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /book tickets/i })).toBeInTheDocument();
  });

  it('shows insufficient-seat and backend booking errors', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/events/event-123'
      ? jsonResponse({ event })
      : jsonResponse({ error: { message: 'There are not enough available seats.' } }, 409)));
    renderAt('/events/event-123');

    await user.click(await screen.findByRole('button', { name: /book tickets/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not enough available seats/i);
  });

  it('shows loading and prevents duplicate booking submissions', async () => {
    const user = userEvent.setup();
    let resolveBooking;
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/events/event-123'
      ? jsonResponse({ event })
      : new Promise((resolve) => { resolveBooking = resolve; })));
    renderAt('/events/event-123');

    const button = await screen.findByRole('button', { name: /book tickets/i });
    await user.click(button);
    expect(screen.getByRole('button', { name: /booking…/i })).toBeDisabled();
    expect(fetch.mock.calls.filter(([url]) => url === '/api/bookings')).toHaveLength(1);
    await act(async () => resolveBooking(jsonResponse({ booking }, 201)));
    expect(await screen.findByRole('heading', { name: /my bookings/i })).toBeInTheDocument();
  });

  it('loads and displays the current user bookings with event and booking details', async () => {
    fetch.mockResolvedValue(jsonResponse({ bookings: [booking] }));
    renderAt('/bookings');

    expect(await screen.findByRole('heading', { name: event.title })).toBeInTheDocument();
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument();
    expect(screen.getByText(/₹\s?2,500\.00/)).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByText(/The Foundry, Mumbai/)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('/api/bookings/my', expect.any(Object));
  });

  it('shows loading, empty, and error states for My Bookings', async () => {
    let resolveList;
    fetch.mockReturnValue(new Promise((resolve) => { resolveList = resolve; }));
    renderAt('/bookings');
    expect(screen.getByRole('status')).toHaveTextContent(/loading bookings/i);
    await act(async () => resolveList(jsonResponse({ bookings: [] })));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();

    fetch.mockResolvedValue(jsonResponse({ error: { message: 'Bookings are unavailable.' } }, 500));
    const reload = screen.getByRole('button', { name: /try again/i });
    await userEvent.setup().click(reload);
    expect(await screen.findByRole('alert')).toHaveTextContent(/bookings are unavailable/i);
  });

  it('cancels a confirmed booking, updates its status, and prevents repeated requests', async () => {
    const user = userEvent.setup();
    let cancellationStarted = false;
    fetch.mockImplementation((url) => {
      if (url === '/api/bookings/my') return Promise.resolve(jsonResponse({ bookings: [booking] }));
      if (url === `/api/bookings/${booking._id}/cancel`) {
        cancellationStarted = true;
        return new Promise((resolve) => {
          setTimeout(() => resolve(jsonResponse({ booking: { ...booking, status: 'CANCELLED' } })), 40);
        });
      }
      return Promise.resolve(jsonResponse({ bookings: [{ ...booking, status: 'CANCELLED' }] }));
    });
    renderAt('/bookings');

    await user.click(await screen.findByRole('button', { name: /cancel booking/i }));
    expect(cancellationStarted).toBe(true);
    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
    expect(fetch.mock.calls.filter(([url]) => url === `/api/bookings/${booking._id}/cancel`)).toHaveLength(1);
  });

  it('shows cancellation errors and allows retry after a failed request', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((url) => Promise.resolve(url === '/api/bookings/my'
      ? jsonResponse({ bookings: [booking] })
      : jsonResponse({ error: { message: 'This booking cannot be cancelled.' } }, 409)));
    renderAt('/bookings');

    await user.click(await screen.findByRole('button', { name: /cancel booking/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot be cancelled/i);
    expect(screen.getByRole('button', { name: /cancel booking/i })).toBeEnabled();
  });
});
