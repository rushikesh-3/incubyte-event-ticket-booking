import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';
import { formatEventDate, formatTicketPrice } from '../utils/eventFormatting';

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [quantity, setQuantity] = useState('1');
  const [bookingError, setBookingError] = useState('');
  const [isBooking, setIsBooking] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setEvent(null);
    setError('');
    setBookingError('');
    setQuantity('1');
    setIsLoading(true);

    apiRequest(`/events/${encodeURIComponent(eventId)}`, { signal: controller.signal })
      .then((result) => {
        if (!result?.event || typeof result.event !== 'object') throw new Error('The event response was not in the expected format.');
        setEvent(result.event);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'This event is unavailable.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [eventId]);

  async function handleBooking(eventSubmit) {
    eventSubmit.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: location } });
      return;
    }

    const ticketCount = Number(quantity);
    if (!Number.isInteger(ticketCount) || ticketCount < 1 || ticketCount > event.availableSeats) {
      setBookingError('Choose a whole number of tickets within the available seat count.');
      return;
    }

    setBookingError('');
    setIsBooking(true);
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify({ eventId: event._id, quantity: ticketCount }),
      });
      navigate('/bookings', { replace: true, state: { bookingConfirmation: true } });
    } catch (requestError) {
      setBookingError(requestError.message || 'Unable to book these tickets. Please try again.');
    } finally {
      setIsBooking(false);
    }
  }

  function handleQuantityChange(changeEvent) {
    const nextValue = changeEvent.target.value;
    if (nextValue === '') {
      setQuantity('');
      return;
    }
    const parsed = Number(nextValue);
    if (Number.isFinite(parsed)) setQuantity(String(Math.min(parsed, event.availableSeats)));
  }

  return (
    <section className="mx-auto max-w-3xl">
      <Link className="text-sm font-semibold text-emerald-800 hover:underline" to="/events">← Back to events</Link>
      {isLoading && <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-8"><LoadingIndicator label="Loading event details…" /></div>}
      {!isLoading && error && <div className="mt-6"><ErrorMessage title="Event unavailable">{error}</ErrorMessage></div>}
      {!isLoading && event && <article className="mt-6 overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm">
        <div className="bg-emerald-950 px-7 py-8 text-white sm:px-10 sm:py-10"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-300">Event details</p><h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{event.title}</h1><p className="mt-4 max-w-2xl leading-7 text-emerald-100">{event.description}</p></div>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-6 p-7 sm:grid-cols-2 sm:p-10">
          <div><dt className="text-sm font-medium text-slate-500">Date &amp; time</dt><dd className="mt-2 font-semibold text-slate-900"><time dateTime={event.eventDate}>{formatEventDate(event.eventDate)}</time></dd></div>
          <div><dt className="text-sm font-medium text-slate-500">Venue</dt><dd className="mt-2 font-semibold text-slate-900">{event.venue}</dd></div>
          <div><dt className="text-sm font-medium text-slate-500">Ticket price</dt><dd className="mt-2 text-xl font-bold text-slate-950">{formatTicketPrice(event.ticketPrice)}</dd></div>
          <div><dt className="text-sm font-medium text-slate-500">Availability</dt><dd className="mt-2 text-xl font-bold text-emerald-800">{event.availableSeats} seats available</dd></div>
          <div><dt className="text-sm font-medium text-slate-500">Total capacity</dt><dd className="mt-2 font-semibold text-slate-900">{event.totalSeats} seats</dd></div>
        </dl>
        <div className="border-t border-stone-200 bg-stone-50 p-7 sm:p-10">
          <form className="mx-auto max-w-xl space-y-5" onSubmit={handleBooking}>
            <div>
              <h2 className="text-xl font-bold text-slate-950">Book your tickets</h2>
              <p className="mt-1 text-sm text-slate-600">Choose up to {event.availableSeats} available {event.availableSeats === 1 ? 'seat' : 'seats'}.</p>
            </div>
            {bookingError && <ErrorMessage title="Could not complete booking">{bookingError}</ErrorMessage>}
            <label className="block max-w-xs text-sm font-semibold text-slate-700" htmlFor="ticket-quantity">
              Ticket quantity
              <input
                className="form-field mt-2"
                id="ticket-quantity"
                aria-label="Ticket quantity"
                type="number"
                min="1"
                max={event.availableSeats}
                step="1"
                value={quantity}
                onChange={handleQuantityChange}
                disabled={!isAuthenticated || isBooking || event.availableSeats < 1}
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4">
              <div><p className="text-sm text-slate-600">Total</p><p className="text-xl font-bold text-slate-950">{formatTicketPrice(event.ticketPrice * (Number(quantity) || 0))}</p></div>
              {isAuthenticated ? (
                <button className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={isBooking || event.availableSeats < 1 || !Number.isInteger(Number(quantity)) || Number(quantity) < 1}>
                  {isBooking ? 'Booking…' : event.availableSeats < 1 ? 'Sold out' : 'Book Tickets'}
                </button>
              ) : (
                <button className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2" type="submit">Log in to book</button>
              )}
            </div>
          </form>
        </div>
      </article>}
    </section>
  );
}
