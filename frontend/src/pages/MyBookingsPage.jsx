import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';
import { formatEventDate, formatTicketPrice } from '../utils/eventFormatting';

export default function MyBookingsPage() {
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancellingId, setCancellingId] = useState('');
  const [cancellationError, setCancellationError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError('');
    apiRequest('/bookings/my', { signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result?.bookings)) throw new Error('The bookings response was not in the expected format.');
        setBookings(result.bookings);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load bookings.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  async function handleCancel(bookingId) {
    setCancellationError('');
    setCancellingId(bookingId);
    try {
      const result = await apiRequest(`/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'PATCH' });
      if (!result?.booking || typeof result.booking !== 'object') throw new Error('The cancellation response was not in the expected format.');
      setBookings((currentBookings) => currentBookings.map((booking) => (
        booking._id === bookingId ? { ...booking, status: result.booking.status } : booking
      )));
    } catch (requestError) {
      setCancellationError(requestError.message || 'Unable to cancel this booking. Please try again.');
    } finally {
      setCancellingId('');
    }
  }

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Your plans</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">My bookings</h1>
      {location.state?.bookingConfirmation && <p className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900" role="status">Booking confirmed. Your tickets are listed below.</p>}
      {cancellationError && <div className="mt-6"><ErrorMessage title="Could not cancel booking">{cancellationError}</ErrorMessage></div>}
      {isLoading && <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-8"><LoadingIndicator label="Loading bookings…" /></div>}
      {!isLoading && error && <div className="mt-6 space-y-4"><ErrorMessage title="Could not load bookings">{error}</ErrorMessage><button className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button></div>}
      {!isLoading && !error && bookings.length === 0 && <div className="mt-8 rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center"><h2 className="text-lg font-semibold">No bookings yet</h2><p className="mt-2 text-sm text-slate-600">When you book an event, your tickets will appear here.</p><Link className="mt-5 inline-flex rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white hover:bg-emerald-900" to="/events">Explore events</Link></div>}
      {!isLoading && !error && bookings.length > 0 && <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">{bookings.map((booking) => {
        const event = booking.event && typeof booking.event === 'object' ? booking.event : null;
        return <article className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm" key={booking._id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">{booking.status}</p><h2 className="mt-2 text-xl font-bold text-slate-950">{event?.title || 'Event details unavailable'}</h2></div>
            {booking.status === 'CONFIRMED' && <button className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-600 disabled:cursor-wait disabled:opacity-60" type="button" onClick={() => handleCancel(booking._id)} disabled={Boolean(cancellingId)}>{cancellingId === booking._id ? 'Cancelling…' : 'Cancel Booking'}</button>}
          </div>
          <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Event date</dt><dd className="mt-1 font-semibold text-slate-900">{event?.eventDate ? <time dateTime={event.eventDate}>{formatEventDate(event.eventDate)}</time> : 'Unavailable'}</dd></div>
            <div><dt className="text-slate-500">Venue</dt><dd className="mt-1 font-semibold text-slate-900">{event?.venue || 'Unavailable'}</dd></div>
            <div><dt className="text-slate-500">Tickets</dt><dd className="mt-1 font-semibold text-slate-900">{booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'}</dd></div>
            <div><dt className="text-slate-500">Total amount</dt><dd className="mt-1 font-semibold text-slate-900">{formatTicketPrice(booking.totalAmount)}</dd></div>
            <div><dt className="text-slate-500">Booked on</dt><dd className="mt-1 font-semibold text-slate-900"><time dateTime={booking.createdAt}>{formatEventDate(booking.createdAt)}</time></dd></div>
          </dl>
        </article>;
      })}</div>}
    </section>
  );
}
