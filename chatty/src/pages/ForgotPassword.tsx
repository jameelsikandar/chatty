import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/lib/validations";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageCircle, Mail, ArrowLeft, Loader2, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function ForgotPassword() {
    // Removed useState for email
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<ForgotPasswordValues>({
        resolver: zodResolver(forgotPasswordSchema),
    });

    const onSubmit = async (data: ForgotPasswordValues) => {
        setIsLoading(true);

        try {
            const res = await fetch(`${API_URL}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: data.email }),
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.message || 'Failed to send reset email');
            }

            setIsSubmitted(true);
            toast.success('Password reset email sent!');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to send reset email');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5] dark:bg-[#111b21] p-4">
            <Card className="w-full max-w-md bg-white dark:bg-[#202c33] border-[#e9edef] dark:border-[#2a3942] shadow-lg">
                <CardHeader className="text-center space-y-4">
                    <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${isSubmitted ? 'bg-[#00a884]/10' : 'bg-[#00a884]'
                        }`}>
                        {isSubmitted ? (
                            <CheckCircle className="w-8 h-8 text-[#00a884]" />
                        ) : (
                            <MessageCircle className="w-8 h-8 text-white" />
                        )}
                    </div>
                    <div>
                        <CardTitle className="text-xl font-semibold text-[#111b21] dark:text-[#e9edef]">
                            {isSubmitted ? 'Check your email' : 'Reset password'}
                        </CardTitle>
                        <CardDescription className="text-[#667781] dark:text-[#8696a0]">
                            {isSubmitted
                                ? 'We sent a password reset link to your email'
                                : 'Enter your email to receive a reset link'}
                        </CardDescription>
                    </div>
                </CardHeader>

                <CardContent>
                    {isSubmitted ? (
                        <div className="space-y-4">
                            <p className="text-sm text-[#667781] dark:text-[#8696a0] text-center">
                                Didn't receive the email? Check your spam folder or{' '}
                                <button
                                    onClick={() => setIsSubmitted(false)}
                                    className="text-[#00a884] hover:text-[#008f72] transition-colors"
                                >
                                    try again
                                </button>
                            </p>
                            <Link to="/login">
                                <Button
                                    variant="outline"
                                    className="w-full mt-4 border-[#e9edef] dark:border-[#2a3942] text-[#111b21] dark:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#2a3942]"
                                >
                                    <ArrowLeft className="w-4 h-4 mr-2" />
                                    Back to login
                                </Button>
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                            <div className="space-y-2">
                                <div className="space-y-1">
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#667781]" />
                                        <Input
                                            type="email"
                                            placeholder="Email"
                                            {...register("email")}
                                            className="pl-10 bg-[#f0f2f5] dark:bg-[#2a3942] border-[#e9edef] dark:border-[#2a3942] text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] focus:border-[#00a884]"
                                            aria-invalid={!!errors.email}
                                        />
                                    </div>
                                    {errors.email && (
                                        <p className="text-red-500 text-xs pl-4">{errors.email.message}</p>
                                    )}
                                </div>
                            </div>

                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="w-full bg-[#00a884] hover:bg-[#008f72] text-white font-medium py-5"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Sending...
                                    </>
                                ) : (
                                    'Send Reset Link'
                                )}
                            </Button>

                            <Link to="/login">
                                <Button
                                    variant="ghost"
                                    type="button"
                                    className="w-full text-[#667781] hover:text-[#111b21] dark:hover:text-[#e9edef] hover:bg-[#f0f2f5] dark:hover:bg-[#2a3942]"
                                >
                                    <ArrowLeft className="w-4 h-4 mr-2" />
                                    Back to login
                                </Button>
                            </Link>
                        </form>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
