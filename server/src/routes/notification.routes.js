import { Router } from 'express';
import {
  listNotifications,
  markAllAsRead,
  markAsRead,
} from '../controllers/notification.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, listNotifications);
router.patch('/:id/read', optionalAuth, markAsRead);
router.patch('/read-all', optionalAuth, markAllAsRead);

export default router;
