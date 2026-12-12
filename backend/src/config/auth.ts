export class JwtConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'JwtConfigurationError';
  }
}

export interface JwtConfiguration {
  jwtSecret: string;
  jwtExpiresInSeconds: number;
}

interface JwtEnvironment {
  JWT_SECRET?: string;
  JWT_EXPIRES_IN?: string;
}

const durationUnitsInSeconds = {
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
} as const;

export function validateJwtConfiguration(
  environment: JwtEnvironment = process.env,
): JwtConfiguration {
  const jwtSecret = environment.JWT_SECRET;
  if (!jwtSecret) {
    throw new JwtConfigurationError('JWT_SECRET is required.');
  }
  if (jwtSecret.trim().length === 0 || jwtSecret.length < 32) {
    throw new JwtConfigurationError('JWT_SECRET must contain at least 32 characters.');
  }

  const jwtExpiresIn = environment.JWT_EXPIRES_IN;
  if (!jwtExpiresIn) {
    throw new JwtConfigurationError('JWT_EXPIRES_IN is required.');
  }

  const match = /^([1-9]\d*)(m|h|d)$/.exec(jwtExpiresIn);
  if (!match) {
    throw new JwtConfigurationError(
      'JWT_EXPIRES_IN must be a positive integer followed by m, h, or d.',
    );
  }

  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof durationUnitsInSeconds;
  const jwtExpiresInSeconds = amount * durationUnitsInSeconds[unit];

  if (!Number.isSafeInteger(jwtExpiresInSeconds)) {
    throw new JwtConfigurationError('JWT_EXPIRES_IN is outside the supported duration range.');
  }

  return { jwtSecret, jwtExpiresInSeconds };
}
