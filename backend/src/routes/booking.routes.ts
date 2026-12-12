import { Router } from 'express';
import * as bookingController from '../controllers/booking.controller';
import { authenticate } from '../middleware/authenticate';
import { validateBookingCreation } from '../validators/booking.validator';

const bookingRoutes = Router();

bookingRoutes.post('/', authenticate, validateBookingCreation, bookingController.createBooking);
bookingRoutes.get('/my', authenticate, bookingController.getMyBookings);
bookingRoutes.get('/:id', authenticate, bookingController.getBookingById);
bookingRoutes.patch('/:id/cancel', authenticate, bookingController.cancelBooking);

export default bookingRoutes;
