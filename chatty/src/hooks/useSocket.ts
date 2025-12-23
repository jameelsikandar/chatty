import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/context/AuthContext';

interface Message {
    _id: string;
    userId: {
        _id: string;
        username: string;
        avatar?: string;
    };
    content: string;
    mentions: string[];
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
    createdAt: string;
}

interface UseSocketOptions {
    onMessage?: (message: Message) => void;
    onTyping?: (data: { userId: string; username: string; isTyping: boolean }) => void;
    onOnlineCount?: (count: number) => void;
    onOnlineUsers?: (users: { _id: string; username: string; avatar?: string }[]) => void;
    onConnect?: () => void;
    onDisconnect?: () => void;
}

interface SendMessageData {
    content: string;
    mentions: string[];
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
}

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function useSocket(options: UseSocketOptions = {}) {
    const { token, user } = useAuth();
    const socketRef = useRef<Socket | null>(null);
    const optionsRef = useRef(options);

    // Keep options ref updated
    useEffect(() => {
        optionsRef.current = options;
    }, [options]);

    useEffect(() => {
        if (!token || !user) return;

        const socket = io(SOCKET_URL, {
            auth: { token },
            transports: ['websocket', 'polling'],
        });

        socketRef.current = socket;

        socket.on('connect', () => {
            console.log('Socket connected');
            optionsRef.current.onConnect?.();
        });

        socket.on('disconnect', () => {
            console.log('Socket disconnected');
            optionsRef.current.onDisconnect?.();
        });

        socket.on('message:new', (message: Message) => {
            optionsRef.current.onMessage?.(message);
        });

        socket.on('user:typing', (data: { userId: string; username: string; isTyping: boolean }) => {
            optionsRef.current.onTyping?.(data);
        });

        socket.on('online:count', (count: number) => {
            optionsRef.current.onOnlineCount?.(count);
        });

        socket.on('online:users', (users: { _id: string; username: string; avatar?: string }[]) => {
            optionsRef.current.onOnlineUsers?.(users);
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [token, user]);

    const sendMessage = useCallback((data: SendMessageData) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit('message:send', data);
        }
    }, []);

    const sendTyping = useCallback((isTyping: boolean) => {
        if (socketRef.current?.connected) {
            socketRef.current.emit('user:typing', { isTyping });
        }
    }, []);

    return {
        socket: socketRef.current,
        sendMessage,
        sendTyping,
        isConnected: socketRef.current?.connected ?? false,
    };
}
