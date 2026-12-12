import mongoose from 'mongoose';

export async function connectDatabase(): Promise<void> {
  const connectionString = process.env.MONGODB_URI;

  if (!connectionString) {
    throw new Error('MONGODB_URI is required');
  }

  try {
    await mongoose.connect(connectionString);
  } catch {
    throw new Error('Failed to connect to MongoDB. Check MONGODB_URI and database availability.');
  }
}
