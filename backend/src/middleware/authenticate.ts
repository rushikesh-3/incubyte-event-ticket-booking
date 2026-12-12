import type { NextFunction, Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { validateJwtConfiguration } from '../config/auth';
import { ApiError } from '../utils/api-error';

function unauthorizedError(): ApiError {
  return new ApiError(401, 'UNAUTHORIZED', 'Authentication required.');
}

export function authenticate(request: Request, _response: Response, next: NextFunction): void {
  const authorization = request.get('authorization');
  const bearerMatch = authorization ? /^Bearer ([^\s]+)$/i.exec(authorization) : null;

  if (!bearerMatch) {
    next(unauthorizedError());
    return;
  }

  let secret: string;
  try {
    secret = validateJwtConfiguration().jwtSecret;
  } catch {
    next(new ApiError(500, 'AUTH_CONFIGURATION_ERROR', 'Authentication is not configured.'));
    return;
  }

  let payload: string | JwtPayload;
  try {
    payload = jwt.verify(bearerMatch[1], secret);
  } catch {
    next(unauthorizedError());
    return;
  }

  if (typeof payload !== 'object' || payload === null || typeof payload.sub !== 'string' || !payload.sub.trim()) {
    next(unauthorizedError());
    return;
  }

  request.authenticatedUser = { id: payload.sub };
  next();
}
