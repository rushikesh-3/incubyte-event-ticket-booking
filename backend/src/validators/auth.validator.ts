import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/api-error';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function validateRegistration(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  const body: unknown = request.body;

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'A JSON object is required.'));
    return;
  }

  const fields = body as Record<string, unknown>;
  const { name, email, password } = fields;

  if (typeof name !== 'string' || name.trim().length === 0) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Name is required.'));
    return;
  }

  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'A valid email address is required.'));
    return;
  }

  if (typeof password !== 'string' || password.length < 8) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Password must contain at least 8 characters.'));
    return;
  }

  request.body = { name: name.trim(), email, password } satisfies RegistrationInput;
  next();
}

export function validateLogin(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  const body: unknown = request.body;

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'A JSON object is required.'));
    return;
  }

  const fields = body as Record<string, unknown>;
  const { email, password } = fields;

  if (typeof email !== 'string' || !emailPattern.test(email.trim())) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'A valid email address is required.'));
    return;
  }

  if (typeof password !== 'string' || password.length === 0) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'Password is required.'));
    return;
  }

  request.body = { email, password } satisfies LoginInput;
  next();
}
