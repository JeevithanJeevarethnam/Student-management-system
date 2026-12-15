import mongoose from 'mongoose';
import { departments } from '../models/Student.js';
import AppError from '../utils/AppError.js';

export function validateId(id) {
  if (!/^[a-f\d]{24}$/i.test(id) || !mongoose.isValidObjectId(id)) throw new AppError('Invalid student ID.', 400);
}

export function validateStudent(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('Invalid student details.', 400);
  const result = {};
  for (const field of ['name', 'email', 'department', 'studentId', 'status', 'enrollmentDate']) {
    if (body[field] === undefined) {
      if (!partial && ['name', 'email', 'department'].includes(field)) throw new AppError(`${field} is required.`, 400);
      continue;
    }
    if (typeof body[field] !== 'string') throw new AppError(`Invalid ${field}.`, 400);
    const value = body[field].trim();
    if (field === 'studentId' && !value) continue;
    if (field === 'enrollmentDate' && !value && !partial) continue;
    if (!value || value.length > 254) throw new AppError(`Invalid ${field}.`, 400);
    result[field] = value;
  }
  if (result.name && result.name.length > 100) throw new AppError('Name is too long.', 400);
  if (result.studentId && result.studentId.length > 100) throw new AppError('Student ID is too long.', 400);
  if (result.email) {
    result.email = result.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.email)) throw new AppError('Invalid email.', 400);
  }
  if (result.department && !departments.includes(result.department)) throw new AppError('Invalid department.', 400);
  if (result.status && !['Active', 'Inactive'].includes(result.status)) throw new AppError('Invalid status.', 400);
  if (result.enrollmentDate) {
    const date = new Date(`${result.enrollmentDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(result.enrollmentDate) || Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== result.enrollmentDate) throw new AppError('Invalid enrollment date.', 400);
    result.enrollmentDate = date;
  }
  if (!partial && !result.enrollmentDate) result.enrollmentDate = new Date(new Date().toISOString().slice(0, 10));
  if (partial && !Object.keys(result).length) throw new AppError('No student details provided.', 400);
  return result;
}

export function validateFilters(query) {
  if ((query.search !== undefined && typeof query.search !== 'string') || (query.department !== undefined && typeof query.department !== 'string')) throw new AppError('Invalid search or department.', 400);
  const search = (query.search || '').trim();
  const department = (query.department || '').trim();
  if (search.length > 100 || (department && !departments.includes(department))) throw new AppError('Invalid search or department.', 400);
  return { search, department };
}
