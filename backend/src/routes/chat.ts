import { Router } from 'express';
import { ChatController } from '../controllers/ChatController';
import { authMiddleware } from '../middleware/auth';
import { upload } from '../utils/multer';

const router = Router();

// All chat routes require authentication
router.use(authMiddleware);

router.get('/messages', ChatController.getMessages);
router.post('/messages', ChatController.sendMessage);
router.post('/upload', upload.single('file'), ChatController.uploadFile);

export default router;
