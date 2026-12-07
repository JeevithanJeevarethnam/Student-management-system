import mongoose from 'mongoose';

export const departments = ['Computer Science', 'Information Technology', 'Electrical Engineering', 'Mechanical Engineering', 'Business Administration'];
const schema = new mongoose.Schema({
  studentId: { type: String, required: true, trim: true, unique: true },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  department: { type: String, required: true, enum: departments },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  enrollmentDate: { type: Date, required: true },
  enrollmentRevision: { type: Number, default: 0, select: false },
}, { timestamps: true });

export default mongoose.model('Student', schema);
