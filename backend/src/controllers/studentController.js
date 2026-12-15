import * as service from '../services/studentService.js';
import { validateId, validateStudent, validateFilters } from '../validators/studentValidator.js';
import { audit } from '../services/auditService.js';

export async function list(req, res) { res.json(await service.listStudents(validateFilters(req.query))); }
export async function get(req, res) { validateId(req.params.id); res.json(service.serialize(await service.findStudent(req.params.id))); }
export async function create(req, res) { const student = await service.saveStudent(validateStudent(req.body)); await audit(req.user.id, 'create', 'student', student.id); res.status(201).json({ message: 'Student created successfully.', student: service.serialize(student) }); }
export async function update(req, res) { validateId(req.params.id); const student = await service.saveStudent(validateStudent(req.body, true), req.params.id); await audit(req.user.id, 'update', 'student', student.id); res.json({ message: 'Student updated successfully.', student: service.serialize(student) }); }
export async function remove(req, res) { validateId(req.params.id); await service.deleteStudent(req.params.id); await audit(req.user.id, 'delete', 'student', req.params.id); res.json({ message: 'Student deleted successfully.' }); }
