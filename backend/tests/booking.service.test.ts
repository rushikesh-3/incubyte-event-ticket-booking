import mongoose, { type ClientSession } from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const eventModel = vi.hoisted(() => ({ findById: vi.fn(), findOneAndUpdate: vi.fn() }));
const bookingModel = vi.hoisted(() => ({ create: vi.fn(), find: vi.fn(), findById: vi.fn(), findOneAndUpdate: vi.fn() }));
const userModel = vi.hoisted(() => ({ findById: vi.fn() }));

vi.mock('../src/models/event.model', () => ({ EventStatus: { ACTIVE: 'ACTIVE', CANCELLED: 'CANCELLED' }, default: eventModel }));
vi.mock('../src/models/booking.model', () => ({ BookingStatus: { CONFIRMED: 'CONFIRMED', CANCELLED: 'CANCELLED' }, default: bookingModel }));
vi.mock('../src/models/user.model', () => ({ UserRole: { USER: 'USER', ADMIN: 'ADMIN' }, default: userModel }));

import { cancelBooking, createBooking, getBookingById, getMyBookings } from '../src/services/booking.service';

const userId = '507f191e810c19729de860ea';
const otherUserId = '507f191e810c19729de860eb';
const eventId = '507f1f77bcf86cd799439011';
const bookingId = '507f1f77bcf86cd799439012';
const fakeSession = { marker: 'unit-test-session' } as unknown as ClientSession;
const futureEvent = { _id: eventId, ticketPrice: 25, eventDate: new Date('2099-05-20T12:00:00.000Z'), totalSeats: 10, availableSeats: 8, status: 'ACTIVE' };
const confirmedBooking = { _id: bookingId, user: userId, event: eventId, quantity: 2, totalAmount: 50, status: 'CONFIRMED' };

function makeQuery<T>(result: T) {
  return Object.assign(Promise.resolve(result), {
    session: vi.fn().mockReturnThis(),
    populate: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
  });
}

