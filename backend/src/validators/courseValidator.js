import { departments } from '../models/Student.js';
import { validateId } from './studentValidator.js';
import AppError from '../utils/AppError.js';

export { validateId };
export function validateCourse(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AppError('Invalid course data.', 400);
  const fields = ['code', 'name', 'description', 'department', 'lecturer', 'credits', 'semester', 'capacity', 'status'];
  if (Object.keys(body).some(key => !fields.includes(key))) throw new AppError('Unknown course field.', 400);
  const data = {};
  for (const field of fields) {
    const value = body[field];
    if (value === undefined) {
      if (!partial && field !== 'status') throw new AppError(`${field} is required.`, 400);
      continue;
    }
    if (['credits', 'capacity'].includes(field)) {
      if (!Number.isSafeInteger(value) || value < 1 || value > 100000) throw new AppError(`Invalid ${field}.`, 400);
      data[field] = value;
    } else {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > (field === 'description' ? 2000 : 150)) throw new AppError(`Invalid ${field}.`, 400);
      data[field] = value.trim();
    }
  }
  if (!Object.keys(data).length) throw new AppError('No course data provided.', 400);
  if (data.code) data.code = data.code.toUpperCase();
  if (data.department && !departments.includes(data.department)) throw new AppError('Invalid department.', 400);
  if (data.status && !['Active', 'Inactive'].includes(data.status)) throw new AppError('Invalid status.', 400);
  return data;
}
export function validateCourseQuery(query) {
  if (Object.keys(query).some(key => !['search', 'department', 'semester'].includes(key))) throw new AppError('Invalid query.', 400);
  for (const value of Object.values(query)) if (typeof value !== 'string' || value.length > 150) throw new AppError('Invalid query.', 400);
  if (query.department && !departments.includes(query.department)) throw new AppError('Invalid department.', 400);
  return query;
}
