import type { NextFunction, Request, Response } from 'express';
import * as eventService from '../services/event.service';
import type { EventInput, EventUpdateInput } from '../validators/event.validator';

export async function createEvent(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventService.createEvent(request.body as EventInput);
    response.status(201).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function getEvents(_request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    response.status(200).json({ events: await eventService.getEvents() });
  } catch (error) {
    next(error);
  }
}

export async function getEventById(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    response.status(200).json({ event: await eventService.getEventById(request.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function updateEvent(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    const event = await eventService.updateEvent(request.params.id, request.body as EventUpdateInput);
    response.status(200).json({ event });
  } catch (error) {
    next(error);
  }
}

export async function deleteEvent(request: Request, response: Response, next: NextFunction): Promise<void> {
  try {
    await eventService.deleteEvent(request.params.id);
    response.sendStatus(204);
  } catch (error) {
    next(error);
  }
}
