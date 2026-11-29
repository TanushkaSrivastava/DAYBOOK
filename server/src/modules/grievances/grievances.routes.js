import { Router } from 'express';
import { verifyToken, requireRole } from '../../middlewares/auth.middleware.js';
import {
  submitGrievance,
  trackGrievance,
  getAllGrievances,
  respondToGrievance,
} from './grievances.controller.js';

const router = Router();

router.post('/', verifyToken, submitGrievance);
router.post('/track', trackGrievance);
router.get('/', verifyToken, requireRole('ADMIN'), getAllGrievances);
router.patch('/:id/respond', verifyToken, requireRole('ADMIN'), respondToGrievance);

export default router;