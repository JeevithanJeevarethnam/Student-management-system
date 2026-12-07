import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AdminLock from '../models/AdminLock.js';
import AuditLog from '../models/AuditLog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateId } from '../validators/studentValidator.js';
import { transaction } from '../services/courseService.js';
import { audit } from '../services/auditService.js';
import AppError from '../utils/AppError.js';

const router = Router();
router.use(authenticate, authorize('admin'));
const publicUser = u => ({ id: u.id, username: u.username, role: u.role, isActive: u.isActive, createdAt: u.createdAt, updatedAt: u.updatedAt });
function pagination(query, keys) {
  if (Object.keys(query).some(k => !['page', 'limit', ...keys].includes(k)) || Object.values(query).some(v => typeof v !== 'string')) throw new AppError('Invalid query.', 400);
  const page = Number(query.page ?? 1), limit = Number(query.limit ?? 20);
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || page > 100000) throw new AppError('Invalid pagination.', 400);
  return { page, limit };
}
router.get('/', async (req, res) => {
  const { page, limit } = pagination(req.query, ['search', 'role', 'isActive']);
  const filter = {};
  if (req.query.search) { if (req.query.search.length > 50) throw new AppError('Invalid search.', 400); filter.username = { $regex: req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }; }
  if (req.query.role) { if (!['admin', 'staff'].includes(req.query.role)) throw new AppError('Invalid role.', 400); filter.role = req.query.role; }
  if (req.query.isActive !== undefined) { if (!['true', 'false'].includes(req.query.isActive)) throw new AppError('Invalid status.', 400); filter.isActive = req.query.isActive === 'true' ? { $ne: false } : false; }
  const [users, total] = await Promise.all([User.find(filter).sort({ username: 1 }).skip((page - 1) * limit).limit(limit), User.countDocuments(filter)]);
  res.json({ users: users.map(publicUser), total, page, limit });
});
router.get('/audit-logs', async (req, res) => {
  const { page, limit } = pagination(req.query, ['action', 'resource', 'actor', 'resourceId', 'search']);
  const filter = {};
  for (const key of ['action', 'resource']) if (req.query[key]) { if (req.query[key].length > 100) throw new AppError('Invalid filter.', 400); filter[key] = req.query[key]; }
  for (const key of ['actor', 'resourceId']) if (req.query[key]) { validateId(req.query[key]); filter[key] = req.query[key]; }
  if (req.query.search) { if (req.query.search.length > 100) throw new AppError('Invalid search.', 400); const regex = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); filter.$or = [{ action: { $regex: regex, $options: 'i' } }, { resource: { $regex: regex, $options: 'i' } }]; }
  const [logs, total] = await Promise.all([AuditLog.find(filter).sort({ timestamp: -1, _id: -1 }).skip((page - 1) * limit).limit(limit), AuditLog.countDocuments(filter)]);
  res.json({ logs, total, page, limit });
});
router.post('/', async (req, res) => {
  const { username, password } = req.body ?? {};
  if (Object.keys(req.body ?? {}).some(k => !['username', 'password'].includes(k)) || typeof username !== 'string' || username.trim().length < 3 || username.trim().length > 50 || typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) throw new AppError('Invalid username or password.', 400);
  try {
    const hashed = await bcrypt.hash(password, 12);
    const user = await transaction(async session => { const [created] = await User.create([{ username: username.trim().toLowerCase(), password: hashed, role: 'staff' }], { session }); await audit(req.user.id, 'create', 'user', created.id, session); return created; });
    res.status(201).json({ message: 'User created.', user: publicUser(user) });
  } catch (error) { if (error.code === 11000) throw new AppError('That username is already in use.', 409); throw error; }
});
router.patch('/:id', async (req, res) => {
  validateId(req.params.id);
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length || Object.keys(body).some(k => !['username', 'role', 'isActive'].includes(k))) throw new AppError('Invalid user data.', 400);
  const update = {};
  if (body.username !== undefined) { if (typeof body.username !== 'string' || body.username.trim().length < 3 || body.username.trim().length > 50) throw new AppError('Invalid username.', 400); update.username = body.username.trim().toLowerCase(); }
  if (body.role !== undefined) { if (!['admin', 'staff'].includes(body.role)) throw new AppError('Invalid role.', 400); update.role = body.role; }
  if (body.isActive !== undefined) { if (typeof body.isActive !== 'boolean') throw new AppError('Invalid account status.', 400); update.isActive = body.isActive; }
  if (req.user.id === req.params.id && body.role !== undefined && body.role !== req.user.role) throw new AppError('You cannot change your own role.', 403);
  try {
    const user = await transaction(async session => {
      await AdminLock.updateOne({ _id: 'admins' }, { $inc: { revision: 1 } }, { upsert: true, session });
      const current = await User.findById(req.params.id).session(session);
      if (!current) throw new AppError('User not found.', 404);
      if (current.role === 'admin' && current.isActive !== false && (update.role === 'staff' || update.isActive === false)) {
        const count = await User.countDocuments({ role: 'admin', isActive: { $ne: false } }).session(session);
        if (count <= 1) throw new AppError('Cannot remove the last active administrator.', 409);
      }
      Object.assign(current, update);
      await current.save({ session });
      await audit(req.user.id, 'update', 'user', current.id, session);
      return current;
    });
    res.json({ message: 'User updated.', user: publicUser(user) });
  } catch (error) { if (error.code === 11000 && error.keyPattern?.username) throw new AppError('That username is already in use.', 409); throw error; }
});
export default router;
