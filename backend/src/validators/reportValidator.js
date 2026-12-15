import { departments } from '../models/Student.js';
import AppError from '../utils/AppError.js';

export function reportFilters(query, allowed = ['department', 'status', 'startDate', 'endDate']) {
  for (const [key, value] of Object.entries(query)) {
    if (!allowed.includes(key) || typeof value !== 'string' || !value.trim()) throw new AppError(`Invalid filter: ${key}.`, 400);
  }
  if (query.department && !departments.includes(query.department)) throw new AppError('Invalid department.', 400);
  if (query.status && !['Active', 'Inactive'].includes(query.status)) throw new AppError('Invalid status.', 400);
  const filter = {};
  if (query.department) filter.department = query.department;
  if (query.status) filter.status = query.status;
  const dates = {};
  for (const key of ['startDate', 'endDate']) {
    if (!query[key]) continue;
    const date = new Date(`${query[key]}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(query[key]) || Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== query[key]) throw new AppError(`Invalid ${key}; use YYYY-MM-DD.`, 400);
    dates[key] = date;
  }
  if (dates.startDate && dates.endDate && dates.startDate > dates.endDate) throw new AppError('startDate must be on or before endDate.', 400);
  if (dates.startDate || dates.endDate) {
    filter.enrollmentDate = {};
    if (dates.startDate) filter.enrollmentDate.$gte = dates.startDate;
    if (dates.endDate) filter.enrollmentDate.$lt = new Date(dates.endDate.valueOf() + 86400000);
  }
  return filter;
}
