import { Message } from '../models/Message';
import mongoose from 'mongoose';

interface MessageWithUser {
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

interface SendMessageData {
    content: string;
    mentions: string[];
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
}

export class ChatService {
    static async sendMessage(
        userId: string,
        data: SendMessageData
    ): Promise<MessageWithUser> {
        const message = await Message.create({
            userId: new mongoose.Types.ObjectId(userId),
            content: data.content,
            mentions: data.mentions,
            fileUrl: data.fileUrl,
            fileName: data.fileName,
            fileType: data.fileType,
        });

        // Populate user info
        const populatedMessage = await Message.findById(message._id)
            .populate('userId', 'username avatar')
            .lean();

        if (!populatedMessage) {
            throw new Error('Failed to create message');
        }

        return {
            _id: populatedMessage._id.toString(),
            userId: {
                _id: (populatedMessage.userId as any)._id.toString(),
                username: (populatedMessage.userId as any).username,
                avatar: (populatedMessage.userId as any).avatar,
            },
            content: populatedMessage.content,
            mentions: populatedMessage.mentions,
            fileUrl: populatedMessage.fileUrl,
            fileName: populatedMessage.fileName,
            fileType: populatedMessage.fileType,
            createdAt: populatedMessage.createdAt.toISOString(),
        };
    }

    static async getMessages(
        currentUserId: string,
        limit: number = 50,
        before?: string
    ): Promise<MessageWithUser[]> {
        const query: any = {
            $or: [
                { mentions: { $size: 0 } }, // Public messages (no mentions)
                { userId: new mongoose.Types.ObjectId(currentUserId) }, // Sent by me
                { mentions: { $in: [(await import('../models/User')).User.findById(currentUserId).then(u => u?.username)] } } // Mentioning me (need to match username)
            ]
        };

        // Note: The above query logic is slightly flawed because we store 'mentions' as strings (usernames), 
        // but we have userId. We need to fetch the username for the currentUserId to check mentions array.
        // Let's optimize: We should probably store mentions as UserIDs or stick to usernames. 
        // The current schema stores mentions as string[]. 
        // Let's first fetch the currentUser to get their username.

        // Actually, let's restructure the method slightly to get user first.
        const user = await (await import('../models/User')).User.findById(currentUserId);
        if (!user) throw new Error('User not found');

        const refinedQuery: any = {
            $and: [
                before ? { createdAt: { $lt: new Date(before) } } : {},
                {
                    $or: [
                        { mentions: { $size: 0 } },
                        { userId: new mongoose.Types.ObjectId(currentUserId) },
                        { mentions: user.username }
                    ]
                }
            ]
        };

        const messages = await Message.find(refinedQuery)
            .sort({ createdAt: -1 })
            .limit(limit)
            .populate('userId', 'username avatar')
            .lean();

        // Reverse to get chronological order and filter out messages with deleted users
        return messages
            .reverse()
            .filter((msg) => msg.userId && typeof msg.userId === 'object' && '_id' in msg.userId)
            .map((msg) => ({
                _id: msg._id.toString(),
                userId: {
                    _id: (msg.userId as any)._id.toString(),
                    username: (msg.userId as any).username || 'Deleted User',
                    avatar: (msg.userId as any).avatar,
                },
                content: msg.content,
                mentions: msg.mentions,
                fileUrl: msg.fileUrl,
                fileName: msg.fileName,
                fileType: msg.fileType,
                createdAt: msg.createdAt.toISOString(),
            }));
    }
}
