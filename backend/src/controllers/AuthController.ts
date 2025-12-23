import { Request, Response } from 'express';
import { AuthService } from '../services/AuthService';
import { AuthRequest } from '../middleware/auth';

export class AuthController {
    static async signup(req: Request, res: Response): Promise<void> {
        try {
            const { username, email, password } = req.body;
            const avatar = req.file?.filename;

            if (!username || !email || !password) {
                res.status(400).json({ message: 'All fields are required' });
                return;
            }

            const result = await AuthService.signup({ username, email, password, avatar });
            res.status(201).json(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Signup failed';
            res.status(400).json({ message });
        }
    }

    static async verifyOTP(req: Request, res: Response): Promise<void> {
        try {
            const { email, otp } = req.body;

            if (!email || !otp) {
                res.status(400).json({ message: 'Email and OTP are required' });
                return;
            }

            const result = await AuthService.verifyOTP(email, otp);
            res.json(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Verification failed';
            res.status(400).json({ message });
        }
    }

    static async resendOTP(req: Request, res: Response): Promise<void> {
        try {
            const { email } = req.body;

            if (!email) {
                res.status(400).json({ message: 'Email is required' });
                return;
            }

            const result = await AuthService.resendOTP(email);
            res.json(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to resend';
            res.status(400).json({ message });
        }
    }

    static async login(req: Request, res: Response): Promise<void> {
        try {
            const { email, password } = req.body;

            if (!email || !password) {
                res.status(400).json({ message: 'Email and password are required' });
                return;
            }

            const result = await AuthService.login(email, password);
            res.json(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Login failed';
            res.status(401).json({ message });
        }
    }

    static async forgotPassword(req: Request, res: Response): Promise<void> {
        try {
            const { email } = req.body;
            if (!email) {
                res.status(400).json({ message: 'Email is required' });
                return;
            }
            await AuthService.forgotPassword(email);
            res.json({ message: 'Password reset email sent' });
        } catch {
            res.json({ message: 'Password reset email sent' });
        }
    }

    static async resetPassword(req: Request, res: Response): Promise<void> {
        try {
            const { token, password } = req.body;
            if (!token || !password) {
                res.status(400).json({ message: 'Token and password are required' });
                return;
            }
            await AuthService.resetPassword(token, password);
            res.json({ message: 'Password reset successful' });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Reset failed';
            res.status(400).json({ message });
        }
    }

    static async updateProfile(req: AuthRequest, res: Response): Promise<void> {
        try {
            const { username } = req.body;
            const avatar = req.file?.filename;
            const result = await AuthService.updateProfile(req.userId!, { username, avatar });
            res.json(result);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Update failed';
            res.status(400).json({ message });
        }
    }
}
