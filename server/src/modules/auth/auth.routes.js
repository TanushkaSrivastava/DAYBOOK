import { Router } from 'express';
import { register, verifyOtp, login } from './auth.controller.js';
import { verifyToken, requireRole } from '../../middlewares/auth.middleware.js';

const router = Router();

router.post('/register', register);
router.post('/verify-otp', verifyOtp);
router.post('/login', login);

// Test routes for RBAC
router.get('/me', verifyToken, (req, res) => res.json({ user: req.user }));
router.get('/admin-test', verifyToken, requireRole('ADMIN'), (req, res) => {
  res.json({ message: 'Welcome, Admin! RBAC is working.' });
});

export default router;