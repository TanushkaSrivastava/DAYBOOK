import { Router } from 'express';
import { upload } from '../../config/cloudinary.js';
import { verifyToken } from '../../middlewares/auth.middleware.js';
import { reportItem, getItems, resolveItem } from './lostFound.controller.js';

const router = Router();

router.get('/', verifyToken, getItems);
router.post('/', verifyToken, upload.single('image'), reportItem);
router.patch('/:id/resolve', verifyToken, resolveItem);

export default router;