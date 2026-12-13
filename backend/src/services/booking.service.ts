import mongoose from 'mongoose';
import Booking, { BookingStatus } from '../models/booking.model';
import Event, { EventStatus } from '../models/event.model';
import User, { UserRole } from '../models/user.model';
import { ApiError } from '../utils/api-error';

const eventDetailsFields = 'title description venue eventDate ticketPrice totalSeats availableSeats';

function invalidBookingId(): ApiError {
  return new ApiError(400, 'INVALID_BOOKING_ID', 'Booking ID is invalid.');
}

function bookingNotFound(): ApiError {
  return new ApiError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
}

function forbidden(): ApiError {
  return new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this booking.');
}

function assertValidBookingId(id: string): void {
  if (!mongoose.isObjectIdOrHexString(id)) throw invalidBookingId();
}

function sameId(value: unknown, expectedId: string): boolean {
  let candidate = value;
  while (typeof candidate === 'object' && candidate !== null && '_id' in candidate) {
    const nestedId = candidate._id;
    // Mongoose ObjectId exposes `_id` as itself; stop instead of recursing forever.
    if (nestedId === candidate) break;
    candidate = nestedId;
  }
  return String(candidate) === expectedId;
}

async function assertOwnerOrAdmin(bookingUserId: unknown, userId: string, session?: mongoose.ClientSession): Promise<void> {
  if (sameId(bookingUserId, userId)) return;

  let roleQuery = User.findById(userId).select('role');
  if (session) roleQuery = roleQuery.session(session);
  const user = await roleQuery;
  if (user?.role !== UserRole.ADMIN) throw forbidden();
}

export async function createBooking(userId: string, eventId: string, quantity: number) {
  if (!mongoose.isObjectIdOrHexString(eventId)) {
    throw new ApiError(400, 'INVALID_EVENT_ID', 'Event ID is invalid.');
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ApiError(400, 'INVALID_BOOKING_QUANTITY', 'Quantity must be a positive integer.');
  }

  return mongoose.connection.transaction(async (session) => {
    const event = await Event.findById(eventId).session(session);
    if (!event) throw new ApiError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    if (event.status === EventStatus.CANCELLED) {
      throw new ApiError(409, 'EVENT_CANCELLED', 'Bookings are unavailable for cancelled events.');
    }

    const now = new Date();
    if (new Date(event.eventDate).getTime() <= now.getTime()) {
      throw new ApiError(400, 'EVENT_HAS_PASSED', 'Bookings are unavailable for past events.');
    }

    // The predicate and decrement run as one write, so concurrent requests cannot reserve the same seats.
    const reservedEvent = await Event.findOneAndUpdate(
      { _id: eventId, status: { $ne: EventStatus.CANCELLED }, eventDate: { $gt: now }, availableSeats: { $gte: quantity } },
      { $inc: { availableSeats: -quantity } },
      { new: true, session },
    );

    if (!reservedEvent) {
      if (event.availableSeats < quantity) {
        throw new ApiError(409, 'INSUFFICIENT_SEATS', 'There are not enough available seats.');
      }
      if (new Date(event.eventDate).getTime() <= Date.now()) {
        throw new ApiError(400, 'EVENT_HAS_PASSED', 'Bookings are unavailable for past events.');
      }
      throw new ApiError(409, 'EVENT_UNAVAILABLE', 'The event is no longer available for booking.');
    }

    const [booking] = await Booking.create([{
      user: userId,
      event: eventId,
      quantity,
      totalAmount: event.ticketPrice * quantity,
      status: BookingStatus.CONFIRMED,
    }], { session });

    return booking;
  });
}

export async function getMyBookings(userId: string) {
  return Booking.find({ user: userId })
    .populate('event', eventDetailsFields)
    .sort({ createdAt: -1 });
}

export async function getBookingById(bookingId: string, userId: string) {
  assertValidBookingId(bookingId);
  const booking = await Booking.findById(bookingId).populate('event', eventDetailsFields);
  if (!booking) throw bookingNotFound();
  await assertOwnerOrAdmin(booking.user, userId);
  return booking;
}

export async function cancelBooking(bookingId: string, userId: string) {
  assertValidBookingId(bookingId);

  return mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) throw bookingNotFound();
    await assertOwnerOrAdmin(booking.user, userId, session);

    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new ApiError(409, 'BOOKING_ALREADY_CANCELLED', 'Only confirmed bookings can be cancelled.');
    }

    // A conditional status transition makes a retried/concurrent cancellation restore seats only once.
    const cancelledBooking = await Booking.findOneAndUpdate(
      { _id: bookingId, status: BookingStatus.CONFIRMED },
      { $set: { status: BookingStatus.CANCELLED } },
      { new: true, session },
    );
    if (!cancelledBooking) {
      throw new ApiError(409, 'BOOKING_ALREADY_CANCELLED', 'Only confirmed bookings can be cancelled.');
    }

    const event = await Event.findById(booking.event).session(session);
    // A cancelled event has no active inventory. Keep its seats unchanged while allowing
    // the owner to close their confirmed booking. A missing legacy event is handled likewise.
    if (event?.status !== EventStatus.CANCELLED && event) {
      // `$expr` enforces the capacity ceiling in MongoDB as part of the same atomic update.
      const restoredEvent = await Event.findOneAndUpdate(
        {
          _id: booking.event,
          status: { $ne: EventStatus.CANCELLED },
          $expr: { $lte: [{ $add: ['$availableSeats', booking.quantity] }, '$totalSeats'] },
        },
        { $inc: { availableSeats: booking.quantity } },
        { new: true, session },
      );
      if (!restoredEvent) {
        throw new ApiError(409, 'SEAT_RESTORATION_CONFLICT', 'The reserved seats could not be restored safely.');
      }
    }

    return cancelledBooking;
  });
}
