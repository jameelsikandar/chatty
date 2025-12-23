import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { FileText, Download, User, FileImage, FileVideo, File } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000';

interface MessageProps {
    message: {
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
    };
}

function formatTime(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    });
}

function parseMessageContent(content: string, mentions: string[], currentUsername: string): React.ReactNode[] {
    const mentionPattern = /@(\w+)/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match;
    let key = 0;

    while ((match = mentionPattern.exec(content)) !== null) {
        if (match.index > lastIndex) {
            parts.push(<span key={key++}>{content.slice(lastIndex, match.index)}</span>);
        }

        const mentionedUsername = match[1];
        const isMentioned = mentions.includes(mentionedUsername);
        const isCurrentUser = mentionedUsername.toLowerCase() === currentUsername.toLowerCase();

        parts.push(
            <span
                key={key++}
                className={cn(
                    'font-medium',
                    isMentioned && isCurrentUser
                        ? 'bg-[#00a884]/30 text-[#00a884] px-1 rounded'
                        : 'text-[#00a884]'
                )}
            >
                @{mentionedUsername}
            </span>
        );

        lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
        parts.push(<span key={key++}>{content.slice(lastIndex)}</span>);
    }

    return parts;
}

function getFileIcon(fileType: string) {
    if (fileType?.startsWith('image/')) return FileImage;
    if (fileType?.startsWith('video/')) return FileVideo;
    if (fileType?.includes('pdf')) return FileText;
    return File;
}

function getFileTypeLabel(fileType: string): string {
    if (fileType?.startsWith('image/')) return 'Image';
    if (fileType?.startsWith('video/')) return 'Video';
    if (fileType?.includes('pdf')) return 'PDF';
    if (fileType?.includes('word') || fileType?.includes('document')) return 'Document';
    if (fileType?.includes('excel') || fileType?.includes('spreadsheet')) return 'Spreadsheet';
    if (fileType?.includes('zip') || fileType?.includes('rar')) return 'Archive';
    return 'File';
}

function FileAttachment({ fileUrl, fileName, fileType, isOwn }: { fileUrl: string; fileName: string; fileType: string; isOwn: boolean }) {
    const fullUrl = `${API_BASE}/api/uploads/${fileUrl}`;
    const isImage = fileType?.startsWith('image/');
    const isVideo = fileType?.startsWith('video/');
    const FileIcon = getFileIcon(fileType);

    // Image preview
    if (isImage) {
        return (
            <div className="mt-1">
                <a href={fullUrl} target="_blank" rel="noopener noreferrer" className="block">
                    <img
                        src={fullUrl}
                        alt={fileName}
                        className="rounded-lg max-w-[250px] max-h-[200px] object-cover"
                        onError={(e) => {
                            e.currentTarget.style.display = 'none';
                        }}
                    />
                </a>
            </div>
        );
    }

    // Video preview
    if (isVideo) {
        return (
            <div className="mt-1">
                <video
                    src={fullUrl}
                    controls
                    className="rounded-lg max-w-[250px] max-h-[200px]"
                    preload="metadata"
                />
            </div>
        );
    }

    // Document / Other file types
    return (
        <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={fileName}
            className={cn(
                "flex items-center gap-3 mt-1 p-3 rounded-lg transition-colors max-w-[250px]",
                isOwn
                    ? "bg-[#00a884]/20 hover:bg-[#00a884]/30"
                    : "bg-[#f0f2f5] dark:bg-[#374045] hover:bg-[#e9edef] dark:hover:bg-[#3b4a54]"
            )}
        >
            <div className="w-10 h-10 bg-white/50 dark:bg-black/20 rounded-lg flex items-center justify-center shrink-0">
                <FileIcon className="w-5 h-5 text-[#00a884]" />
            </div>
            <div className="flex-1 min-w-0">
                <p className={cn("text-sm font-medium truncate", isOwn ? "text-white" : "text-[#111b21] dark:text-[#e9edef]")}>
                    {fileName}
                </p>
                <p className={cn("text-xs", isOwn ? "text-white/70" : "text-[#667781]")}>
                    {getFileTypeLabel(fileType)}
                </p>
            </div>
            <Download className={cn("w-4 h-4 shrink-0", isOwn ? "text-white/70" : "text-[#667781]")} />
        </a>
    );
}

export default function MessageBubble({ message }: MessageProps) {
    const { user } = useAuth();
    const isOwn = user?._id === message.userId._id;
    const isMentioned = user && message.mentions.includes(user.username);

    const avatarUrl = message.userId.avatar
        ? `${API_BASE}/api/uploads/${message.userId.avatar}`
        : undefined;

    return (
        <div
            className={cn(
                'flex gap-2 px-3 py-1',
                isOwn ? 'flex-row-reverse' : 'flex-row',
                isMentioned && !isOwn && 'bg-[#00a884]/5'
            )}
        >
            {/* Avatar - only show for others */}
            {!isOwn && (
                <Avatar className="w-8 h-8 shrink-0 mt-1">
                    {avatarUrl ? <AvatarImage src={avatarUrl} alt={message.userId.username} /> : null}
                    <AvatarFallback className="bg-[#00a884] text-white text-xs font-medium">
                        {message.userId.username?.[0]?.toUpperCase() || <User className="w-3 h-3" />}
                    </AvatarFallback>
                </Avatar>
            )}

            {/* Message Bubble */}
            <div
                className={cn(
                    'max-w-[75%] rounded-lg px-3 py-2 shadow-sm',
                    isOwn
                        ? 'bg-[#005c4b] text-white rounded-tr-none'
                        : 'bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-tl-none'
                )}
            >
                {/* Username - only for others */}
                {!isOwn && (
                    <p className="text-xs font-semibold text-[#00a884] mb-0.5">
                        @{message.userId.username}
                    </p>
                )}

                {/* Content */}
                {message.content && (
                    <p className="text-sm break-words whitespace-pre-wrap">
                        {parseMessageContent(message.content, message.mentions, user?.username || '')}
                    </p>
                )}

                {/* File attachment */}
                {message.fileUrl && message.fileName && message.fileType && (
                    <FileAttachment
                        fileUrl={message.fileUrl}
                        fileName={message.fileName}
                        fileType={message.fileType}
                        isOwn={isOwn}
                    />
                )}

                {/* Time */}
                <p className={cn(
                    'text-[10px] text-right mt-1',
                    isOwn ? 'text-white/60' : 'text-[#667781]'
                )}>
                    {formatTime(message.createdAt)}
                </p>
            </div>
        </div>
    );
}
