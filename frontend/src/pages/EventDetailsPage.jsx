import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';
import { formatEventDate, formatTicketPrice } from '../utils/eventFormatting';

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setEvent(null);
    setError('');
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
      </article>}
    </section>
  );
}
