import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { csvCell } from '../src/controllers/reportController.js';

// The test runner chooses the database, never accepts a database name from the environment.
const port = process.env.TEST_MONGO_PORT || '27018';
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) throw new Error('Invalid TEST_MONGO_PORT');
const dbName = `sms_test_${randomUUID().replaceAll('-', '')}`;
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = `mongodb://127.0.0.1:${port}/${dbName}?replicaSet=rs0&directConnection=true`;
process.env.JWT_SECRET = 'test-only-secret-not-used-outside-tests';
const { default: app } = await import('../src/app.js');
const { default: User } = await import('../src/models/User.js');
const { default: Student } = await import('../src/models/Student.js');
const { default: Course } = await import('../src/models/Course.js');
const { default: Enrollment } = await import('../src/models/Enrollment.js');
let admin, staff, adminToken, staffToken, studentId, courseId;
const bearer = token => `Bearer ${token}`;

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([User.createIndexes(), Student.createIndexes(), Course.createIndexes(), Enrollment.createIndexes()]);
  const hash = await bcrypt.hash('test-password', 12);
  admin = await User.create({ username: 'admin', password: hash, role: 'admin' });
  staff = await User.create({ username: 'staff', password: hash, role: 'staff' });
  adminToken = (await request(app).post('/api/auth/login').send({ username: 'admin', password: 'test-password' }).expect(200)).body.token;
  staffToken = (await request(app).post('/api/auth/login').send({ username: 'staff', password: 'test-password' }).expect(200)).body.token;
});
after(async () => {
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('health, headers and authentication', async () => {
  const health = await request(app).get('/api/health').expect(200);
  assert.equal(health.body.status, 'ok'); assert.ok(health.headers['x-content-type-options']);
  await request(app).post('/api/auth/login').send({ username: 'staff', password: 'wrong' }).expect(401);
  await request(app).post('/api/auth/login').send({ username: { $ne: '' }, password: 'x' }).expect(400);
  await request(app).get('/api/students').expect(401);
  await request(app).get('/api/students').set('Authorization', bearer('invalid')).expect(401);
  const expired = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET, { expiresIn: -1 });
  await request(app).get('/api/students').set('Authorization', bearer(expired)).expect(401);
  assert.notEqual((await User.findById(staff.id).select('+password')).password, 'test-password');
  assert.ok(await bcrypt.compare('test-password', (await User.findById(staff.id).select('+password')).password));
  await request(app).get('/api/users').set('Authorization', bearer(staffToken)).expect(403);
});

test('student CRUD, validation, uniqueness and filters', async () => {
  const student = { name: 'Test Student', email: 'student@example.test', department: 'Computer Science', status: 'Active', enrollmentDate: '2026-01-01', studentId: 'TEST-1' };
  const created = await request(app).post('/api/students').set('Authorization', bearer(staffToken)).send(student).expect(201);
  studentId = created.body.student.id; assert.ok(studentId);
  await request(app).post('/api/students').set('Authorization', bearer(staffToken)).send(student).expect(409);
  await request(app).post('/api/students').set('Authorization', bearer(staffToken)).send({ ...student, email: 'bad' }).expect(400);
  await request(app).get(`/api/students/${studentId}`).set('Authorization', bearer(staffToken)).expect(200);
  await request(app).get('/api/students/invalid').set('Authorization', bearer(staffToken)).expect(400);
  await request(app).put(`/api/students/${studentId}`).set('Authorization', bearer(staffToken)).send({ name: 'Updated Student' }).expect(200);
  const filtered = await request(app).get('/api/students').query({ search: 'updated', department: 'Computer Science' }).set('Authorization', bearer(staffToken)).expect(200);
  assert.equal(filtered.body.total, 1);
  await request(app).delete(`/api/students/${studentId}`).set('Authorization', bearer(staffToken)).expect(403);
});

test('courses, capacity, duplicate enrollment, dashboard and user management', async () => {
  const course = { code: 'CS101', name: 'Computing', description: 'Basics', department: 'Computer Science', lecturer: 'Lecturer', credits: 3, semester: 'Fall', capacity: 1 };
  await request(app).post('/api/courses').set('Authorization', bearer(staffToken)).send(course).expect(403);
  courseId = (await request(app).post('/api/courses').set('Authorization', bearer(adminToken)).send(course).expect(201)).body.course._id;
  await request(app).get('/api/courses').query({ search: 'CS101' }).set('Authorization', bearer(staffToken)).expect(200);
  await request(app).put(`/api/courses/${courseId}`).set('Authorization', bearer(adminToken)).send({ name: 'Updated' }).expect(200);
  await request(app).post(`/api/courses/${courseId}/students`).set('Authorization', bearer(adminToken)).send({ studentId }).expect(201);
  await request(app).post(`/api/courses/${courseId}/students`).set('Authorization', bearer(adminToken)).send({ studentId }).expect(409);
  const second = await Student.create({ studentId: 'TEST-2', name: 'Second', email: 'second@example.test', department: 'Computer Science', enrollmentDate: new Date('2026-01-01') });
  await request(app).post(`/api/courses/${courseId}/students`).set('Authorization', bearer(adminToken)).send({ studentId: second.id }).expect(409);
  const stats = await request(app).get('/api/dashboard/stats').set('Authorization', bearer(staffToken)).expect(200);
  assert.equal(stats.body.stats.totalStudents, 2); assert.equal(stats.body.stats.totalEnrollments, 1);
  const created = await request(app).post('/api/users').set('Authorization', bearer(adminToken)).send({ username: 'newstaff', password: 'secure-password' }).expect(201);
  assert.equal(created.body.user.role, 'staff'); assert.equal(created.body.user.password, undefined);
  await request(app).patch(`/api/users/${created.body.user.id}`).set('Authorization', bearer(adminToken)).send({ isActive: false }).expect(200);
  await request(app).patch(`/api/users/${admin.id}`).set('Authorization', bearer(adminToken)).send({ isActive: false }).expect(409);
  await request(app).delete(`/api/courses/${courseId}/students/${studentId}`).set('Authorization', bearer(adminToken)).expect(200);
  await request(app).delete(`/api/courses/${courseId}`).set('Authorization', bearer(adminToken)).expect(200);
  await request(app).delete(`/api/students/${studentId}`).set('Authorization', bearer(adminToken)).expect(200);
});

test('empty reports and CSV exports use actual isolated data', async () => {
  await Enrollment.deleteMany({}); await Course.deleteMany({}); await Student.deleteMany({});
  const empty = await request(app).get('/api/dashboard/stats').set('Authorization', bearer(staffToken)).expect(200);
  assert.equal(empty.body.stats.totalStudents, 0);
  assert.deepEqual(empty.body.stats.studentsPerDepartment, []);
  assert.deepEqual(empty.body.stats.monthlyEnrollments, []);
  const statuses = await request(app).get('/api/reports/statuses').set('Authorization', bearer(staffToken)).expect(200);
  assert.deepEqual(statuses.body.report, [{ status: 'Active', total: 0 }, { status: 'Inactive', total: 0 }]);
  const record = await Student.create({ studentId: 'CSV-1', name: '=SUM(1,1)', email: 'csv@example.test', department: 'Computer Science', enrollmentDate: new Date('2026-02-01'), status: 'Inactive' });
  const csv = await request(app).get('/api/reports/students.csv').query({ startDate: '2026-02-01', endDate: '2026-02-01' }).set('Authorization', bearer(staffToken)).expect(200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.text, /"'=SUM\(1,1\)"/);
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.equal(csvCell('\tcmd'), '"\'\tcmd"');
  const dates = await request(app).get('/api/reports/enrollment-dates').query({ startDate: '2026-02-01', endDate: '2026-02-01', department: 'Computer Science', status: 'Inactive' }).set('Authorization', bearer(staffToken)).expect(200);
  assert.equal(dates.body.students[0].id, record.id);
  const groups = await request(app).get('/api/reports/departments').set('Authorization', bearer(staffToken)).expect(200);
  assert.equal(groups.body.report[0].inactive, 1);
  await request(app).get('/api/reports/courses').query({ department: 'Computer Science', semester: 'Fall' }).set('Authorization', bearer(staffToken)).expect(200);
});

test('report filters reject invalid dates, statuses and query keys', async () => {
  for (const query of [{ startDate: '2026-02-30' }, { endDate: 'bad' }, { startDate: '2026-03-01', endDate: '2026-02-01' }, { department: 'Unknown' }, { status: 'Pending' }, { extra: 'x' }, { status: '' }]) {
    const response = await request(app).get('/api/reports/enrollment-dates').query(query).set('Authorization', bearer(staffToken)).expect(400);
    assert.ok(response.body.message);
  }
  await request(app).get('/api/reports/courses').query({ department: 'Unknown' }).set('Authorization', bearer(staffToken)).expect(400);
  await request(app).get('/api/reports/courses').query({ semester: '' }).set('Authorization', bearer(staffToken)).expect(400);
  await request(app).get('/api/dashboard/stats').query({ unexpected: 'x' }).set('Authorization', bearer(staffToken)).expect(400);
  await request(app).get('/api/reports/students.csv').expect(401);
});

test('registration and user administration validate and protect accounts', async () => {
  await request(app).post('/api/auth/register').send({ username: 'blocked', password: 'test-password' }).expect(401);
  await request(app).post('/api/auth/register').set('Authorization', bearer(staffToken)).send({ username: 'blocked', password: 'test-password' }).expect(403);
  await request(app).post('/api/auth/register').set('Authorization', bearer(adminToken)).send({ username: 'abc', password: 'short' }).expect(400);
  const registered = await request(app).post('/api/auth/register').set('Authorization', bearer(adminToken)).send({ username: 'registered', password: 'test-password' }).expect(201);
  assert.equal(registered.body.token, undefined);
  await request(app).post('/api/auth/register').set('Authorization', bearer(adminToken)).send({ username: 'registered', password: 'test-password' }).expect(409);
  const id = registered.body.user.id;
  await request(app).patch(`/api/users/${id}`).set('Authorization', bearer(adminToken)).send({ username: 'renamed', role: 'admin' }).expect(200);
  const search = await request(app).get('/api/users').query({ search: 'renamed', role: 'admin', isActive: 'true', page: '1', limit: '5' }).set('Authorization', bearer(adminToken)).expect(200);
  assert.equal(search.body.total, 1); assert.equal(search.body.users[0].username, 'renamed');
  await request(app).get('/api/users').query({ page: 0 }).set('Authorization', bearer(adminToken)).expect(400);
  await request(app).get('/api/users').query({ role: 'other' }).set('Authorization', bearer(adminToken)).expect(400);
  await request(app).get('/api/users').query({ isActive: 'maybe' }).set('Authorization', bearer(adminToken)).expect(400);
  await request(app).get('/api/users/audit-logs').query({ resource: 'user', action: 'update', actor: admin.id, search: 'user' }).set('Authorization', bearer(adminToken)).expect(200);
  await request(app).post('/api/users').set('Authorization', bearer(adminToken)).send({ username: 'x', password: 'short' }).expect(400);
  await request(app).post('/api/users').set('Authorization', bearer(adminToken)).send({ username: 'renamed', password: 'test-password' }).expect(409);
  for (const body of [{}, { role: 'bad' }, { isActive: 'false' }, { username: 'x' }, { secret: true }]) await request(app).patch(`/api/users/${id}`).set('Authorization', bearer(adminToken)).send(body).expect(400);
  await request(app).patch(`/api/users/${admin.id}`).set('Authorization', bearer(adminToken)).send({ role: 'staff' }).expect(403);
  await request(app).patch(`/api/users/${id}`).set('Authorization', bearer(adminToken)).send({ isActive: false }).expect(200);
  await request(app).post('/api/auth/login').send({ username: 'renamed', password: 'test-password' }).expect(401);
  const inactiveToken = jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  await request(app).get('/api/auth/me').set('Authorization', bearer(inactiveToken)).expect(401);
  await request(app).patch(`/api/users/${admin.id}`).set('Authorization', bearer(adminToken)).send({ isActive: false }).expect(409);
  await request(app).post('/api/auth/change-password').set('Authorization', bearer(staffToken)).send({ currentPassword: 'test-password', newPassword: 'new-password' }).expect(404);
});

test('student and course validation, missing resources, capacity and duplicate enrollment', async () => {
  const auth = bearer(adminToken);
  const student = { name: 'Test Name', email: 'valid@example.test', department: 'Computer Science' };
  for (const invalid of [{}, { ...student, name: '' }, { ...student, status: 'Unknown' }, { ...student, department: 'Unknown' }, { ...student, enrollmentDate: '2026-02-30' }, { ...student, name: 12 }, { ...student, studentId: 'x'.repeat(101) }]) await request(app).post('/api/students').set('Authorization', auth).send(invalid).expect(400);
  await request(app).get('/api/students').query({ department: 'Unknown' }).set('Authorization', auth).expect(400);
  const course = { code: 'CS200', name: 'Course', description: 'Details', department: 'Computer Science', lecturer: 'Lecturer', credits: 3, semester: 'Fall', capacity: 2 };
  for (const invalid of [{}, { ...course, capacity: 0 }, { ...course, credits: '3' }, { ...course, status: 'Other' }, { ...course, department: 'Other' }, { ...course, extra: 1 }, { ...course, name: '' }]) await request(app).post('/api/courses').set('Authorization', auth).send(invalid).expect(400);
  await request(app).get('/api/courses').query({ department: 'Other' }).set('Authorization', auth).expect(400);
  const created = await request(app).post('/api/courses').set('Authorization', auth).send(course).expect(201);
  const id = created.body.course._id;
  await request(app).post('/api/courses').set('Authorization', auth).send(course).expect(409);
  const s1 = await Student.create({ ...student, studentId: 'ST-CAP-1', enrollmentDate: new Date() });
  const s2 = await Student.create({ ...student, email: 'two@example.test', studentId: 'ST-CAP-2', enrollmentDate: new Date() });
  await request(app).post(`/api/courses/${id}/students`).set('Authorization', auth).send({ studentId: s1.id }).expect(201);
  await request(app).post(`/api/courses/${id}/students`).set('Authorization', auth).send({ studentId: s1.id }).expect(409);
  await request(app).post(`/api/courses/${id}/students`).set('Authorization', auth).send({ studentId: s2.id }).expect(201);
  await request(app).put(`/api/courses/${id}`).set('Authorization', auth).send({ capacity: 1 }).expect(409);
  assert.equal((await request(app).get(`/api/courses/${id}/capacity`).set('Authorization', auth).expect(200)).body.available, 0);
  assert.equal((await request(app).get(`/api/courses/${id}/students`).set('Authorization', auth).expect(200)).body.enrollments.length, 2);
  assert.equal((await request(app).get(`/api/students/${s1.id}/courses`).set('Authorization', auth).expect(200)).body.enrollments.length, 1);
  const missing = new mongoose.Types.ObjectId().toString();
  await request(app).get(`/api/courses/${missing}`).set('Authorization', auth).expect(404);
  await request(app).post(`/api/courses/${id}/students`).set('Authorization', auth).send({ studentId: missing }).expect(404);
  await request(app).delete(`/api/courses/${id}/students/${missing}`).set('Authorization', auth).expect(404);
});

test('invalid configuration fails in an isolated process', () => {
  const envModule = new URL('../src/config/env.js', import.meta.url).href;
  const base = { PATH: process.env.PATH, NODE_ENV: 'test', MONGODB_URI: 'mongodb://127.0.0.1:27018/test', JWT_SECRET: 'secret' };
  for (const overrides of [{ MONGODB_URI: '' }, { JWT_SECRET: '' }, { PORT: 'abc' }, { PORT: '65536' }, { CLIENT_URL: 'ftp://host' }, { NODE_ENV: 'production', JWT_SECRET: 'short' }]) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', `import ${JSON.stringify(envModule)}`], { env: { ...base, ...overrides }, cwd: fileURLToPath(new URL('../test', import.meta.url)), encoding: 'utf8' });
    assert.notEqual(result.status, 0, JSON.stringify(overrides));
  }
});

test('unknown API routes and malformed bodies return safe JSON', async () => {
  const response = await request(app).get('/api/no-such-route').expect(404);
  assert.match(response.body.message, /not found/i);
  const malformed = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{').expect(400);
  assert.equal(malformed.body.message, 'Invalid request.');
});
