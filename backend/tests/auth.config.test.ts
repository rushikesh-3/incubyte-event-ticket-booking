import { describe, expect, it } from 'vitest';
import { validateJwtConfiguration } from '../src/config/auth';

const validSecret = 'a-test-secret-with-at-least-32-characters';

describe('validateJwtConfiguration', () => {
  it('rejects a missing JWT_SECRET', () => {
    expect(() => validateJwtConfiguration({ JWT_EXPIRES_IN: '1h' }))
      .toThrow('JWT_SECRET is required.');
  });

  it('rejects a JWT_SECRET shorter than 32 characters without echoing it', () => {
    const shortSecret = 'short-secret';
    let errorMessage = '';

    try {
      validateJwtConfiguration({ JWT_SECRET: shortSecret, JWT_EXPIRES_IN: '1h' });
    } catch (error) {
      errorMessage = (error as Error).message;
    }

    expect(errorMessage).toContain('at least 32 characters');
    expect(errorMessage).not.toContain(shortSecret);
  });

  it('accepts a secret with at least 32 characters', () => {
    const configuration = validateJwtConfiguration({
      JWT_SECRET: validSecret,
      JWT_EXPIRES_IN: '1h',
    });

    expect(configuration.jwtSecret).toBe(validSecret);
  });

  it('rejects a missing JWT_EXPIRES_IN', () => {
    expect(() => validateJwtConfiguration({ JWT_SECRET: validSecret }))
      .toThrow('JWT_EXPIRES_IN is required.');
  });

  it.each([
    ['15m', 15 * 60],
    ['1h', 60 * 60],
    ['1d', 24 * 60 * 60],
  ])('accepts %s and converts it to JWT seconds', (value, expectedSeconds) => {
    const configuration = validateJwtConfiguration({
      JWT_SECRET: validSecret,
      JWT_EXPIRES_IN: value,
    });

    expect(configuration.jwtExpiresInSeconds).toBe(expectedSeconds);
  });

  it.each(['0m', '-1h', '1w', '1.5h', '60', '01h', ' 1h', '1h '])(
    'rejects unsupported expiration %s',
    (value) => {
      expect(() => validateJwtConfiguration({
        JWT_SECRET: validSecret,
        JWT_EXPIRES_IN: value,
      })).toThrow('JWT_EXPIRES_IN must be a positive integer followed by m, h, or d.');
    },
  );
});
