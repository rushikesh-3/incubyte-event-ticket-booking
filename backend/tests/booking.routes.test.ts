import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app';

describe('booking authentication routes', () => {
  it.each([
    ['POST', '/api/bookings'],
    ['GET', '/api/bookings/my'],
    ['GET', '/api/bookings/507f1f77bcf86cd799439011'],
    ['PATCH', '/api/bookings/507f1f77bcf86cd799439011/cancel'],
  ])('requires authentication for %s %s', async (method, path) => {
    const response = await request(app)[method.toLowerCase()](path);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
