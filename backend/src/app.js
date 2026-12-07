import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import courseRoutes from './routes/courses.js';
import { dashboardRouter, reportRouter } from './routes/reports.js';
import userRoutes from './routes/users.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.resolve(__dirname, '../../frontend/dist');

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.clientUrl }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many requests. Please try again later.' } }));
app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many login attempts. Please try again later.' } }));
app.use(express.json({ limit: '32kb' }));
app.use((req, _res, next) => {
  const invalid = value => value && typeof value === 'object' && Object.entries(value).some(([key, nested]) => key.startsWith('$') || key.includes('.') || invalid(nested));
  if (invalid(req.body) || invalid(req.query)) return next(Object.assign(new Error('Invalid request data.'), { statusCode: 400, isOperational: true }));
  next();
});

app.get('/api/health', (_req, res) => {
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ status: 'unavailable' });
  return res.json({ status: 'ok' });
});
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/reports', reportRouter);
app.use('/api/users', userRoutes);
app.use('/api', apiNotFound);

if (existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('{*splat}', (_req, res) => res.sendFile(path.join(frontendDist, 'index.html')));
} else {
  console.warn('Frontend build not found. Run "npm run start:full" to build and serve it.');
}

app.use(errorHandler);

export default app;
