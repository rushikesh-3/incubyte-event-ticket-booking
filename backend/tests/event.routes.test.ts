import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';

const fakeDb = vi.hoisted(() => ({
  findById: vi.fn(), selectUser: vi.fn(),
  create: vi.fn(), find: vi.fn(), findEventById: vi.fn(), findByIdAndUpdate: vi.fn(),
  role: 'ADMIN' as string,
}));

vi.mock('../src/models/user.model', () => ({
  UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
  default: { findById: fakeDb.findById },
}));
vi.mock('../src/models/event.model', () => ({
  EventStatus: { ACTIVE: 'ACTIVE', CANCELLED: 'CANCELLED' },
  default: {
    create: fakeDb.create, find: fakeDb.find, findById: fakeDb.findEventById,
    findByIdAndUpdate: fakeDb.findByIdAndUpdate,
  },
}));

const secret = 'event-test-secret-that-is-long-enough-for-jwt';
const originalSecret = process.env.JWT_SECRET;
const originalExpiration = process.env.JWT_EXPIRES_IN;
const validId = '507f1f77bcf86cd799439011';
const validEvent = {
  title: 'Craft Summit', description: 'A conference', venue: 'Hall A',
  eventDate: '2099-05-20T12:00:00.000Z', ticketPrice: 25, totalSeats: 100,
};

function adminToken(): string { return jwt.sign({ sub: 'admin-id' }, secret); }
function userToken(): string { return jwt.sign({ sub: 'user-id' }, secret); }

describe('event management API', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = secret;
    process.env.JWT_EXPIRES_IN = '1h';
    fakeDb.role = 'ADMIN';
    fakeDb.findById.mockReset().mockImplementation(() => ({ select: fakeDb.selectUser }));
    fakeDb.selectUser.mockReset().mockImplementation(async () => ({ role: fakeDb.role }));
    fakeDb.create.mockReset().mockImplementation(async (input) => ({ _id: validId, ...input }));
    fakeDb.find.mockReset().mockResolvedValue([ { _id: validId, ...validEvent, availableSeats: 100 } ]);
    fakeDb.findEventById.mockReset().mockImplementation(async (id: string) => id === validId ? ({ _id: id, ...validEvent, availableSeats: 100 }) : null);
    fakeDb.findByIdAndUpdate.mockReset().mockImplementation(async (_id: string, update: object) => ({ _id: validId, ...validEvent, ...update, availableSeats: 100 }));
  });

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret;
    if (originalExpiration === undefined) delete process.env.JWT_EXPIRES_IN; else process.env.JWT_EXPIRES_IN = originalExpiration;
  });

  it('creates an event and initializes available seats from total seats', async () => {
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken()}`).send(validEvent);
    expect(response.status).toBe(201);
    expect(fakeDb.create).toHaveBeenCalledWith({ ...validEvent, eventDate: expect.any(Date), availableSeats: 100 });
    expect(response.body.event.availableSeats).toBe(100);
  });

  it.each([
    ['missing required field', { ...validEvent, title: undefined }],
    ['invalid date', { ...validEvent, eventDate: 'not-a-date' }],
    ['past date', { ...validEvent, eventDate: '2000-01-01' }],
    ['negative ticket price', { ...validEvent, ticketPrice: -1 }],
    ['zero seats', { ...validEvent, totalSeats: 0 }],
    ['fractional seats', { ...validEvent, totalSeats: 2.5 }],
    ['unsupported fields', { ...validEvent, surprise: true }],
    ['client supplied availableSeats', { ...validEvent, availableSeats: 0 }],
  ])('rejects %s on creation', async (_case, body) => {
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken()}`).send(body);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(fakeDb.create).not.toHaveBeenCalled();
  });

  it('allows public event listing and detail retrieval', async () => {
    const list = await request(app).get('/api/events');
    const detail = await request(app).get(`/api/events/${validId}`);
    expect(list.status).toBe(200);
    expect(detail.status).toBe(200);
    expect(detail.body.event._id).toBe(validId);
  });

  it('updates only supplied fields and rejects invalid or protected fields', async () => {
    const response = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ title: 'Updated Summit' });
    expect(response.status).toBe(200);
    expect(fakeDb.findByIdAndUpdate).toHaveBeenCalledWith(validId, { title: 'Updated Summit' }, expect.objectContaining({ runValidators: true, new: true }));
    const invalid = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ availableSeats: 0 });
    expect(invalid.status).toBe(400);
    const pastDate = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ eventDate: '2000-01-01' });
    expect(pastDate.status).toBe(400);
    const invalidPrice = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ ticketPrice: -1 });
    expect(invalidPrice.status).toBe(400);
    const invalidSeats = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ totalSeats: 1.5 });
    expect(invalidSeats.status).toBe(400);
  });

  it('cancels an event without deleting its record', async () => {
    const response = await request(app).delete(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`);
    expect(response.status).toBe(204);
    expect(fakeDb.findByIdAndUpdate).toHaveBeenCalledWith(
      validId,
      { $set: { status: 'CANCELLED' } },
      { new: true },
    );
  });

  it('returns 404 for missing events and 400 for malformed IDs', async () => {
    fakeDb.findEventById.mockResolvedValue(null);
    const missing = await request(app).get(`/api/events/${validId}`);
    const malformed = await request(app).get('/api/events/not-an-id');
    expect(missing.status).toBe(404);
    expect(malformed.status).toBe(400);
  });

  it('returns 404 when updating or deleting a missing event', async () => {
    fakeDb.findByIdAndUpdate.mockResolvedValue(null);
    const update = await request(app).patch(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`).send({ title: 'Updated' });
    fakeDb.findByIdAndUpdate.mockResolvedValueOnce(null);
    const deletion = await request(app).delete(`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`);
    expect(update.status).toBe(404);
    expect(deletion.status).toBe(404);
  });

  it.each(['post', 'patch', 'delete'] as const)('rejects USER from %s event operations', async (method) => {
    fakeDb.role = 'USER';
    let call = request(app)[method]('/api/events' + (method === 'post' ? '' : `/${validId}`)).set('Authorization', `Bearer ${userToken()}`);
    if (method !== 'delete') call = call.send(validEvent);
    const response = await call;
    expect(response.status).toBe(403);
  });

  it.each(['patch', 'delete'] as const)('allows ADMIN to %s events', async (method) => {
    const req = request(app)[method](`/api/events/${validId}`).set('Authorization', `Bearer ${adminToken()}`);
    const response = await (method === 'patch' ? req.send({ title: 'Changed' }) : req);
    expect(response.status).toBe(method === 'patch' ? 200 : 204);
  });

  it('passes unexpected persistence errors to centralized error handling', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakeDb.find.mockRejectedValue(new Error('private database detail'));
    const response = await request(app).get('/api/events');
    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(response.text).not.toContain('private database detail');
    logError.mockRestore();
  });
});
