import { Router } from 'express';
import { login, register } from '../controllers/authController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// This route is useful for creating the first administrator or staff account.
// In a production app, restrict it to administrators or remove it after setup.
router.post('/register', authenticate, authorize('admin'), register);
router.post('/login', login);
router.get('/me', authenticate, (req, res) => res.json({ user: { id: req.user.id, username: req.user.username, role: req.user.role } }));

export default router;
