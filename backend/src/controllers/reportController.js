import { once } from 'node:events';
import * as service from '../services/reportService.js';
import { reportFilters } from '../validators/reportValidator.js';
import { departments } from '../models/Student.js';
import AppError from '../utils/AppError.js';

export async function stats(req, res) { reportFilters(req.query, []); res.json({ stats: await service.dashboardStats() }); }
export async function departmentsReport(req, res) { res.json({ report: await service.departmentReport(reportFilters(req.query)) }); }
export async function statuses(req, res) { res.json({ report: await service.statusReport(reportFilters(req.query)) }); }
export async function courses(req, res) {
  const query = req.query;
  for (const [key, value] of Object.entries(query)) if (!['department', 'semester'].includes(key) || typeof value !== 'string' || !value.trim() || value.length > 150) throw new AppError(`Invalid filter: ${key}.`, 400);
  if (query.department && !departments.includes(query.department)) throw new AppError('Invalid department.', 400);
  res.json({ report: await service.courseReport({ ...query }) });
}
export async function dates(req, res) { res.json({ students: await service.studentReport(reportFilters(req.query)) }); }

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export async function csv(req, res, next) {
  const filter = reportFilters(req.query);
  const cursor = service.studentCursor(filter);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="students.csv"');
  try {
    res.write('Student ID,Name,Email,Department,Status,Enrollment Date\r\n');
    for await (const student of cursor) {
      const row = [student.studentId, student.name, student.email, student.department, student.status, student.enrollmentDate.toISOString().slice(0, 10)].map(csvCell).join(',') + '\r\n';
      if (!res.write(row)) await once(res, 'drain');
    }
    res.end();
  } catch (error) { if (res.headersSent) res.destroy(error); else next(error); }
  finally { await cursor.close(); }
}
