import mongoose from 'mongoose';
import { departments } from './Student.js';

const schema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  department: { type: String, required: true, enum: departments },
  lecturer: { type: String, required: true, trim: true },
  credits: { type: Number, required: true, min: 1 },
  semester: { type: String, required: true, trim: true },
  capacity: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  enrolledCount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });
export default mongoose.model('Course', schema);
