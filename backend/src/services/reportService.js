import Student from '../models/Student.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import { serialize } from './studentService.js';

const studentProjection = { _id: 0, id: { $toString: '$_id' }, studentId: 1, name: 1, email: 1, department: 1, status: 1, enrollmentDate: { $dateToString: { format: '%Y-%m-%d', date: '$enrollmentDate', timezone: 'UTC' } }, createdAt: 1, updatedAt: 1 };
const groupDepartment = [{ $group: { _id: '$department', total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } }, inactive: { $sum: { $cond: [{ $eq: ['$status', 'Inactive'] }, 1, 0] } } } }, { $project: { _id: 0, department: '$_id', total: 1, active: 1, inactive: 1 } }, { $sort: { department: 1 } }];

export async function dashboardStats() {
  const [facets, totalCourses, totalEnrollments] = await Promise.all([
    Student.aggregate([{ $facet: {
      counts: [{ $group: { _id: null, total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } }, inactive: { $sum: { $cond: [{ $eq: ['$status', 'Inactive'] }, 1, 0] } } } }],
      departments: groupDepartment,
      monthly: [{ $group: { _id: { $dateToString: { format: '%Y-%m', date: '$enrollmentDate', timezone: 'UTC' } }, total: { $sum: 1 } } }, { $project: { _id: 0, month: '$_id', total: 1 } }, { $sort: { month: 1 } }],
      recent: [{ $sort: { createdAt: -1, _id: -1 } }, { $limit: 5 }, { $project: studentProjection }],
    } }]),
    Course.countDocuments(), Enrollment.countDocuments(),
  ]);
  const data = facets[0];
  const counts = data.counts[0] || { total: 0, active: 0, inactive: 0 };
  return { totalStudents: counts.total, activeStudents: counts.active, inactiveStudents: counts.inactive, departmentsWithStudents: data.departments.length, totalCourses, totalEnrollments, studentsPerDepartment: data.departments, monthlyEnrollments: data.monthly, recentRegistrations: data.recent };
}

export async function departmentReport(filter) { return Student.aggregate([{ $match: filter }, ...groupDepartment]); }
export async function statusReport(filter) {
  const rows = await Student.aggregate([{ $match: filter }, { $group: { _id: '$status', total: { $sum: 1 } } }]);
  return ['Active', 'Inactive'].map(status => ({ status, total: rows.find(row => row._id === status)?.total || 0 }));
}
export async function courseReport(filter) {
  return Course.aggregate([{ $match: filter }, { $lookup: { from: Enrollment.collection.name, localField: '_id', foreignField: 'course', as: 'enrollments' } }, { $project: { _id: 0, id: { $toString: '$_id' }, code: 1, name: 1, department: 1, semester: 1, capacity: 1, enrolled: { $size: '$enrollments' }, available: { $subtract: ['$capacity', { $size: '$enrollments' }] } } }, { $sort: { code: 1 } }]);
}
export async function studentReport(filter) { return (await Student.find(filter).sort({ enrollmentDate: -1, _id: -1 })).map(serialize); }
export function studentCursor(filter) { return Student.find(filter).sort({ enrollmentDate: -1, _id: -1 }).cursor(); }
