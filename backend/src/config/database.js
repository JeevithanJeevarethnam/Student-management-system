import mongoose from 'mongoose';
import { env } from './env.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';

export async function connectDatabase() {
  await mongoose.connect(env.mongoUri);
  await Promise.all([Course.createIndexes(), Enrollment.createIndexes()]);
  console.log('Connected to MongoDB.');
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
