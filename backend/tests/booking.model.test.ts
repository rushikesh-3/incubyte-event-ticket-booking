import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import Booking, { BookingStatus } from '../src/models/booking.model';

const validBooking = {
  user: new mongoose.Types.ObjectId(),
  event: new mongoose.Types.ObjectId(),
  quantity: 2,
  totalAmount: 50,
  status: BookingStatus.CONFIRMED,
};

describe('Booking model schema', () => {
  it('requires user and event references and validates quantity and amount', async () => {
    expect(Booking.schema.path('user').options.required).toBe(true);
    expect(Booking.schema.path('event').options.required).toBe(true);
    expect(Booking.schema.path('quantity').options.min).toBe(1);
    expect(Booking.schema.path('totalAmount').options.min).toBe(0);
    expect(Booking.schema.path('status').options.enum).toEqual(Object.values(BookingStatus));
    await expect(new Booking(validBooking).validate()).resolves.toBeUndefined();
  });

  it('rejects non-positive or fractional quantities and invalid status values', async () => {
    await expect(new Booking({ ...validBooking, quantity: 0 }).validate()).rejects.toHaveProperty('errors.quantity');
    await expect(new Booking({ ...validBooking, quantity: 1.5 }).validate()).rejects.toHaveProperty('errors.quantity');
    await expect(new Booking({ ...validBooking, status: 'PENDING' }).validate()).rejects.toHaveProperty('errors.status');
  });

  it('indexes user booking history and event status lookups and enables timestamps', () => {
    expect(Booking.schema.options.timestamps).toBe(true);
    const indexes = Booking.schema.indexes().map(([fields]) => fields);
    expect(indexes).toContainEqual({ user: 1, createdAt: -1 });
    expect(indexes).toContainEqual({ event: 1, status: 1 });
  });
});
