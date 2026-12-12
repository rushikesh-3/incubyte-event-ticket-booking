import { describe, expect, it } from 'vitest';
import User, { UserRole } from '../src/models/user.model';

describe('User model schema', () => {
  it('requires a name and email', () => {
    expect(User.schema.path('name').options.required).toBe(true);
    expect(User.schema.path('email').options.required).toBe(true);
  });

  it('normalizes and uniquely indexes email addresses', () => {
    const emailPath = User.schema.path('email');

    expect(emailPath.options.lowercase).toBe(true);
    expect(emailPath.options.trim).toBe(true);
    expect(emailPath.options.unique).toBe(true);
  });

  it('hides password hashes from normal queries and defaults new users to USER', () => {
    expect(User.schema.path('password').options.select).toBe(false);
    expect(User.schema.path('role').options.default).toBe(UserRole.USER);
    expect(User.schema.path('role').options.enum).toContain(UserRole.ADMIN);
  });
});
