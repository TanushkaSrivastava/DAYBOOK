import { Router } from 'express';
import {
  getUniversities,
  register,
  verifyOtp,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  getMe,
} from './auth.controller.js';
import { verifyToken, requireRole } from '../../middlewares/auth.middleware.js';

const router = Router();

router.get('/universities', getUniversities);
router.post('/register', register);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', verifyToken, getMe);

// RBAC check route
router.get('/admin-test', verifyToken, requireRole('ADMIN'), (_req, res) => {
  res.json({ message: 'Welcome, Admin! RBAC is working.' });
});

export default router;