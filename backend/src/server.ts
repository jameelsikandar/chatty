import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';

import authRoutes from './routes/auth';
import chatRoutes from './routes/chat';
import { AuthService } from './services/AuthService';
import { ChatService } from './services/ChatService';
import { User } from './models/User';

// Environment variables
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/chatty';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// Initialize Express app
const app = express();
const httpServer = createServer(app);

// Initialize Socket.io
const io = new SocketServer(httpServer, {
    cors: {
        origin: FRONTEND_URL,
        methods: ['GET', 'POST'],
        credentials: true,
    },
});

// Track online users
const onlineUsers = new Map<string, { oderId: string; username: string; avatar?: string }>();

// Middleware - helmet with relaxed settings for file serving
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginEmbedderPolicy: false,
}));
app.use(cors({
    origin: FRONTEND_URL,
    credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Serve uploaded files with CORS headers
app.use('/api/uploads', (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
}, express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.io authentication and events
io.use(async (socket, next) => {
    try {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication error'));
        }

        const decoded = AuthService.verifyToken(token);
        const user = await User.findById(decoded.userId).select('username avatar');

        if (!user) {
            return next(new Error('User not found'));
        }

        socket.data.userId = decoded.userId;
        socket.data.username = user.username;
        socket.data.avatar = user.avatar;
        next();
    } catch (error) {
        next(new Error('Authentication error'));
    }
});

interface MessageData {
    content: string;
    mentions: string[];
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
}

io.on('connection', (socket) => {
    const userId = socket.data.userId;
    const username = socket.data.username;

    console.log(`User connected: ${username} (${userId})`);

    // Add to online users
    onlineUsers.set(userId, { oderId: socket.id, username, avatar: (socket.data as any).avatar });

    // Broadcast online count and list to all clients
    io.emit('online:count', onlineUsers.size);
    io.emit('online:users', Array.from(onlineUsers.entries()).map(([id, data]) => ({
        _id: id,
        username: data.username,
        avatar: data.avatar
    })));

    // Handle new messages (with optional file)
    socket.on('message:send', async (data: MessageData) => {
        try {
            const message = await ChatService.sendMessage(userId, {
                content: data.content,
                mentions: data.mentions,
                fileUrl: data.fileUrl,
                fileName: data.fileName,
                fileType: data.fileType,
            });

            // If there are mentions, only send to sender and mentioned users
            if (data.mentions && data.mentions.length > 0) {
                // Send to sender
                socket.emit('message:new', message);

                // Send to mentioned users if they are online
                // We need to find userIds for the mentioned usernames
                const onlineUserValues = Array.from(onlineUsers.entries());

                data.mentions.forEach(mentionedUsername => {
                    // Find online user with this username
                    const found = onlineUserValues.find(([_, u]) => u.username === mentionedUsername);
                    if (found) {
                        const [foundUserId, foundData] = found;
                        // Don't send to sender again (already sent via socket.emit)
                        if (foundUserId !== userId) {
                            io.to(foundData.oderId).emit('message:new', message);
                        }
                    }
                });
            } else {
                // Public message - send to everyone
                io.emit('message:new', message);
            }
        } catch (error) {
            console.error('Error sending message:', error);
            socket.emit('error', { message: 'Failed to send message' });
        }
    });

    // Handle typing indicator
    socket.on('user:typing', (data: { isTyping: boolean }) => {
        socket.broadcast.emit('user:typing', {
            userId,
            username,
            isTyping: data.isTyping,
        });
    });

    // Handle disconnect
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${username} (${userId})`);
        onlineUsers.delete(userId);
        io.emit('online:count', onlineUsers.size);
        io.emit('online:users', Array.from(onlineUsers.entries()).map(([id, data]) => ({
            _id: id,
            username: data.username,
            avatar: data.avatar
        })));

        // Emit typing stopped on disconnect
        socket.broadcast.emit('user:typing', {
            userId,
            username,
            isTyping: false,
        });
    });
});

// Connect to MongoDB and start server
async function startServer() {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        httpServer.listen(PORT, () => {
            console.log(`🚀 Server running on http://localhost:${PORT}`);
            console.log(`🌍 World Chat backend ready!`);
        });
    } catch (error) {
        console.error('❌ Failed to connect to MongoDB:', error);
        process.exit(1);
    }
}

startServer();
