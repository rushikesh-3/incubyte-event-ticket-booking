import express from 'express';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authenticate } from '../src/middleware/authenticate';
import { errorHandler } from '../src/middleware/error-handler';
import app from '../src/app';

const jwtSecret = 'middleware-test-secret-that-is-not-a-real-credential';
const originalJwtSecret = process.env.JWT_SECRET;
const originalJwtExpiration = process.env.JWT_EXPIRES_IN;

const protectedApp = express();
protectedApp.get('/protected', authenticate, (request, response) => {
  response.status(200).json({ userId: request.authenticatedUser?.id });
});
protectedApp.use(errorHandler);

function createToken(
  payload: string | JwtPayload,
  secret = jwtSecret,
  expiresIn: SignOptions['expiresIn'] = '1h',
) {
  return jwt.sign(payload, secret, { expiresIn });
}

describe('JWT authentication middleware', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }

    if (originalJwtExpiration === undefined) {
      delete process.env.JWT_EXPIRES_IN;
    } else {
      process.env.JWT_EXPIRES_IN = originalJwtExpiration;
    }
  });

  it.each([
    ['missing authorization header', undefined],
    ['incorrect authorization scheme', 'Basic abc.def.ghi'],
    ['empty Bearer token', 'Bearer '],
    ['malformed Bearer header', 'Bearer token extra'],
    ['malformed JWT', 'Bearer not-a-valid-jwt'],
    ['invalid signature', `Bearer ${createToken({ sub: 'user-123' }, 'a-different-secret-that-is-not-the-configured-secret')}`],
    ['expired JWT', `Bearer ${createToken({ sub: 'user-123' }, jwtSecret, -1)}`],
    ['JWT without a subject claim', `Bearer ${createToken({ role: 'USER' })}`],
  ])('rejects %s with a consistent 401 response', async (_caseName, authorization) => {
    const testRequest = request(protectedApp).get('/protected');
    if (authorization !== undefined) {
      testRequest.set('Authorization', authorization);
    }

    const response = await testRequest;

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
    });
  });

  it('attaches the verified subject as the authenticated request user', async () => {
    const token = createToken({ sub: 'user-123' });

    const response = await request(protectedApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ userId: 'user-123' });
  });

  it('rejects an unauthenticated request to the protected test endpoint', async () => {
    const response = await request(protectedApp).get('/protected');

    expect(response.status).toBe(401);
  });

  it('leaves registration and login routes public', async () => {
    const [registration, login] = await Promise.all([
      request(app).post('/api/auth/register').send({}),
      request(app).post('/api/auth/login').send({}),
    ]);

    expect(registration.status).toBe(400);
    expect(login.status).toBe(400);
    expect(registration.status).not.toBe(401);
    expect(login.status).not.toBe(401);
  });
});
