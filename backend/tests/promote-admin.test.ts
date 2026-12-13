import mongoose from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { connectDatabase, updateOne } = vi.hoisted(() => ({
  connectDatabase: vi.fn(),
  updateOne: vi.fn(),
}));

vi.mock('../src/config/database', () => ({ connectDatabase }));
vi.mock('../src/models/user.model', () => ({
  default: { updateOne },
  UserRole: { USER: 'USER', ADMIN: 'ADMIN' },
}));

import { promoteUserToAdmin } from '../src/scripts/promote-admin';

describe('promoteUserToAdmin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    connectDatabase.mockResolvedValue(undefined);
    updateOne.mockResolvedValue({ matchedCount: 1 });
    vi.spyOn(mongoose, 'disconnect').mockResolvedValue(undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('connects, normalizes the email, and updates only the role to ADMIN', async () => {
    await promoteUserToAdmin('  Admin@Example.COM  ');

    expect(connectDatabase).toHaveBeenCalledOnce();
    expect(updateOne).toHaveBeenCalledWith(
      { email: 'admin@example.com' },
      { $set: { role: 'ADMIN' } },
      { runValidators: true },
    );
    expect(mongoose.disconnect).toHaveBeenCalledOnce();
  });

  it('reports when no registered user matches the email', async () => {
    updateOne.mockResolvedValue({ matchedCount: 0 });
    await expect(promoteUserToAdmin('missing@example.com')).rejects.toThrow(/no registered user/i);
    expect(mongoose.disconnect).toHaveBeenCalledOnce();
  });

  it('rejects malformed email input before connecting', async () => {
    await expect(promoteUserToAdmin('not-an-email')).rejects.toThrow(/valid email/i);
    expect(connectDatabase).not.toHaveBeenCalled();
    expect(updateOne).not.toHaveBeenCalled();
    expect(mongoose.disconnect).not.toHaveBeenCalled();
  });

  it('closes the connection and propagates database update errors', async () => {
    updateOne.mockRejectedValue(new Error('database unavailable'));
    await expect(promoteUserToAdmin('admin@example.com')).rejects.toThrow('database unavailable');
    expect(mongoose.disconnect).toHaveBeenCalledOnce();
  });

  it('closes the connection if connecting fails', async () => {
    connectDatabase.mockRejectedValue(new Error('safe connection error'));
    await expect(promoteUserToAdmin('admin@example.com')).rejects.toThrow('safe connection error');
    expect(updateOne).not.toHaveBeenCalled();
    expect(mongoose.disconnect).toHaveBeenCalledOnce();
  });
});
