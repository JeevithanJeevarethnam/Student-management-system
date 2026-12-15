import * as service from '../services/courseService.js';
import { validateCourse, validateCourseQuery, validateId } from '../validators/courseValidator.js';
import AppError from '../utils/AppError.js';
import { audit } from '../services/auditService.js';

export async function list(req, res) { res.json(await service.listCourses(validateCourseQuery(req.query))); }
export async function get(req, res) { validateId(req.params.id); res.json({ course: await service.getCourse(req.params.id) }); }
export async function create(req, res) { res.status(201).json({ message: 'Course created.', course: await service.saveCourse(validateCourse(req.body)) }); }
export async function update(req, res) { validateId(req.params.id); res.json({ message: 'Course updated.', course: await service.saveCourse(validateCourse(req.body, true), req.params.id) }); }
export async function remove(req, res) { validateId(req.params.id); await service.deleteCourse(req.params.id); res.json({ message: 'Course deleted.' }); }
export async function enroll(req, res) { validateId(req.params.id); if (!req.body || Object.keys(req.body).length !== 1 || typeof req.body.studentId !== 'string') throw new AppError('studentId is required.', 400); validateId(req.body.studentId); const enrollment = await service.enroll(req.params.id, req.body.studentId); await audit(req.user.id, 'enroll', 'enrollment', enrollment.id); res.status(201).json({ message: 'Student enrolled.', enrollment }); }
export async function unenroll(req, res) { validateId(req.params.id); validateId(req.params.studentId); const enrollmentId = await service.unenroll(req.params.id, req.params.studentId); await audit(req.user.id, 'unenroll', 'enrollment', enrollmentId); res.json({ message: 'Enrollment removed.' }); }
export async function students(req, res) { validateId(req.params.id); res.json({ enrollments: await service.courseStudents(req.params.id) }); }
export async function studentCourses(req, res) { validateId(req.params.id); res.json({ enrollments: await service.studentCourses(req.params.id) }); }
export async function capacity(req, res) { validateId(req.params.id); const c = await service.getCourse(req.params.id); res.json({ capacity: c.capacity, enrolled: c.enrolledCount, available: c.capacity - c.enrolledCount }); }
