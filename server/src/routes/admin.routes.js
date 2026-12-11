import { Router } from 'express';
import {
  createCounter,
  getAnalytics,
  getDashboardOverview,
  listCounters,
  listEmployees,
  updateCounter,
} from '../controllers/admin.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  createCounterSchema,
  updateCounterSchema,
} from '../validators/schemas.js';

const router = Router();

router.use(authenticate, authorizeRoles('employee', 'admin'));

router.get('/dashboard', getDashboardOverview);
router.get('/analytics', getAnalytics);
router.get('/counters', listCounters);
router.post(
  '/counters',
  authorizeRoles('admin'),
  validateBody(createCounterSchema),
  createCounter
);
router.patch(
  '/counters/:id',
  validateBody(updateCounterSchema),
  updateCounter
);
router.get('/employees', authorizeRoles('admin'), listEmployees);

export default router;
