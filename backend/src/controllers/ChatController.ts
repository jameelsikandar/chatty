import { Response } from 'express';
import { ChatService } from '../services/ChatService';
import { AuthRequest } from '../middleware/auth';

export class ChatController {
    static async getMessages(req: AuthRequest, res: Response): Promise<void> {
        try {
            const limit = parseInt(req.query.limit as string) || 50;
            const before = req.query.before as string | undefined;

            const messages = await ChatService.getMessages(req.userId!, limit, before);
            res.json({ messages });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to get messages';
            res.status(500).json({ message });
        }
    }

    static async sendMessage(req: AuthRequest, res: Response): Promise<void> {
        try {
            const { content, mentions = [], fileUrl, fileName, fileType } = req.body;

            if (!content?.trim() && !fileUrl) {
                res.status(400).json({ message: 'Message content or file is required' });
                return;
            }

            const message = await ChatService.sendMessage(req.userId!, {
                content: content?.trim() || '',
                mentions,
                fileUrl,
                fileName,
                fileType,
            });

            res.status(201).json(message);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to send message';
            res.status(500).json({ message });
        }
    }

    static async uploadFile(req: AuthRequest, res: Response): Promise<void> {
        try {
            if (!req.file) {
                res.status(400).json({ message: 'No file uploaded' });
                return;
            }

            const fileUrl = req.file.filename;
            const fileName = req.file.originalname;
            const fileType = req.file.mimetype;

            res.json({ fileUrl, fileName, fileType });
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Failed to upload file';
            res.status(500).json({ message });
        }
    }
}
