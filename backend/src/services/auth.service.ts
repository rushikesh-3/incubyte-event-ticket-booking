import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { JwtConfigurationError, validateJwtConfiguration } from '../config/auth';
import User, { UserRole } from '../models/user.model';
import { ApiError } from '../utils/api-error';
import type { LoginInput, RegistrationInput } from '../validators/auth.validator';

const passwordWorkFactor = 12;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResult {
  token: string;
  user: PublicUser;
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

export async function registerUser(input: RegistrationInput): Promise<PublicUser> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'A user with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, passwordWorkFactor);

  try {
    const user = await User.create({
      name,
      email,
      password: passwordHash,
      role: UserRole.USER,
    });

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'A user with this email already exists.');
    }

    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  let jwtConfiguration: ReturnType<typeof validateJwtConfiguration>;

  try {
    jwtConfiguration = validateJwtConfiguration();
  } catch (error) {
    if (error instanceof JwtConfigurationError) {
      throw new ApiError(500, 'AUTH_CONFIGURATION_ERROR', 'Authentication is not configured.');
    }
    throw error;
  }

  const email = input.email.trim().toLowerCase();
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const token = jwt.sign({}, jwtConfiguration.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: jwtConfiguration.jwtExpiresInSeconds,
  });

  return {
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}
