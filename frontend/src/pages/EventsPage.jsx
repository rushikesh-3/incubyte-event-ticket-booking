import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import ErrorMessage from '../components/ErrorMessage';
import EventCard from '../components/EventCard';
import LoadingIndicator from '../components/LoadingIndicator';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError('');

    apiRequest('/events', { signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result?.events)) throw new Error('The events response was not in the expected format.');
        setEvents(result.events);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load events.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  return (
    <div>
      <section className="overflow-hidden rounded-3xl bg-emerald-950 px-6 py-12 text-white sm:px-10 sm:py-16 lg:px-14"><div className="max-w-2xl"><p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-emerald-300">Find your next thing</p><h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Good plans start here.</h1><p className="mt-5 max-w-xl text-lg leading-7 text-emerald-100">Discover live events, meet your people, and make a day of it.</p><Link className="mt-8 inline-flex rounded-lg bg-white px-5 py-3 font-semibold text-emerald-950 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-emerald-950" to="/events">Explore events</Link></div></section>
      <section className="py-12" aria-labelledby="upcoming-events-heading">
        <div className="mb-6"><p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Make it memorable</p><h2 id="upcoming-events-heading" className="mt-2 text-2xl font-bold tracking-tight">Upcoming events</h2></div>
        {isLoading && <div className="rounded-2xl border border-stone-200 bg-white p-8"><LoadingIndicator label="Loading events…" /></div>}
        {!isLoading && error && <div className="space-y-4"><ErrorMessage title="Could not load events">{error}</ErrorMessage><button className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={() => setReloadKey((key) => key + 1)}>Try again</button></div>}
        {!isLoading && !error && events.length === 0 && <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-2xl text-emerald-800" aria-hidden="true">✳</div><h3 className="mt-5 text-lg font-semibold">The calendar is taking a breath</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">There are no events to show right now. Check back soon for something worth going out for.</p></div>}
        {!isLoading && !error && events.length > 0 && <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">{events.map((event) => <EventCard key={event._id} event={event} />)}</div>}
      </section>
    </div>
  );
}
