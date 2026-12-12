import { Link } from 'react-router-dom';
import { formatEventDate, formatTicketPrice } from '../utils/eventFormatting';

export default function EventCard({ event }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">Upcoming event</p>
      <h3 className="mt-3 text-xl font-bold tracking-tight text-slate-950">{event.title}</h3>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{event.description}</p>
      <dl className="mt-5 grid grid-cols-1 gap-3 text-sm">
        <div><dt className="text-xs font-medium text-slate-500">Date &amp; time</dt><dd className="mt-1 font-medium text-slate-800"><time dateTime={event.eventDate}>{formatEventDate(event.eventDate)}</time></dd></div>
        <div><dt className="text-xs font-medium text-slate-500">Venue</dt><dd className="mt-1 font-medium text-slate-800">{event.venue}</dd></div>
      </dl>
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-stone-100 pt-4">
        <div><p className="text-xs text-slate-500">Ticket price</p><p className="mt-1 text-lg font-bold text-slate-950">{formatTicketPrice(event.ticketPrice)}</p><p className="mt-1 text-xs text-slate-500">{event.availableSeats} seats available</p></div>
        <Link className="rounded-lg border border-emerald-800 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2" to={`/events/${event._id}`}>View details</Link>
      </div>
    </article>
  );
}
