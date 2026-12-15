import { randomUUID } from 'node:crypto';
import Student from '../models/Student.js';
import AppError from '../utils/AppError.js';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import { transaction } from './courseService.js';

export function serialize(student) {
  return { id: student._id.toString(), studentId: student.studentId, name: student.name, email: student.email, department: student.department, status: student.status, enrollmentDate: student.enrollmentDate.toISOString().slice(0, 10), createdAt: student.createdAt, updatedAt: student.updatedAt };
}

export async function listStudents({ search, department }) {
  const query = {};
  if (department) query.department = department;
  if (search) {
    const literal = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = ['name', 'studentId', 'email', 'department'].map(field => ({ [field]: { $regex: literal, $options: 'i' } }));
  }
  const students = await Student.find(query).sort({ createdAt: -1, _id: -1 });
  return { students: students.map(serialize), total: students.length };
}

export async function findStudent(id) {
  const student = await Student.findById(id);
  if (!student) throw new AppError('Student not found.', 404);
  return student;
}

export async function saveStudent(data, id) {
  try {
    if (id) {
      const student = await Student.findByIdAndUpdate(id, data, { new: true, runValidators: true });
      if (!student) throw new AppError('Student not found.', 404);
      return student;
    }
    return await Student.create({ ...data, studentId: data.studentId || `STU-${randomUUID()}` });
  } catch (error) {
    if (error.code === 11000) throw new AppError(`Student ${Object.keys(error.keyPattern || {})[0] || 'record'} already exists.`, 409);
    throw error;
  }
}

export async function deleteStudent(id) {
  await transaction(async session => {
    if (!(await Student.findByIdAndDelete(id, { session }))) throw new AppError('Student not found.', 404);
    const enrollments = await Enrollment.find({ student: id }).session(session);
    for (const enrollment of enrollments) await Course.updateOne({ _id: enrollment.course }, { $inc: { enrolledCount: -1 } }, { session });
    await Enrollment.deleteMany({ student: id }, { session });
  });
}