describe('booking service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(mongoose.connection, 'transaction').mockImplementation(async (callback) => callback(fakeSession));
    eventModel.findById.mockReturnValue(makeQuery(futureEvent));
    eventModel.findOneAndUpdate.mockResolvedValue({ ...futureEvent, availableSeats: 6 });
    bookingModel.create.mockResolvedValue([{ ...confirmedBooking }]);
    bookingModel.find.mockReturnValue(makeQuery([confirmedBooking]));
    bookingModel.findById.mockReturnValue(makeQuery(confirmedBooking));
    bookingModel.findOneAndUpdate.mockResolvedValue({ ...confirmedBooking, status: 'CANCELLED' });
    userModel.findById.mockReturnValue(makeQuery({ role: 'ADMIN' }));
  });

  afterEach(() => vi.restoreAllMocks());

  it('creates a confirmed booking, calculates the amount and propagates the session', async () => {
    const result = await createBooking(userId, eventId, 2);

    expect(result).toMatchObject({ user: userId, event: eventId, quantity: 2, totalAmount: 50, status: 'CONFIRMED' });
    expect(mongoose.connection.transaction).toHaveBeenCalledOnce();
    expect(eventModel.findById).toHaveBeenCalledWith(eventId);
    expect(eventModel.findById.mock.results[0].value.session).toHaveBeenCalledWith(fakeSession);
    expect(eventModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: eventId, status: { $ne: 'CANCELLED' }, eventDate: { $gt: expect.any(Date) }, availableSeats: { $gte: 2 } },
      { $inc: { availableSeats: -2 } },
      { new: true, session: fakeSession },
    );
    expect(bookingModel.create).toHaveBeenCalledWith([
      { user: userId, event: eventId, quantity: 2, totalAmount: 50, status: 'CONFIRMED' },
    ], { session: fakeSession });
  });

  it('rejects malformed event IDs', async () => {
    await expect(createBooking(userId, 'bad-id', 1)).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_EVENT_ID' });
    expect(mongoose.connection.transaction).not.toHaveBeenCalled();
  });

  it('returns not found when the event does not exist', async () => {
    eventModel.findById.mockReturnValue(makeQuery(null));
    await expect(createBooking(userId, eventId, 1)).rejects.toMatchObject({ statusCode: 404, code: 'EVENT_NOT_FOUND' });
    expect(eventModel.findById.mock.results[0].value.session).toHaveBeenCalledWith(fakeSession);
    expect(bookingModel.create).not.toHaveBeenCalled();
  });

  it('rejects past events', async () => {
    eventModel.findById.mockReturnValue(makeQuery({ ...futureEvent, eventDate: new Date('2000-01-01') }));
    await expect(createBooking(userId, eventId, 1)).rejects.toMatchObject({ statusCode: 400, code: 'EVENT_HAS_PASSED' });
    expect(eventModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects new bookings for a cancelled event', async () => {
    eventModel.findById.mockReturnValue(makeQuery({ ...futureEvent, status: 'CANCELLED' }));

    await expect(createBooking(userId, eventId, 1)).rejects.toMatchObject({ statusCode: 409, code: 'EVENT_CANCELLED' });
    expect(eventModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(bookingModel.create).not.toHaveBeenCalled();
  });

  it('rejects a conditional seat update when there are insufficient seats', async () => {
    eventModel.findOneAndUpdate.mockResolvedValue(null);
    await expect(createBooking(userId, eventId, 9)).rejects.toMatchObject({ statusCode: 409, code: 'INSUFFICIENT_SEATS' });
    expect(eventModel.findOneAndUpdate).toHaveBeenCalled();
    expect(bookingModel.create).not.toHaveBeenCalled();
  });

  it('propagates booking write failures from the transaction callback', async () => {
    const databaseError = new Error('booking insert failed');
    bookingModel.create.mockRejectedValue(databaseError);

    await expect(createBooking(userId, eventId, 2)).rejects.toBe(databaseError);
    expect(eventModel.findOneAndUpdate).toHaveBeenCalled();
    expect(bookingModel.create).toHaveBeenCalledWith(expect.any(Array), { session: fakeSession });
  });

  it('returns only the authenticated user bookings and sorts newest first', async () => {
    const result = await getMyBookings(userId);
    const query = bookingModel.find.mock.results[0].value;

    expect(result).toEqual([confirmedBooking]);
    expect(bookingModel.find).toHaveBeenCalledWith({ user: userId });
    expect(query.populate).toHaveBeenCalledWith('event', 'title description venue eventDate ticketPrice totalSeats availableSeats');
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
  });

  it('allows a booking owner to retrieve their booking', async () => {
    await expect(getBookingById(bookingId, userId)).resolves.toEqual(confirmedBooking);
    expect(userModel.findById).not.toHaveBeenCalled();
  });

  it('allows ADMIN to retrieve another user booking', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({ ...confirmedBooking, user: otherUserId }));
    await expect(getBookingById(bookingId, userId)).resolves.toMatchObject({ user: otherUserId });
    expect(userModel.findById).toHaveBeenCalledWith(userId);
  });

  it('forbids a different non-admin user from retrieving a booking', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({ ...confirmedBooking, user: otherUserId }));
    userModel.findById.mockReturnValue(makeQuery({ role: 'USER' }));
    await expect(getBookingById(bookingId, userId)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('returns not found for a missing booking', async () => {
    bookingModel.findById.mockReturnValue(makeQuery(null));
    await expect(getBookingById(bookingId, userId)).rejects.toMatchObject({ statusCode: 404, code: 'BOOKING_NOT_FOUND' });
  });

  it('rejects malformed booking IDs before querying MongoDB', async () => {
    await expect(getBookingById('bad-id', userId)).rejects.toMatchObject({ statusCode: 400, code: 'INVALID_BOOKING_ID' });
    expect(bookingModel.findById).not.toHaveBeenCalled();
  });

  it('cancels a booking and restores seats in the same session', async () => {
    const result = await cancelBooking(bookingId, userId);
    const cancelled = { ...confirmedBooking, status: 'CANCELLED' };

    expect(result).toEqual(cancelled);
    expect(bookingModel.findById.mock.results[0].value.session).toHaveBeenCalledWith(fakeSession);
    expect(bookingModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, status: 'CONFIRMED' },
      { $set: { status: 'CANCELLED' } },
      { new: true, session: fakeSession },
    );
    expect(eventModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: eventId, status: { $ne: 'CANCELLED' }, $expr: { $lte: [{ $add: ['$availableSeats', 2] }, '$totalSeats'] } },
      { $inc: { availableSeats: 2 } },
      { new: true, session: fakeSession },
    );
  });

  it('cancels a confirmed booking for a cancelled event without restoring seats', async () => {
    eventModel.findById.mockReturnValue(makeQuery({ ...futureEvent, status: 'CANCELLED' }));

    await expect(cancelBooking(bookingId, userId)).resolves.toMatchObject({ status: 'CANCELLED' });

    expect(eventModel.findById).toHaveBeenCalledWith(eventId);
    const eventQuery = eventModel.findById.mock.results[0].value;
    expect(eventQuery.session).toHaveBeenCalledWith(fakeSession);
    expect(bookingModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, status: 'CONFIRMED' },
      { $set: { status: 'CANCELLED' } },
      { new: true, session: fakeSession },
    );
    expect(eventModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('recognizes a Mongoose ObjectId owner without recurring through its self-referencing _id', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({
      ...confirmedBooking,
      user: new mongoose.Types.ObjectId(userId),
    }));

    await expect(cancelBooking(bookingId, userId)).resolves.toMatchObject({ status: 'CANCELLED' });
    expect(userModel.findById).not.toHaveBeenCalled();
  });

  it('allows an ADMIN to cancel another user booking and reads the role in the transaction session', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({ ...confirmedBooking, user: otherUserId }));
    await expect(cancelBooking(bookingId, userId)).resolves.toMatchObject({ status: 'CANCELLED' });

    const roleQuery = userModel.findById.mock.results[0].value;
    expect(userModel.findById).toHaveBeenCalledWith(userId);
    expect(roleQuery.select).toHaveBeenCalledWith('role');
    expect(roleQuery.session).toHaveBeenCalledWith(fakeSession);
  });

  it('returns not found when cancelling a missing booking', async () => {
    bookingModel.findById.mockReturnValue(makeQuery(null));
    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({ statusCode: 404, code: 'BOOKING_NOT_FOUND' });
    expect(bookingModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('does not cancel an already cancelled booking', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({ ...confirmedBooking, status: 'CANCELLED' }));
    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({ statusCode: 409, code: 'BOOKING_ALREADY_CANCELLED' });
    expect(bookingModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('does not restore seats when the conditional status transition loses a race', async () => {
    bookingModel.findOneAndUpdate.mockResolvedValue(null);
    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({ statusCode: 409, code: 'BOOKING_ALREADY_CANCELLED' });
    expect(bookingModel.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, status: 'CONFIRMED' }, expect.any(Object), expect.objectContaining({ session: fakeSession }),
    );
    expect(eventModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects cancellation by an unauthorized user', async () => {
    bookingModel.findById.mockReturnValue(makeQuery({ ...confirmedBooking, user: otherUserId }));
    userModel.findById.mockReturnValue(makeQuery({ role: 'USER' }));
    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
    expect(bookingModel.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rolls back cancellation when seat restoration cannot satisfy the capacity guard', async () => {
    eventModel.findOneAndUpdate.mockResolvedValue(null);
    await expect(cancelBooking(bookingId, userId)).rejects.toMatchObject({ statusCode: 409, code: 'SEAT_RESTORATION_CONFLICT' });
    expect(bookingModel.findOneAndUpdate).toHaveBeenCalled();
    expect(eventModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ $expr: expect.any(Object), status: { $ne: 'CANCELLED' } }), expect.any(Object), { new: true, session: fakeSession },
    );
  });

  it('propagates seat restoration database errors through the transaction callback', async () => {
    const databaseError = Object.assign(new Error('seat restoration update failed'), { name: 'MongoServerError' });
    eventModel.findOneAndUpdate.mockRejectedValue(databaseError);

    await expect(cancelBooking(bookingId, userId)).rejects.toBe(databaseError);
    expect(eventModel.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ $expr: expect.any(Object), status: { $ne: 'CANCELLED' } }),
      { $inc: { availableSeats: 2 } },
      { new: true, session: fakeSession },
    );
  });
});
