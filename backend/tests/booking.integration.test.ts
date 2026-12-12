import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import Booking from '../src/models/booking.model';
import Event from '../src/models/event.model';
import { cancelBooking, createBooking } from '../src/services/booking.service';

const replicaSetUri = process.env.MONGODB_TEST_URI;
const integrationDescribe = replicaSetUri ? describe : describe.skip;

integrationDescribe('booking transactions against a MongoDB replica set', () => {
  beforeAll(async () => {
    await mongoose.connect(replicaSetUri!);
    await Event.createCollection();
    await Booking.createCollection();
    await Booking.syncIndexes();
  });

  beforeEach(async () => {
    await Booking.deleteMany({});
    await Event.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  async function createTestEvent(availableSeats: number, totalSeats = availableSeats) {
    return Event.create({
      title: 'Transaction integration event',
      description: 'Temporary local replica-set test event',
      venue: 'Test venue',
      eventDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      ticketPrice: 30,
      totalSeats,
      availableSeats,
    });
  }

  it('rolls the seat decrement back when booking creation fails inside the transaction', async () => {
    const event = await createTestEvent(2);
    const invalidUserId = 'not-a-mongodb-user-id';

    await expect(createBooking(invalidUserId, event._id.toString(), 1)).rejects.toBeDefined();

    const persistedEvent = await Event.findById(event._id);
    expect(persistedEvent?.availableSeats).toBe(2);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it('does not oversell when two real transactions concurrently reserve the final seat', async () => {
    const event = await createTestEvent(1);
    const userIds = [new mongoose.Types.ObjectId().toString(), new mongoose.Types.ObjectId().toString()];

    const attempts = await Promise.allSettled(userIds.map((userId) => createBooking(userId, event._id.toString(), 1)));

    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    expect(await Event.findById(event._id).then((savedEvent) => savedEvent?.availableSeats)).toBe(0);
    expect(await Booking.countDocuments({ event: event._id })).toBe(1);
  });

  it('restores seats only once when two real transactions cancel the same booking', async () => {
    const event = await createTestEvent(1);
    const userId = new mongoose.Types.ObjectId().toString();
    const booking = await createBooking(userId, event._id.toString(), 1);

    const attempts = await Promise.allSettled([
      cancelBooking(booking._id.toString(), userId),
      cancelBooking(booking._id.toString(), userId),
    ]);

    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(1);
    const persistedEvent = await Event.findById(event._id);
    const persistedBooking = await Booking.findById(booking._id);
    expect(persistedEvent?.availableSeats).toBe(1);
    expect(persistedEvent?.availableSeats).toBeLessThanOrEqual(persistedEvent?.totalSeats ?? 0);
    expect(persistedBooking?.status).toBe('CANCELLED');
  });
});
