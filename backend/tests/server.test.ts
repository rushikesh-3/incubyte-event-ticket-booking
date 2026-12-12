import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const startupMocks = vi.hoisted(() => ({
  connectDatabase: vi.fn().mockResolvedValue(undefined),
  listen: vi.fn(),
}));

vi.mock('../src/config/database', () => ({ connectDatabase: startupMocks.connectDatabase }));
vi.mock('../src/app', () => ({ default: { listen: startupMocks.listen } }));

import { startServer } from '../src/server';

const originalJwtSecret = process.env.JWT_SECRET;
const originalJwtExpiration = process.env.JWT_EXPIRES_IN;

describe('server startup', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'a-test-secret-with-at-least-32-characters';
    process.env.JWT_EXPIRES_IN = '1h';
    startupMocks.connectDatabase.mockClear();
    startupMocks.listen.mockClear();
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

  it('rejects invalid JWT configuration before connecting or listening', async () => {
    process.env.JWT_SECRET = 'too-short';

    await expect(startServer()).rejects.toThrow('JWT_SECRET must contain at least 32 characters.');

    expect(startupMocks.connectDatabase).not.toHaveBeenCalled();
    expect(startupMocks.listen).not.toHaveBeenCalled();
  });

  it('waits for the database connection before opening the HTTP listener', async () => {
    let resolveDatabaseConnection: (() => void) | undefined;
    startupMocks.connectDatabase.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveDatabaseConnection = resolve;
    }));

    const startup = startServer();
    await vi.waitFor(() => expect(startupMocks.connectDatabase).toHaveBeenCalledOnce());

    expect(startupMocks.listen).not.toHaveBeenCalled();
    resolveDatabaseConnection?.();
    await startup;

    expect(startupMocks.listen).toHaveBeenCalledOnce();
  });
});
