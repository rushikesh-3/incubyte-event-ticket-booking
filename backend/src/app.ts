import express from 'express';
import { errorHandler } from './middleware/error-handler';
import authRoutes from './routes/auth.routes';
import eventRoutes from './routes/event.routes';

const app = express();

app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use(errorHandler);

export default app;
