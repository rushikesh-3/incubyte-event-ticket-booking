import mongoose, { Schema } from 'mongoose';

export enum BookingStatus {
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

export interface BookingDocument {
  user: mongoose.Types.ObjectId;
  event: mongoose.Types.ObjectId;
  quantity: number;
  totalAmount: number;
  status: BookingStatus;
}

const bookingSchema = new Schema<BookingDocument>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: Object.values(BookingStatus), default: BookingStatus.CONFIRMED, required: true },
  },
  { timestamps: true },
);

bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ event: 1, status: 1 });

const Booking = mongoose.models.Booking || mongoose.model<BookingDocument>('Booking', bookingSchema);

export default Booking;
