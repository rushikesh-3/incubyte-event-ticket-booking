import mongoose, { Schema } from 'mongoose';

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
}

interface UserDocument {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      match: emailPattern,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(UserRole), default: UserRole.USER, required: true },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);

export default User;
