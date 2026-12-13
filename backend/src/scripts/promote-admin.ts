import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { resolve } from 'node:path';
import { connectDatabase } from '../config/database';
import User, { UserRole } from '../models/user.model';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function promoteUserToAdmin(emailInput: string): Promise<void> {
  const email = emailInput.trim().toLowerCase();
  if (!emailPattern.test(email)) {
    throw new Error('A valid email address is required.');
  }

  try {
    await connectDatabase();
    const result = await User.updateOne(
      { email },
      { $set: { role: UserRole.ADMIN } },
      { runValidators: true },
    );

    if (result.matchedCount === 0) {
      throw new Error('No registered user was found for that email address.');
    }
  } finally {
    await mongoose.disconnect();
  }
}

function getSafeFailureMessage(error: unknown): string {
  if (error instanceof Error && [
    'A valid email address is required.',
    'No registered user was found for that email address.',
    'MONGODB_URI is required',
    'Failed to connect to MongoDB. Check MONGODB_URI and database availability.',
  ].includes(error.message)) {
    return error.message;
  }
  return 'A database error prevented the admin promotion.';
}

async function main(): Promise<void> {
  dotenv.config({ path: resolve(__dirname, '../../../.env') });

  const email = process.argv[2];
  if (!email) {
    console.error('Usage: npm run promote-admin --workspace backend -- <email>');
    process.exitCode = 1;
    return;
  }

  try {
    await promoteUserToAdmin(email);
    console.log('The registered user was promoted to ADMIN.');
  } catch (error) {
    console.error(`Admin promotion failed: ${getSafeFailureMessage(error)}`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  void main();
}
