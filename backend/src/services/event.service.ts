import mongoose from 'mongoose';
import Event, { EventStatus } from '../models/event.model';
import { ApiError } from '../utils/api-error';
import type { EventInput, EventUpdateInput } from '../validators/event.validator';

function assertValidId(id: string): void {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new ApiError(400, 'INVALID_EVENT_ID', 'Event ID is invalid.');
  }
}

function notFound(): ApiError {
  return new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found.');
}

export async function createEvent(input: EventInput) {
  return Event.create({ ...input, availableSeats: input.totalSeats });
}

export async function getEvents() {
  return Event.find();
}

export async function getEventById(id: string) {
  assertValidId(id);
  const event = await Event.findById(id);
  if (!event) throw notFound();
  return event;
}

export async function updateEvent(id: string, input: EventUpdateInput) {
  assertValidId(id);
  const event = await Event.findByIdAndUpdate(id, input, { new: true, runValidators: true });
  if (!event) throw notFound();
  return event;
}

export async function deleteEvent(id: string): Promise<void> {
  assertValidId(id);
  // Keep the event document so existing bookings can be cancelled safely.
  const event = await Event.findByIdAndUpdate(id, { $set: { status: EventStatus.CANCELLED } }, { new: true });
  if (!event) throw notFound();
}
