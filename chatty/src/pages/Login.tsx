import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginValues } from "@/lib/validations";
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MessageCircle, Mail, Lock, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function Login() {
    // Removed useState for email/password
    const [isLoading, setIsLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<LoginValues>({
        resolver: zodResolver(loginSchema),
    });

    const onSubmit = async (data: LoginValues) => {
        setIsLoading(true);

        try {
            await login(data.email, data.password);
            toast.success('Welcome back!');
            navigate('/chat');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Login failed');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#f0f2f5] dark:bg-[#111b21] p-4">
            <Card className="w-full max-w-sm bg-white dark:bg-[#202c33] border-0 shadow-xl">
                <CardHeader className="text-center pb-2">
                    <div className="mx-auto w-14 h-14 bg-[#00a884] rounded-2xl flex items-center justify-center mb-3">
                        <MessageCircle className="w-7 h-7 text-white" />
                    </div>
                    <CardTitle className="text-lg font-semibold text-[#111b21] dark:text-[#e9edef]">
                        Welcome back
                    </CardTitle>
                    <CardDescription className="text-[#667781] text-sm">
                        Sign in to continue chatting
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                        <div className="space-y-3">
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
                        </div>

                        <div className="text-right">
                            <Link
                                to="/forgot-password"
                                className="text-sm text-[#00a884] hover:text-[#008f72]"
                            >
                                Forgot password?
                            </Link>
                        </div>

                        <Button
                            type="submit"
                            disabled={isLoading}
                            className="w-full h-11 bg-[#00a884] hover:bg-[#008f72] text-white font-medium"
                        >
                            {isLoading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Signing in...
                                </>
                            ) : (
                                'Sign In'
                            )}
                        </Button>
                    </form>

                    <p className="mt-6 text-center text-sm text-[#667781]">
                        Don't have an account?{' '}
                        <Link to="/signup" className="text-[#00a884] hover:text-[#008f72] font-medium">
                            Sign up
                        </Link>
                    </p>
                </CardContent>
            </Card>
        </div>
    );
}
