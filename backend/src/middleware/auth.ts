import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/AuthService';
import { User } from '../models/User';

export interface AuthRequest extends Request {
    userId?: string;
    user?: {
        _id: string;
        username: string;
        email: string;
        avatar?: string;
    };
}

export const authMiddleware = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.status(401).json({ message: 'No token provided' });
            return;
        }

        const token = authHeader.split(' ')[1];
        const decoded = AuthService.verifyToken(token);

        const user = await User.findById(decoded.userId).select('-password');

        if (!user) {
            res.status(401).json({ message: 'User not found' });
            return;
        }

        req.userId = decoded.userId;
        req.user = {
            _id: user._id.toString(),
            username: user.username,
            email: user.email,
            avatar: user.avatar,
        };

        next();
    } catch (error) {
        res.status(401).json({ message: 'Invalid token' });
    }
};
