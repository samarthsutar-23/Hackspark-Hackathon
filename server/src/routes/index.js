import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import aiRoutes from './ai.routes.js';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import notificationRoutes from './notification.routes.js';
import queueRoutes from './queue.routes.js';
import tokenRoutes from './token.routes.js';
import venueRoutes from './venue.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/venues', venueRoutes);
router.use('/tokens', tokenRoutes);
router.use('/queue', queueRoutes);
router.use('/ai', aiRoutes);
router.use('/admin', adminRoutes);
router.use('/notifications', notificationRoutes);

export default router;
