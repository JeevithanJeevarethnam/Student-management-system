import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import * as controller from '../controllers/studentController.js';
import { studentCourses } from '../controllers/courseController.js';

const router = Router();
router.use(authenticate);
router.get('/', authorize('admin', 'staff'), controller.list);
router.get('/:id/courses', authorize('admin', 'staff'), studentCourses);
router.get('/:id', authorize('admin', 'staff'), controller.get);
router.post('/', authorize('admin', 'staff'), controller.create);
router.put('/:id', authorize('admin', 'staff'), controller.update);
router.delete('/:id', authorize('admin'), controller.remove);
export default router;
