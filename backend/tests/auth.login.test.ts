import bcrypt from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';

const userQuery = vi.hoisted(() => ({
  findOne: vi.fn(),
  select: vi.fn(),
  email: '',
}));

vi.mock('../src/models/user.model', () => ({
  UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
  default: { findOne: userQuery.findOne },
}));

const password = 'correct password';
const jwtSecret = 'test-only-jwt-secret-that-is-never-used-in-production';
const jwtExpiration = '45m';
const originalJwtSecret = process.env.JWT_SECRET;
const originalJwtExpiration = process.env.JWT_EXPIRES_IN;
let passwordHash: string;

const user = {
  _id: { toString: () => 'user-123' },
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  role: 'USER',
  password: '',
};

describe('POST /api/auth/login', () => {
  beforeAll(async () => {
    passwordHash = await bcrypt.hash(password, 4);
    user.password = passwordHash;
  });

  beforeEach(() => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.JWT_EXPIRES_IN = jwtExpiration;
    userQuery.email = '';
    userQuery.findOne.mockClear();
    userQuery.select.mockClear();
    userQuery.findOne.mockImplementation(({ email }: { email: string }) => {
      userQuery.email = email;
      return { select: userQuery.select };
    });
    userQuery.select.mockImplementation(async (selection: string) => {
      if (selection !== '+password') {
        throw new Error('The login query must explicitly select the password hash.');
      }
      return userQuery.email === user.email ? user : null;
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

  it('logs in with the correct password and explicitly selects the hidden hash', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password,
    });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: 'user-123',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'USER',
    });
    expect(userQuery.findOne).toHaveBeenCalledWith({ email: user.email });
    expect(userQuery.select).toHaveBeenCalledWith('+password');
  });

  it('returns the same unauthorized response for an incorrect password and unknown email', async () => {
    const incorrectPassword = await request(app).post('/api/auth/login').send({
      email: user.email,
      password: 'incorrect password',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'unknown@example.com',
      password,
    });

    expect(incorrectPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(incorrectPassword.status);
    expect(unknownEmail.body).toEqual(incorrectPassword.body);
    expect(incorrectPassword.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    });
  });

  it('does not include a password or password hash in the response', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password,
    });

    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.text).not.toContain(passwordHash);
    expect(response.text).not.toContain(password);
  });

  it('returns a JWT with the user id as sub and the configured expiration', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: user.email,
      password,
    });
    const claims = jwt.verify(response.body.token, jwtSecret) as JwtPayload;

    expect(claims.sub).toBe('user-123');
    expect(claims.exp! - claims.iat!).toBe(45 * 60);
  });
});
