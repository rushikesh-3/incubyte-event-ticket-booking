import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import ErrorMessage from '../components/ErrorMessage';
import LoadingIndicator from '../components/LoadingIndicator';
import { formatEventDate, formatTicketPrice } from '../utils/eventFormatting';

const emptyForm = {
  title: '',
  description: '',
  venue: '',
  eventDate: '',
  ticketPrice: '',
  totalSeats: '',
};

function toDateTimeLocal(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function eventToForm(event) {
  return {
    title: event.title || '',
    description: event.description || '',
    venue: event.venue || '',
    eventDate: toDateTimeLocal(event.eventDate),
    ticketPrice: String(event.ticketPrice ?? ''),
    totalSeats: String(event.totalSeats ?? ''),
  };
}

function validateEventForm(form) {
  for (const field of ['title', 'description', 'venue']) {
    if (!form[field].trim()) return `${field[0].toUpperCase()}${field.slice(1)} is required.`;
  }

  const date = new Date(form.eventDate);
  if (!form.eventDate || Number.isNaN(date.getTime())) return 'Enter a valid event date.';
  if (date.getTime() <= Date.now()) return 'Event date must be in the future.';

  const price = Number(form.ticketPrice);
  if (form.ticketPrice === '' || !Number.isFinite(price) || price < 0) return 'Ticket price must be a non-negative number.';

  const seats = Number(form.totalSeats);
  if (form.totalSeats === '' || !Number.isInteger(seats) || seats <= 0) return 'Total seats must be a positive whole number.';
  return '';
}

function toEventPayload(form) {
  return {
    title: form.title.trim(),
    description: form.description.trim(),
    venue: form.venue.trim(),
    eventDate: new Date(form.eventDate).toISOString(),
    ticketPrice: Number(form.ticketPrice),
    totalSeats: Number(form.totalSeats),
  };
}

export default function AdminDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [editingEvent, setEditingEvent] = useState(null);
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');

  function handleUnauthorized(requestError) {
    if (requestError.status !== 401) return false;
    logout();
    navigate('/login', { replace: true, state: { from: location } });
    return true;
  }

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setLoadError('');
    apiRequest('/events', { signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result?.events)) throw new Error('The events response was not in the expected format.');
        setEvents(result.events);
      })
      .catch((requestError) => {
        if (requestError.name === 'AbortError') return;
        if (requestError.status === 401) {
          handleUnauthorized(requestError);
          return;
        }
        setLoadError(requestError.message || 'Unable to load events.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  function changeField(changeEvent) {
    const { name, value } = changeEvent.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFormError('');
  }

  function startEditing(event) {
    setEditingEvent(event);
    setForm(eventToForm(event));
    setFormError('');
    setSuccessMessage('');
  }

  function stopEditing() {
    setEditingEvent(null);
    setForm(emptyForm);
    setFormError('');
  }

  async function submitEvent(submitEvent) {
    submitEvent.preventDefault();
    setFormError('');
    setSuccessMessage('');
    const validationMessage = validateEventForm(form);
    if (validationMessage) {
      setFormError(validationMessage);
      return;
    }

    setIsSaving(true);
    try {
      const body = JSON.stringify(toEventPayload(form));
      await apiRequest(editingEvent ? `/events/${encodeURIComponent(editingEvent._id)}` : '/events', {
        method: editingEvent ? 'PATCH' : 'POST',
        body,
      });
      setSuccessMessage(editingEvent ? 'Event updated successfully.' : 'Event created successfully.');
      stopEditing();
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      if (!handleUnauthorized(requestError)) setFormError(requestError.message || 'Unable to save the event.');
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteEvent(event) {
    const confirmed = window.confirm(`Delete “${event.title}”? This action cannot be undone.`);
    if (!confirmed) return;

    setFormError('');
    setSuccessMessage('');
    setDeletingId(event._id);
    try {
      await apiRequest(`/events/${encodeURIComponent(event._id)}`, { method: 'DELETE' });
      if (editingEvent?._id === event._id) stopEditing();
      setSuccessMessage('Event deleted successfully.');
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      if (!handleUnauthorized(requestError)) setLoadError(requestError.message || 'Unable to delete the event.');
    } finally {
      setDeletingId('');
    }
  }

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Workspace</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Admin dashboard</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Create events and keep event details up to date.</p>

      {successMessage && <p className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900" role="status">{successMessage}</p>}
      {formError && <div className="mt-6"><ErrorMessage title="Could not save event">{formError}</ErrorMessage></div>}

      <div className="mt-8 grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form className="space-y-5 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8" onSubmit={submitEvent} noValidate>
          <div><h2 className="text-xl font-bold tracking-tight">{editingEvent ? 'Edit event' : 'Create event'}</h2><p className="mt-1 text-sm text-slate-600">Available seats are initialized from total seats by the backend.</p></div>
          <label className="block text-sm font-semibold text-slate-700">Title<input className="form-field mt-2" name="title" value={form.title} onChange={changeField} maxLength={160} /></label>
          <label className="block text-sm font-semibold text-slate-700">Description<textarea className="form-field mt-2 min-h-28" name="description" value={form.description} onChange={changeField} rows={4} /></label>
          <label className="block text-sm font-semibold text-slate-700">Venue<input className="form-field mt-2" name="venue" value={form.venue} onChange={changeField} /></label>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-700">Event date<input className="form-field mt-2" type="datetime-local" name="eventDate" value={form.eventDate} onChange={changeField} /></label>
            <label className="block text-sm font-semibold text-slate-700">Ticket price (INR)<input className="form-field mt-2" type="number" name="ticketPrice" min="0" step="0.01" value={form.ticketPrice} onChange={changeField} /></label>
          </div>
          <label className="block text-sm font-semibold text-slate-700">Total seats<input className="form-field mt-2" type="number" name="totalSeats" min="1" step="1" value={form.totalSeats} onChange={changeField} /></label>
          <div className="flex flex-wrap gap-3">
            <button className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-60" type="submit" disabled={isSaving}>{isSaving ? 'Saving…' : editingEvent ? 'Save Changes' : 'Create Event'}</button>
            {editingEvent && <button className="rounded-lg border border-stone-300 px-5 py-3 font-semibold text-slate-700 hover:bg-stone-50" type="button" onClick={stopEditing} disabled={isSaving}>Cancel edit</button>}
          </div>
        </form>

        <section aria-labelledby="event-list-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 id="event-list-heading" className="text-xl font-bold tracking-tight">Manage events</h2><p className="mt-1 text-sm text-slate-600">Review current event details and availability.</p></div><button className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={() => setReloadKey((key) => key + 1)} disabled={isLoading}>Refresh</button></div>
          {loadError && <div className="space-y-4"><ErrorMessage title="Could not load events">{loadError}</ErrorMessage><button className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white" type="button" onClick={() => { setLoadError(''); setReloadKey((key) => key + 1); }}>Try again</button></div>}
          {isLoading && !loadError && <div className="rounded-2xl border border-stone-200 bg-white p-8"><LoadingIndicator label="Loading events…" /></div>}
          {!isLoading && !loadError && events.length === 0 && <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-12 text-center"><h3 className="text-lg font-semibold">No events have been created yet</h3><p className="mt-2 text-sm text-slate-600">Use the form to add the first event.</p></div>}
          {!loadError && events.length > 0 && <div className="space-y-4">{events.map((event) => <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6" key={event._id}>
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-lg font-bold text-slate-950">{event.title}</h3><p className="mt-1 text-sm text-slate-600">{event.venue}</p></div><p className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-900">{formatTicketPrice(event.ticketPrice)}</p></div>
            <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Event date</dt><dd className="mt-1 font-semibold text-slate-900"><time dateTime={event.eventDate}>{formatEventDate(event.eventDate)}</time></dd></div>
              <div><dt className="text-slate-500">Seats</dt><dd className="mt-1 font-semibold text-slate-900">{event.totalSeats} total seats · {event.availableSeats} available</dd></div>
            </dl>
            <div className="mt-5 flex flex-wrap gap-3"><button className="rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50" type="button" onClick={() => startEditing(event)}>Edit {event.title}</button><button className="rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50 disabled:cursor-wait disabled:opacity-60" type="button" onClick={() => deleteEvent(event)} disabled={Boolean(deletingId)}>{deletingId === event._id ? 'Deleting…' : `Delete ${event.title}`}</button></div>
          </article>)}</div>}
        </section>
      </div>
    </section>
  );
}
