import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  enrollmentDate: { type: Date, default: Date.now, required: true },
  status: { type: String, enum: ['Enrolled'], default: 'Enrolled', required: true },
}, { timestamps: true });
schema.index({ student: 1, course: 1 }, { unique: true });
export default mongoose.model('Enrollment', schema);
