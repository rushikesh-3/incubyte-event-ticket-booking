import mongoose, { Schema } from 'mongoose';

export interface EventDocument {
  title: string;
  description: string;
  venue: string;
  eventDate: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

const eventSchema = new Schema<EventDocument>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    eventDate: { type: Date, required: true },
    ticketPrice: { type: Number, required: true, min: 0 },
    totalSeats: { type: Number, required: true, min: 1, validate: Number.isInteger },
    availableSeats: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { timestamps: true },
);

const Event = mongoose.models.Event || mongoose.model<EventDocument>('Event', eventSchema);

export default Event;
