import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authenticate } from '../src/middleware/authenticate';
import { errorHandler } from '../src/middleware/error-handler';
import { authorizeRoles } from '../src/middleware/authorize';
import { UserRole } from '../src/models/user.model';

const userModel = vi.hoisted(() => ({
  findById: vi.fn(),
  select: vi.fn(),
  userId: '',
  user: null as null | { role: string },
}));

vi.mock('../src/models/user.model', () => ({
  UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
  default: { findById: userModel.findById },
}));

const jwtSecret = 'authorization-test-secret-that-is-not-a-real-credential';
const originalJwtSecret = process.env.JWT_SECRET;
const originalJwtExpiration = process.env.JWT_EXPIRES_IN;

const authorizationApp = express();
authorizationApp.get(
  '/user-only',
  authenticate,
  authorizeRoles(UserRole.USER),
  (_request, response) => response.sendStatus(204),
);
authorizationApp.get(
  '/admin-only',
  authenticate,
  authorizeRoles(UserRole.ADMIN),
  (_request, response) => response.sendStatus(204),
);
authorizationApp.get(
  '/multiple-roles',
  authenticate,
  authorizeRoles(UserRole.USER, UserRole.ADMIN),
  (_request, response) => response.sendStatus(204),
);
authorizationApp.get(
  '/without-authentication',
  authorizeRoles(UserRole.USER),
  (_request, response) => response.sendStatus(204),
);
authorizationApp.use(errorHandler);

function createToken(userId: string): string {
  return jwt.sign({ sub: userId }, jwtSecret, { expiresIn: '1h' });
}

describe('authorizeRoles middleware', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.JWT_EXPIRES_IN = '1h';
    userModel.userId = '';
    userModel.user = { role: UserRole.USER };
    userModel.findById.mockClear();
    userModel.select.mockClear();
    userModel.findById.mockImplementation((userId: string) => {
      userModel.userId = userId;
      return { select: userModel.select };
    });
    userModel.select.mockImplementation(async (field: string) => {
      if (field !== 'role') {
        throw new Error('Authorization should query only the current role.');
      }
      return userModel.user;
    });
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

  it('allows USER to access a USER-only route', async () => {
    const response = await request(authorizationApp)
      .get('/user-only')
      .set('Authorization', `Bearer ${createToken('user-1')}`);

    expect(response.status).toBe(204);
    expect(userModel.findById).toHaveBeenCalledWith('user-1');
    expect(userModel.select).toHaveBeenCalledWith('role');
  });

  it('allows ADMIN to access an ADMIN-only route', async () => {
    userModel.user = { role: UserRole.ADMIN };

    const response = await request(authorizationApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${createToken('admin-1')}`);

    expect(response.status).toBe(204);
    expect(userModel.findById).toHaveBeenCalledWith('admin-1');
  });

  it('forbids USER from an ADMIN-only route regardless of a client role header', async () => {
    const response = await request(authorizationApp)
      .get('/admin-only')
      .set('Authorization', `Bearer ${createToken('user-1')}`)
      .set('X-Role', 'ADMIN');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 401 when authenticated user context is missing', async () => {
    const response = await request(authorizationApp).get('/without-authentication');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(userModel.findById).not.toHaveBeenCalled();
  });

  it('returns 401 when the authenticated user no longer exists', async () => {
    userModel.user = null;

    const response = await request(authorizationApp)
      .get('/user-only')
      .set('Authorization', `Bearer ${createToken('deleted-user')}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('passes unexpected database errors to centralized error handling', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    userModel.select.mockRejectedValue(new Error('private database detail'));

    const response = await request(authorizationApp)
      .get('/user-only')
      .set('Authorization', `Bearer ${createToken('user-1')}`);

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
    });
    expect(logError).toHaveBeenCalledWith('Unhandled API error', expect.objectContaining({
      name: 'Error',
      message: 'private database detail',
      stack: expect.stringContaining('private database detail'),
    }));
    expect(response.text).not.toContain('private database detail');
    logError.mockRestore();
  });

  it('allows any role listed by the middleware factory', async () => {
    userModel.user = { role: UserRole.ADMIN };

    const response = await request(authorizationApp)
      .get('/multiple-roles')
      .set('Authorization', `Bearer ${createToken('admin-1')}`);

    expect(response.status).toBe(204);
  });
});
