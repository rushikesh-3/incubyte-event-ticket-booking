import dotenv from 'dotenv';
import { resolve } from 'node:path';
import app from './app';
import { JwtConfigurationError, validateJwtConfiguration } from './config/auth';
import { connectDatabase } from './config/database';

export async function startServer(): Promise<void> {
  validateJwtConfiguration();
  await connectDatabase();

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`API server listening on port ${port}`);
  });
}

async function startFromEnvironment(): Promise<void> {
  dotenv.config({ path: resolve(__dirname, '../../.env') });
  await startServer();
}

if (require.main === module) {
  void startFromEnvironment().catch((error: unknown) => {
    const message = error instanceof JwtConfigurationError
      ? error.message
      : error instanceof Error && error.message === 'MONGODB_URI is required'
        ? error.message
        : 'API startup failed because the MongoDB connection could not be established.';

    console.error(message);
    process.exitCode = 1;
  });
}
