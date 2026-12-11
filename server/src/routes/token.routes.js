import { Router } from 'express';
import {
  bookToken,
  cancelToken,
  getMyTokens,
  getTokenById,
  lookupToken,
  rescheduleToken,
} from '../controllers/token.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  bookTokenSchema,
  rescheduleTokenSchema,
} from '../validators/schemas.js';

const router = Router();

router.post('/book', optionalAuth, validateBody(bookTokenSchema), bookToken);
router.get('/my-tokens', optionalAuth, getMyTokens);
router.get('/lookup/:tokenNumber', lookupToken);
router.get('/:id', getTokenById);
router.patch('/:id/cancel', optionalAuth, cancelToken);
router.patch(
  '/:id/reschedule',
  optionalAuth,
  validateBody(rescheduleTokenSchema),
  rescheduleToken
);

export default router;
