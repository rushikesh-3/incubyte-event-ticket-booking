import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/api-error';

export interface EventInput {
  title: string;
  description: string;
  venue: string;
  eventDate: Date;
  ticketPrice: number;
  totalSeats: number;
}

export type EventUpdateInput = Partial<EventInput>;

const allowedFields = ['title', 'description', 'venue', 'eventDate', 'ticketPrice', 'totalSeats'] as const;
const requiredFields = ['title', 'description', 'venue', 'eventDate', 'ticketPrice', 'totalSeats'] as const;

function validationError(message: string): ApiError {
  return new ApiError(400, 'VALIDATION_ERROR', message);
}

function validateFields(body: unknown, requireAll: boolean): EventUpdateInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw validationError('A JSON object is required.');
  }

  const input = body as Record<string, unknown>;
  const keys = Object.keys(input);
  if (keys.some((key) => !(allowedFields as readonly string[]).includes(key))) {
    throw validationError('The request contains an unsupported field.');
  }
  if (keys.length === 0) throw validationError('At least one event field is required.');
  if (requireAll && requiredFields.some((field) => !(field in input))) {
    throw validationError('All event fields are required.');
  }

  const validated: EventUpdateInput = {};
  for (const field of ['title', 'description', 'venue'] as const) {
    if (field in input) {
      const value = input[field];
      if (typeof value !== 'string' || value.trim().length === 0) {
        throw validationError(`${field} must be a non-empty string.`);
      }
      validated[field] = value.trim();
    }
  }

  if ('eventDate' in input) {
    const value = input.eventDate;
    if (typeof value !== 'string' || value.trim() === '' || Number.isNaN(Date.parse(value))) {
      throw validationError('eventDate must be a valid date.');
    }
    const eventDate = new Date(value);
    if (eventDate.getTime() <= Date.now()) throw validationError('eventDate must be in the future.');
    validated.eventDate = eventDate;
  }

  if ('ticketPrice' in input) {
    if (typeof input.ticketPrice !== 'number' || !Number.isFinite(input.ticketPrice) || input.ticketPrice < 0) {
      throw validationError('ticketPrice must be a non-negative number.');
    }
    validated.ticketPrice = input.ticketPrice;
  }

  if ('totalSeats' in input) {
    if (typeof input.totalSeats !== 'number' || !Number.isInteger(input.totalSeats) || input.totalSeats <= 0) {
      throw validationError('totalSeats must be a positive integer.');
    }
    validated.totalSeats = input.totalSeats;
  }

  return validated;
}

export function validateEventCreation(request: Request, _response: Response, next: NextFunction): void {
  try {
    request.body = validateFields(request.body, true) as EventInput;
    next();
  } catch (error) {
    next(error);
  }
}

export function validateEventUpdate(request: Request, _response: Response, next: NextFunction): void {
  try {
    request.body = validateFields(request.body, false);
    next();
  } catch (error) {
    next(error);
  }
}
