import mongoose from 'mongoose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectDatabase } from '../src/config/database';

vi.mock('mongoose', () => ({
  default: { connect: vi.fn() },
}));

const mockedConnect = vi.mocked(mongoose.connect);
const originalMongoUri = process.env.MONGODB_URI;

describe('connectDatabase', () => {
  beforeEach(() => {
    delete process.env.MONGODB_URI;
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalMongoUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalMongoUri;
    }
  });

  it('requires a MongoDB connection string', async () => {
    await expect(connectDatabase()).rejects.toThrow('MONGODB_URI is required');
    expect(mockedConnect).not.toHaveBeenCalled();
  });

  it('connects with the configured MongoDB URI', async () => {
    const connectionString = 'mongodb://localhost:27017/event-booking-test';
    process.env.MONGODB_URI = connectionString;
    mockedConnect.mockResolvedValue({} as Awaited<ReturnType<typeof mongoose.connect>>);

    await connectDatabase();

    expect(mockedConnect).toHaveBeenCalledWith(connectionString);
  });

  it('reports a safe error when Mongoose connection fails', async () => {
    const connectionString = 'mongodb://user:password@localhost:27017/event-booking-test';
    process.env.MONGODB_URI = connectionString;
    mockedConnect.mockRejectedValue(new Error(`Connection failed for ${connectionString}`));

    const connectionAttempt = connectDatabase();

    await expect(connectionAttempt).rejects.toThrow('Failed to connect to MongoDB');
    await expect(connectionAttempt).rejects.not.toThrow('password');
  });
});
