import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import * as reports from '../controllers/reportController.js';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate, authorize('admin', 'staff'));
dashboardRouter.get('/stats', reports.stats);

export const reportRouter = Router();
reportRouter.use(authenticate, authorize('admin', 'staff'));
reportRouter.get('/departments', reports.departmentsReport);
reportRouter.get('/statuses', reports.statuses);
reportRouter.get('/courses', reports.courses);
reportRouter.get('/enrollment-dates', reports.dates);
reportRouter.get('/students.csv', reports.csv);
