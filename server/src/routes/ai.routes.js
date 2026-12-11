import { Router } from 'express';
import {
  arrivalRecommendation,
  crowdForecast,
  modelPerformance,
  predictWait,
  retrainModel,
} from '../controllers/ai.controller.js';
import { authenticate, authorizeRoles } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/predict-wait', predictWait);
router.post('/crowd-forecast', crowdForecast);
router.post('/arrival-recommendation', arrivalRecommendation);
router.get('/model-performance', modelPerformance);
router.post(
  '/retrain',
  authenticate,
  authorizeRoles('admin'),
  retrainModel
);

export default router;
