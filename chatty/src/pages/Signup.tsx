import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupSchema, type SignupValues } from "@/lib/validations";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MessageCircle, Mail, Lock, User, Camera, Loader2, ArrowLeft, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

type Step = 'form' | 'otp';

export default function Signup() {
    const [step, setStep] = useState<Step>('form');
    // Removed individual state variables for form fields
    const [submittedEmail, setSubmittedEmail] = useState('');
    const [avatar, setAvatar] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [isResending, setIsResending] = useState(false);
    const [countdown, setCountdown] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<SignupValues>({
        resolver: zodResolver(signupSchema),
    });

    // Countdown timer for resend
    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [countdown]);

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setAvatar(file);
            const reader = new FileReader();
            reader.onloadend = () => setAvatarPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const onSubmit = async (data: SignupValues) => {
        setIsLoading(true);

        try {
            const formData = new FormData();
            formData.append('username', data.username);
            formData.append('email', data.email);
            formData.append('password', data.password);
            if (avatar) formData.append('avatar', avatar);

            const res = await fetch(`${API_URL}/auth/signup`, {
                method: 'POST',
                body: formData,
            });

            const resData = await res.json();

            if (!res.ok) throw new Error(resData.message || 'Signup failed');

            setSubmittedEmail(data.email);
            setStep('otp');
            setCountdown(60);
            toast.success('Verification code sent to your email!');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Signup failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        if (!/^\d*$/.test(value)) return;

        const newOtp = [...otp];
        newOtp[index] = value.slice(-1);
        setOtp(newOtp);

        // Auto-focus next input
        if (value && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleVerifyOtp = async () => {
        const otpCode = otp.join('');
        if (otpCode.length !== 6) {
            toast.error('Please enter the 6-digit code');
            return;
        }

        setIsLoading(true);

        try {
            const res = await fetch(`${API_URL}/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: submittedEmail, otp: otpCode }),
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.message || 'Verification failed');

            toast.success('Email verified! You can now login.');
            window.location.href = '/login';
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Verification failed');
            setOtp(['', '', '', '', '', '']);
        } finally {
            setIsLoading(false);
        }
    };

    const handleResendOtp = async () => {
        if (countdown > 0) return;

        setIsResending(true);

        try {
            const res = await fetch(`${API_URL}/auth/resend-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: submittedEmail }),
            });

            if (!res.ok) throw new Error('Failed to resend code');

            setCountdown(60);
            toast.success('New code sent!');
        } catch (error) {
            toast.error('Failed to resend code');
        } finally {
            setIsResending(false);
        }
    };

    // OTP Step
    if (step === 'otp') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5] dark:bg-[#111b21] p-4">
                <Card className="w-full max-w-sm bg-white dark:bg-[#202c33] border-0 shadow-xl">
                    <CardHeader className="text-center pb-2">
                        <div className="mx-auto w-14 h-14 bg-[#00a884] rounded-2xl flex items-center justify-center mb-3">
                            <Mail className="w-7 h-7 text-white" />
                        </div>
                        <CardTitle className="text-lg font-semibold text-[#111b21] dark:text-[#e9edef]">
                            Enter verification code
                        </CardTitle>
                        <CardDescription className="text-[#667781] text-sm">
                            We sent a 6-digit code to<br />
                            <span className="font-medium text-[#111b21] dark:text-[#e9edef]">{submittedEmail}</span>
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-6">
                        {/* OTP Input */}
                        <div className="flex justify-center gap-2">
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    ref={(el) => { otpInputRefs.current[index] = el; }}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleOtpChange(index, e.target.value)}
                                    onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                    className="w-11 h-12 text-center text-xl font-bold bg-[#f0f2f5] dark:bg-[#2a3942] border-2 border-transparent rounded-lg text-[#111b21] dark:text-[#e9edef] focus:border-[#00a884] focus:outline-none transition-colors"
                                />
                            ))}
                        </div>

                        <Button
                            onClick={handleVerifyOtp}
                            disabled={isLoading || otp.join('').length !== 6}
                            className="w-full h-11 bg-[#00a884] hover:bg-[#008f72] text-white font-medium"
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Verify'}
                        </Button>

                        <div className="text-center">
                            <button
                                onClick={handleResendOtp}
                                disabled={countdown > 0 || isResending}
                                className="text-sm text-[#00a884] hover:text-[#008f72] disabled:text-[#667781] disabled:cursor-not-allowed inline-flex items-center gap-1"
                            >
                                {isResending ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                    <RefreshCw className="w-3 h-3" />
                                )}
                                {countdown > 0 ? `Resend in ${countdown}s` : 'Resend code'}
                            </button>
                        </div>

                        <button
                            onClick={() => setStep('form')}
                            className="w-full text-sm text-[#667781] hover:text-[#111b21] dark:hover:text-[#e9edef] flex items-center justify-center gap-1"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Back to signup
                        </button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Signup Form
    return (
        <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5] dark:bg-[#111b21] p-4">
            <Card className="w-full max-w-sm bg-white dark:bg-[#202c33] border-0 shadow-xl">
                <CardHeader className="text-center pb-2">
                    <div className="mx-auto w-14 h-14 bg-[#00a884] rounded-2xl flex items-center justify-center mb-3">
                        <MessageCircle className="w-7 h-7 text-white" />
                    </div>
                    <CardTitle className="text-lg font-semibold text-[#111b21] dark:text-[#e9edef]">
                        Create your account
                    </CardTitle>
                    <CardDescription className="text-[#667781] text-sm">
                        Join the global conversation
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        {/* Avatar */}
                        <div className="flex justify-center">
                            <div
                                className="relative cursor-pointer group"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <Avatar className="w-16 h-16 ring-2 ring-[#00a884]/20 group-hover:ring-[#00a884]/50 transition-all">
                                    {avatarPreview ? (
                                        <AvatarImage src={avatarPreview} />
                                    ) : (
                                        <AvatarFallback className="bg-[#f0f2f5] dark:bg-[#2a3942]">
                                            <User className="w-6 h-6 text-[#667781]" />
                                        </AvatarFallback>
                                    )}
                                </Avatar>
                                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#00a884] rounded-full flex items-center justify-center shadow-lg">
                                    <Camera className="w-3 h-3 text-white" />
                                </div>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                    className="hidden"
                                />
                            </div>
                        </div>

                        {/* Inputs */}
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667781]" />
                                    <Input
                                        placeholder="Username"
                                        {...register("username")}
                                        className="pl-10 h-11 bg-[#f0f2f5] dark:bg-[#2a3942] border-0 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781]"
                                        aria-invalid={!!errors.username}
                                    />
                                </div>
                                {errors.username && (
                                    <p className="text-red-500 text-xs pl-4">{errors.username.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667781]" />
                                    <Input
                                        type="email"
                                        placeholder="Email"
                                        {...register("email")}
                                        className="pl-10 h-11 bg-[#f0f2f5] dark:bg-[#2a3942] border-0 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781]"
                                        aria-invalid={!!errors.email}
                                    />
                                </div>
                                {errors.email && (
                                    <p className="text-red-500 text-xs pl-4">{errors.email.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667781]" />
                                    <Input
                                        type="password"
                                        placeholder="Password"
                                        {...register("password")}
                                        className="pl-10 h-11 bg-[#f0f2f5] dark:bg-[#2a3942] border-0 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781]"
                                        aria-invalid={!!errors.password}
                                    />
                                </div>
                                {errors.password && (
                                    <p className="text-red-500 text-xs pl-4">{errors.password.message}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667781]" />
                                    <Input
                                        type="password"
                                        placeholder="Confirm password"
                                        {...register("confirmPassword")}
                                        className="pl-10 h-11 bg-[#f0f2f5] dark:bg-[#2a3942] border-0 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781]"
                                        aria-invalid={!!errors.confirmPassword}
                                    />
                                </div>
                                {errors.confirmPassword && (
                                    <p className="text-red-500 text-xs pl-4">{errors.confirmPassword.message}</p>
                                )}
                            </div>
                        </div>

                        <Button
                            type="submit"
                            disabled={isLoading}
                            className="w-full h-11 bg-[#00a884] hover:bg-[#008f72] text-white font-medium"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Creating account...
                                </>
                            ) : (
                                'Create Account'
                            )}
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-sm text-[#667781]">
                        Already have an account?{' '}
                        <Link to="/login" className="text-[#00a884] hover:text-[#008f72] font-medium">
                            Sign in
                        </Link>
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}
