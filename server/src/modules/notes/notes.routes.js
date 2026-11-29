import { Router } from 'express';
import { upload } from '../../config/cloudinary.js';
import { verifyToken, requireRole } from '../../middlewares/auth.middleware.js';
import {
  uploadNote,
  getNotes,
  toggleUpvote,
  getPendingNotes,
  moderateNote,
} from './notes.controller.js';

const router = Router();

router.get('/', verifyToken, getNotes);
router.post('/upload', verifyToken, upload.single('file'), uploadNote);
router.post('/:id/upvote', verifyToken, toggleUpvote);

// Admin & Faculty moderation routes
router.get('/pending', verifyToken, requireRole('ADMIN', 'FACULTY'), getPendingNotes);
router.patch('/:id/moderate', verifyToken, requireRole('ADMIN', 'FACULTY'), moderateNote);

export default router;