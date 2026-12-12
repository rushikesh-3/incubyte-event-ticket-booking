import type { NextFunction, Request, Response } from 'express';
import * as bookingService from '../services/booking.service';
import type { BookingCreationInput } from '../validators/booking.validator';

export async function createBooking(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await bookingService.createBooking(
      request.authenticatedUser!.id,
      (request.body as BookingCreationInput).eventId,
      (request.body as BookingCreationInput).quantity,
    );
    response.status(201).json({ booking });
  } catch (error) {
    next(error);
  }
}

export async function getMyBookings(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const bookings = await bookingService.getMyBookings(request.authenticatedUser!.id);
    response.status(200).json({ bookings });
  } catch (error) {
    next(error);
  }
}

export async function getBookingById(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await bookingService.getBookingById(request.params.id, request.authenticatedUser!.id);
    response.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}

export async function cancelBooking(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const booking = await bookingService.cancelBooking(request.params.id, request.authenticatedUser!.id);
    response.status(200).json({ booking });
  } catch (error) {
    next(error);
  }
}
