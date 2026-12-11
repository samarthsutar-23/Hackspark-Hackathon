import { Router } from 'express';
import {
  getNearbyVenues,
  getVenueById,
  listVenues,
} from '../controllers/venue.controller.js';

const router = Router();

router.get('/', listVenues);
router.get('/nearby', getNearbyVenues);
router.get('/:id', getVenueById);

export default router;
