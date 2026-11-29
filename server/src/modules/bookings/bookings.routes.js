import { Router } from 'express';
import { verifyToken, requireRole } from '../../middlewares/auth.middleware.js';
import {
  getResources,
  createResource,
  createBooking,
  getBookings,
  updateBookingStatus,
} from './bookings.controller.js';

const router = Router();

router.get('/resources', verifyToken, getResources);
router.post('/resources', verifyToken, requireRole('ADMIN'), createResource);

router.get('/', verifyToken, getBookings);
router.post('/', verifyToken, createBooking);
router.patch('/:id/status', verifyToken, updateBookingStatus);

export default router;