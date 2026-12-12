import { Router } from 'express';
import * as eventController from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { authorizeRoles } from '../middleware/authorize';
import { UserRole } from '../models/user.model';
import { validateEventCreation, validateEventUpdate } from '../validators/event.validator';

const eventRoutes = Router();

eventRoutes.get('/', eventController.getEvents);
eventRoutes.get('/:id', eventController.getEventById);
eventRoutes.post('/', authenticate, authorizeRoles(UserRole.ADMIN), validateEventCreation, eventController.createEvent);
eventRoutes.patch('/:id', authenticate, authorizeRoles(UserRole.ADMIN), validateEventUpdate, eventController.updateEvent);
eventRoutes.delete('/:id', authenticate, authorizeRoles(UserRole.ADMIN), eventController.deleteEvent);

export default eventRoutes;
