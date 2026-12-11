import { Router } from 'express';
import {
  callNextToken,
  completeToken,
  getQueueStatus,
  getVenueQueue,
  skipToken,
  transferToken,
} from '../controllers/queue.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { callNextSchema, transferTokenSchema } from '../validators/schemas.js';

const router = Router();

router.get('/:venueId', getVenueQueue);
router.get('/:venueId/status', getQueueStatus);
router.post(
  '/call-next',
  authenticate,
  authorizeRoles('employee', 'admin'),
  validateBody(callNextSchema),
  callNextToken
);
router.patch(
  '/:tokenId/complete',
  authenticate,
  authorizeRoles('employee', 'admin'),
  completeToken
);
router.patch(
  '/:tokenId/skip',
  authenticate,
  authorizeRoles('employee', 'admin'),
  skipToken
);
router.patch(
  '/:tokenId/transfer',
  authenticate,
  authorizeRoles('employee', 'admin'),
  validateBody(transferTokenSchema),
  transferToken
);

export default router;
