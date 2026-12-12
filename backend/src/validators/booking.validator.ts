import mongoose from 'mongoose';
import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/api-error';

export interface BookingCreationInput {
  eventId: string;
  quantity: number;
}

export function validateBookingCreation(request: Request, _response: Response, next: NextFunction): void {
  const body: unknown = request.body;

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'A JSON object is required.'));
    return;
  }

  const fields = body as Record<string, unknown>;
  const keys = Object.keys(fields);
  if (keys.some((key) => key !== 'eventId' && key !== 'quantity')) {
    next(new ApiError(400, 'VALIDATION_ERROR', 'The request contains an unsupported field.'));
    return;
  }

  if (typeof fields.eventId !== 'string' || !mongoose.isObjectIdOrHexString(fields.eventId)) {
    next(new ApiError(400, 'INVALID_EVENT_ID', 'Event ID is invalid.'));
    return;
  }

  if (typeof fields.quantity !== 'number' || !Number.isInteger(fields.quantity) || fields.quantity <= 0) {
    next(new ApiError(400, 'INVALID_BOOKING_QUANTITY', 'Quantity must be a positive integer.'));
    return;
  }

  request.body = { eventId: fields.eventId, quantity: fields.quantity } satisfies BookingCreationInput;
  next();
}
