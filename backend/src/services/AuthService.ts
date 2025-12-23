import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { User } from '../models/User';
import { sendPasswordResetEmail, sendVerificationOTP } from '../utils/nodemailer';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

interface SignupData {
    username: string;
    email: string;
    password: string;
    avatar?: string;
}

interface AuthResponse {
    user: {
        _id: string;
        username: string;
        email: string;
        avatar?: string;
        isVerified: boolean;
    };
    token: string;
}

// Generate 6-digit OTP
function generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

export class AuthService {
    static async signup(data: SignupData): Promise<{ message: string; email: string }> {
        const { username, email, password, avatar } = data;

        // Check if verified user exists with this email
        const existingVerified = await User.findOne({ email, isVerified: true });
        if (existingVerified) {
            throw new Error('Email already registered');
        }

        // Check if verified user exists with this username
        const existingUsername = await User.findOne({ username, isVerified: true });
        if (existingUsername) {
            throw new Error('Username already taken');
        }

        // Delete any unverified accounts with this email (allow re-signup)
        await User.deleteMany({ email, isVerified: false });

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Generate OTP
        const otp = generateOTP();

        // Create user (unverified)
        await User.create({
            username,
            email,
            password: hashedPassword,
            avatar,
            isVerified: false,
            verificationOTP: otp,
            verificationExpires: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
        });

        // Send OTP email
        await sendVerificationOTP(email, otp);

        return {
            message: 'Please check your email for the verification code',
            email,
        };
    }

    static async verifyOTP(email: string, otp: string): Promise<{ message: string }> {
        const user = await User.findOne({
            email,
            verificationOTP: otp,
            verificationExpires: { $gt: new Date() },
            isVerified: false,
        });

        if (!user) {
            throw new Error('Invalid or expired verification code');
        }

        // Mark as verified
        user.isVerified = true;
        user.verificationOTP = undefined;
        user.verificationExpires = undefined;
        await user.save();

        return { message: 'Email verified successfully! You can now login.' };
    }

    static async resendOTP(email: string): Promise<{ message: string }> {
        const user = await User.findOne({ email, isVerified: false });

        if (!user) {
            return { message: 'If the email exists, a verification code has been sent' };
        }

        // Generate new OTP
        const otp = generateOTP();
        user.verificationOTP = otp;
        user.verificationExpires = new Date(Date.now() + 10 * 60 * 1000);
        await user.save();

        // Send OTP email
        await sendVerificationOTP(email, otp);

        return { message: 'Verification code sent!' };
    }

    static async login(email: string, password: string): Promise<AuthResponse> {
        const user = await User.findOne({ email, isVerified: true });

        if (!user) {
            // Check if unverified
            const unverified = await User.findOne({ email, isVerified: false });
            if (unverified) {
                throw new Error('Please verify your email first');
            }
            throw new Error('Invalid email or password');
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            throw new Error('Invalid email or password');
        }

        const token = jwt.sign({ userId: user._id }, JWT_SECRET, {
            expiresIn: JWT_EXPIRES_IN,
        });

        return {
            user: {
                _id: user._id.toString(),
                username: user.username,
                email: user.email,
                avatar: user.avatar,
                isVerified: user.isVerified,
            },
            token,
        };
    }

    static async forgotPassword(email: string): Promise<void> {
        const user = await User.findOne({ email, isVerified: true });
        if (!user) return;

        const resetToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = new Date(Date.now() + 3600000);
        await user.save();

        await sendPasswordResetEmail(email, resetToken);
    }

    static async resetPassword(token: string, newPassword: string): Promise<void> {
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() },
        });

        if (!user) {
            throw new Error('Invalid or expired reset token');
        }

        user.password = await bcrypt.hash(newPassword, 12);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();
    }

    static async updateProfile(
        userId: string,
        data: { username?: string; avatar?: string }
    ): Promise<{ username: string; avatar?: string }> {
        const user = await User.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        if (data.username && data.username !== user.username) {
            const existingUser = await User.findOne({ username: data.username, isVerified: true });
            if (existingUser) {
                throw new Error('Username already taken');
            }
            user.username = data.username;
        }

        if (data.avatar) {
            user.avatar = data.avatar;
        }

        await user.save();
        return { username: user.username, avatar: user.avatar };
    }

    static verifyToken(token: string): { userId: string } {
        try {
            return jwt.verify(token, JWT_SECRET) as { userId: string };
        } catch {
            throw new Error('Invalid token');
        }
    }
}
