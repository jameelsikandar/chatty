import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { authMiddleware } from '../middleware/auth';
import { upload } from '../utils/multer';

const router = Router();

// Public routes
router.post('/signup', upload.single('avatar'), AuthController.signup);
router.post('/verify-otp', AuthController.verifyOTP);
router.post('/resend-otp', AuthController.resendOTP);
router.post('/login', AuthController.login);
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);

// Protected routes
router.patch('/profile', authMiddleware, upload.single('avatar'), AuthController.updateProfile);

export default router;
