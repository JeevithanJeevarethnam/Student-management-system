import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Student from '../models/Student.js';
import Enrollment from '../models/Enrollment.js';
import AppError from '../utils/AppError.js';

export async function transaction(work) {
  const session = await mongoose.startSession();
  try { let result; await session.withTransaction(async () => { result = await work(session); }); return result; }
  finally { await session.endSession(); }
}
export async function getCourse(id) {
  const course = await Course.findById(id);
  if (!course) throw new AppError('Course not found.', 404);
  return course;
}
export async function listCourses({ search, department, semester }) {
  const filter = {};
  if (department) filter.department = department;
  if (semester) filter.semester = semester;
  if (search?.trim()) {
    const value = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: value, $options: 'i' } }, { code: { $regex: value, $options: 'i' } }];
  }
  const courses = await Course.find(filter).sort({ name: 1 });
  return { courses, total: courses.length };
}
export async function saveCourse(data, id) {
  try {
    if (!id) return await Course.create(data);
    const filter = { _id: id };
    if (data.capacity !== undefined) filter.enrolledCount = { $lte: data.capacity };
    const course = await Course.findOneAndUpdate(filter, data, { new: true, runValidators: true });
    if (!course) { await getCourse(id); throw new AppError('Capacity cannot be below current enrollment.', 409); }
    return course;
  } catch (error) { if (error.code === 11000) throw new AppError('Course code already exists.', 409); throw error; }
}
export async function deleteCourse(id) {
  return transaction(async session => {
    const course = await Course.findByIdAndDelete(id, { session });
    if (!course) throw new AppError('Course not found.', 404);
    await Enrollment.deleteMany({ course: id }, { session });
  });
}
export async function enroll(courseId, studentId) {
  try { return await transaction(async session => {
    const student = await Student.findByIdAndUpdate(studentId, { $inc: { enrollmentRevision: 1 } }, { new: true, session });
    if (!student) throw new AppError('Student not found.', 404);
    const course = await Course.findOneAndUpdate({ _id: courseId, status: 'Active', $expr: { $lt: ['$enrolledCount', '$capacity'] } }, { $inc: { enrolledCount: 1 } }, { new: true, session });
    if (!course) {
      const existing = await Course.findById(courseId).session(session);
      if (!existing) throw new AppError('Course not found.', 404);
      throw new AppError('Course is inactive or full.', 409);
    }
    const [enrollment] = await Enrollment.create([{ student: studentId, course: courseId }], { session });
    return enrollment;
  }); } catch (error) { if (error.code === 11000) throw new AppError('Student is already enrolled.', 409); throw error; }
}
export async function unenroll(courseId, studentId) {
  return transaction(async session => {
    const student = await Student.findByIdAndUpdate(studentId, { $inc: { enrollmentRevision: 1 } }, { session });
    if (!student) throw new AppError('Student not found.', 404);
    const course = await Course.findByIdAndUpdate(courseId, { $inc: { enrolledCount: -1 } }, { session });
    if (!course) throw new AppError('Course not found.', 404);
    const enrollment = await Enrollment.findOneAndDelete({ student: studentId, course: courseId }, { session });
    if (!enrollment) throw new AppError('Enrollment not found.', 404);
    return enrollment.id;
  });
}
export async function courseStudents(id) { await getCourse(id); return Enrollment.find({ course: id }).populate('student', '-enrollmentRevision'); }
export async function studentCourses(id) { if (!(await Student.exists({ _id: id }))) throw new AppError('Student not found.', 404); return Enrollment.find({ student: id }).populate('course'); }
