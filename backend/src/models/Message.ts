import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
    _id: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    content: string;
    mentions: string[];
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
    createdAt: Date;
}

const MessageSchema = new Schema<IMessage>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        content: {
            type: String,
            maxlength: 2000,
            default: '',
        },
        mentions: [{
            type: String,
        }],
        fileUrl: {
            type: String,
        },
        fileName: {
            type: String,
        },
        fileType: {
            type: String,
        },
    },
    {
        timestamps: true,
    }
);

// Index for efficient querying
MessageSchema.index({ createdAt: -1 });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
