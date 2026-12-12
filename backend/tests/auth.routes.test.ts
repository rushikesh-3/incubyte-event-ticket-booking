import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app';

const fakeDatabase = vi.hoisted(() => ({
  users: [] as Array<{
    _id: string;
    name: string;
    email: string;
    password: string;
    role: string;
  }>,
  findOne: vi.fn(),
  create: vi.fn(),
}));

vi.mock('../src/models/user.model', () => ({
  UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
  default: {
    findOne: fakeDatabase.findOne,
    create: fakeDatabase.create,
  },
}));

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    fakeDatabase.users.length = 0;
    fakeDatabase.findOne.mockClear();
    fakeDatabase.create.mockClear();
    fakeDatabase.findOne.mockImplementation(async ({ email }: { email: string }) =>
      fakeDatabase.users.find((user) => user.email === email) ?? null,
    );
    fakeDatabase.create.mockImplementation(async (input: Omit<(typeof fakeDatabase.users)[number], '_id'>) => {
      if (fakeDatabase.users.some((user) => user.email === input.email)) {
        throw Object.assign(new Error('duplicate email index'), { code: 11000 });
      }

      const user = { _id: `user-${fakeDatabase.users.length + 1}`, ...input };
      fakeDatabase.users.push(user);
      return user;
    });
  });

  it('creates a user and returns safe details with HTTP 201', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      message: 'User registered successfully',
      user: { id: 'user-1', name: 'Ada Lovelace', email: 'ada@example.com', role: 'USER' },
    });
  });

  it('rejects a missing name', async () => {
    const response = await request(app).post('/api/auth/register').send({
      email: 'ada@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(fakeDatabase.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid email', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'not-an-email',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a missing password', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a password shorter than eight characters', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'short7',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects fields with invalid types', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 42,
      email: 'ada@example.com',
      password: ['not', 'a', 'string'],
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns HTTP 409 when the email already exists', async () => {
    fakeDatabase.users.push({
      _id: 'existing-user',
      name: 'Existing User',
      email: 'ada@example.com',
      password: 'already-hashed',
      role: 'USER',
    });

    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('normalizes the email before storing it', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: '  Ada@Example.COM  ',
      password: 'correct horse battery staple',
    });

    expect(response.status).toBe(201);
    expect(fakeDatabase.users[0].email).toBe('ada@example.com');
  });

  it('stores a bcrypt hash instead of the submitted password', async () => {
    const password = 'correct horse battery staple';

    await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password,
    });

    const storedPassword = fakeDatabase.users[0].password;
    expect(storedPassword).not.toBe(password);
    expect(await bcrypt.compare(password, storedPassword)).toBe(true);
  });

  it('does not allow a public request to assign ADMIN', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery staple',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(fakeDatabase.users[0].role).toBe('USER');
    expect(response.body.user.role).toBe('USER');
  });

  it('never returns the password or password hash', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery staple',
    });

    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(response.text).not.toContain(fakeDatabase.users[0].password);
  });

  it('creates only one account for concurrent requests with the same email', async () => {
    const payload = {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery staple',
    };

    const responses = await Promise.all([
      request(app).post('/api/auth/register').send(payload),
      request(app).post('/api/auth/register').send(payload),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(fakeDatabase.users.filter((user) => user.email === payload.email)).toHaveLength(1);
  });
});
