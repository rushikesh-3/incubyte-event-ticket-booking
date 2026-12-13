import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const bookingService = vi.hoisted(() => ({
  createBooking: vi.fn(),
  getMyBookings: vi.fn(),
  getBookingById: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock('../src/services/booking.service', () => ({ ...bookingService }));

import app from '../src/app';

const secret = 'booking-route-test-secret-long-enough-for-jwt';
const originalSecret = process.env.JWT_SECRET;
const originalExpiration = process.env.JWT_EXPIRES_IN;
const validEventId = '507f1f77bcf86cd799439011';

function userToken(): string {
  return jwt.sign({ sub: '507f191e810c19729de860ea' }, secret);
}

describe('booking authentication routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = secret;
    process.env.JWT_EXPIRES_IN = '1h';
    bookingService.createBooking.mockResolvedValue({ _id: 'booking-1', user: '507f191e810c19729de860ea' });
    bookingService.getMyBookings.mockResolvedValue([]);
    bookingService.getBookingById.mockResolvedValue({ _id: 'booking-1' });
    bookingService.cancelBooking.mockResolvedValue({ _id: 'booking-1', status: 'CANCELLED' });
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalExpiration === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiration;
  });

  it.each([
    ['POST', '/api/bookings'],
    ['GET', '/api/bookings/my'],
    ['GET', '/api/bookings/507f1f77bcf86cd799439011'],
    ['PATCH', '/api/bookings/507f1f77bcf86cd799439011/cancel'],
  ])('requires authentication for %s %s', async (method, path) => {
    const response = method === 'POST'
      ? await request(app).post(path)
      : method === 'PATCH'
        ? await request(app).patch(path)
        : await request(app).get(path);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it.each([
    ['invalid event ID', { eventId: 'not-an-object-id', quantity: 1 }, 'INVALID_EVENT_ID'],
    ['zero quantity', { eventId: validEventId, quantity: 0 }, 'INVALID_BOOKING_QUANTITY'],
    ['fractional quantity', { eventId: validEventId, quantity: 1.5 }, 'INVALID_BOOKING_QUANTITY'],
    ['client user identity', { eventId: validEventId, quantity: 1, userId: 'attacker' }, 'VALIDATION_ERROR'],
    ['client total amount', { eventId: validEventId, quantity: 1, totalAmount: 0 }, 'VALIDATION_ERROR'],
    ['client booking status', { eventId: validEventId, quantity: 1, status: 'CANCELLED' }, 'VALIDATION_ERROR'],
  ])('rejects %s before reaching booking persistence', async (_case, body, errorCode) => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken()}`)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe(errorCode);
  });

  it('creates a booking using the authenticated subject and returns 201', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ eventId: validEventId, quantity: 2 });

    expect(response.status).toBe(201);
    expect(bookingService.createBooking).toHaveBeenCalledWith('507f191e810c19729de860ea', validEventId, 2);
    expect(response.body.booking._id).toBe('booking-1');
  });

  it('routes /my to the current-user bookings handler before the ID route', async () => {
    const response = await request(app).get('/api/bookings/my').set('Authorization', `Bearer ${userToken()}`);

    expect(response.status).toBe(200);
    expect(bookingService.getMyBookings).toHaveBeenCalledWith('507f191e810c19729de860ea');
    expect(bookingService.getBookingById).not.toHaveBeenCalled();
  });

  it('routes booking details and cancellation through authenticated handlers', async () => {
    const token = `Bearer ${userToken()}`;
    const detail = await request(app).get(`/api/bookings/${validEventId}`).set('Authorization', token);
    const cancellation = await request(app).patch(`/api/bookings/${validEventId}/cancel`).set('Authorization', token);

    expect(detail.status).toBe(200);
    expect(bookingService.getBookingById).toHaveBeenCalledWith(validEventId, '507f191e810c19729de860ea');
    expect(cancellation.status).toBe(200);
    expect(bookingService.cancelBooking).toHaveBeenCalledWith(validEventId, '507f191e810c19729de860ea');
  });

  it('returns a generic cancellation error while logging sanitized server diagnostics', async () => {
    const failure = new Error(
      'MongoServerError: failed mongodb+srv://db-user:db-password@cluster.example/db JWT_SECRET=jwt-secret-value Authorization: Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiJ1c2VyIn0.signature-value-long-enough',
    );
    failure.name = 'MongoServerError';
    bookingService.cancelBooking.mockRejectedValue(failure);
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      const response = await request(app)
        .patch(`/api/bookings/${validEventId}/cancel`)
        .set('Authorization', `Bearer ${userToken()}`);

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } });

      const diagnostics = logError.mock.calls.find(([label]) => label === 'Unhandled API error')?.[1] as {
        name: string;
        message: string;
        stack: string;
      };
      expect(diagnostics.name).toBe('MongoServerError');
      expect(diagnostics.message).toContain('failed');
      expect(diagnostics.stack).toContain('MongoServerError');
      const loggedText = JSON.stringify(diagnostics);
      expect(loggedText).not.toContain('db-password');
      expect(loggedText).not.toContain('cluster.example');
      expect(loggedText).not.toContain('mongodb+srv://');
      expect(loggedText).not.toContain('jwt-secret-value');
      expect(loggedText).not.toContain('signature-value-long-enough');
      expect(loggedText).not.toContain('eyJhbGciOiJub25lIn0');
      expect(loggedText).toContain('[REDACTED');
      expect(response.text).not.toContain('cluster.example');
    } finally {
      logError.mockRestore();
    }
  });
});
