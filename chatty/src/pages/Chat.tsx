import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSocket } from '@/hooks/useSocket';
import MessageBubble from '@/components/MessageBubble';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
    MessageCircle,
    Send,
    Menu,
    LogOut,
    Loader2,
    Users,
    Paperclip,
    X,
    User,
    FileText,
    Image as ImageIcon,
    Camera,
} from 'lucide-react';
import { toast } from 'sonner';
import { signupSchema } from '@/lib/validations';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const API_BASE = API_URL.replace('/api', '');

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

const playMentionSound = () => {
    const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2teleQcLYYzG5rFlFhA7Zn6h0eC1ZRMOJ1lsdY6x0d65WxERN0ZRbImkytjKgkcLEl5hcYmeucbUxItrNBc7TlFhjKXA0M7Gkl4bOktQXoOaqbnHx6F5QCRIXFZzj6C4xMK1klQ=');
    audio.volume = 0.5;
    audio.play().catch(() => { });
};

export default function Chat() {
    const { user, logout, token, updateUser } = useAuth();
    const [messages, setMessages] = useState<Message[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [onlineCount, setOnlineCount] = useState(0);
    const [onlineUsers, setOnlineUsers] = useState<{ _id: string; username: string; avatar?: string }[]>([]);
    const [typingUsers, setTypingUsers] = useState<Map<string, string>>(new Map());
    const [isSending, setIsSending] = useState(false);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [newUsername, setNewUsername] = useState(user?.username || '');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [newAvatar, setNewAvatar] = useState<File | null>(null);
    const [newAvatarPreview, setNewAvatarPreview] = useState<string | null>(null);
    const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

    // Mention state
    const [showMentions, setShowMentions] = useState(false);
    const [mentionQuery, setMentionQuery] = useState('');


    const scrollRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const lastTypingRef = useRef(false);

    const handleNewMessage = useCallback((message: Message) => {
        setMessages((prev) => [...prev, message]);
        if (user && message.mentions.includes(user.username)) {
            playMentionSound();
            toast.info(`@${message.userId.username} mentioned you!`);
        }
    }, [user]);

    const handleTyping = useCallback((data: { userId: string; username: string; isTyping: boolean }) => {
        setTypingUsers((prev) => {
            const newMap = new Map(prev);
            if (data.isTyping) newMap.set(data.userId, data.username);
            else newMap.delete(data.userId);
            return newMap;
        });
    }, []);

    const { sendMessage, sendTyping } = useSocket({
        onMessage: handleNewMessage,
        onTyping: handleTyping,
        onOnlineCount: setOnlineCount,
        onOnlineUsers: setOnlineUsers,
    });

    useEffect(() => {
        if (!token) {
            setIsLoading(false);
            return;
        }

        const fetchMessages = async () => {
            try {
                const res = await fetch(`${API_URL}/chat/messages`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                    const data = await res.json();
                    setMessages(data.messages || []);
                } else {
                    console.error('Failed to fetch messages: HTTP', res.status);
                }
            } catch (error) {
                console.error('Failed to fetch messages:', error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchMessages();
    }, [token]);

    useEffect(() => {
        // Small timeout to ensure DOM has updated
        const timeoutId = setTimeout(() => {
            if (scrollRef.current) {
                scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
            }
        }, 50);
        return () => clearTimeout(timeoutId);
    }, [messages]);

    const handleInputChange = (value: string) => {
        setInputValue(value);

        // Check for mentio triggers
        const lastAt = value.lastIndexOf('@');
        if (lastAt !== -1 && lastAt < value.length) {
            // Check if there's a space after the @
            const textAfterAt = value.slice(lastAt + 1);
            if (!textAfterAt.includes(' ')) {
                setShowMentions(true);
                setMentionQuery(textAfterAt);
                // In a real app we'd calculate position, but for now fixed position is ok
            } else {
                setShowMentions(false);
            }
        } else {
            setShowMentions(false);
        }

        if (!lastTypingRef.current) {
            lastTypingRef.current = true;
            sendTyping(true);
        }
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            lastTypingRef.current = false;
            sendTyping(false);
        }, 2000);
    };

    const handleMentionSelect = (username: string) => {
        const lastAt = inputValue.lastIndexOf('@');
        const newValue = inputValue.substring(0, lastAt) + `@${username} ` + inputValue.substring(lastAt + mentionQuery.length + 1);
        setInputValue(newValue);
        setShowMentions(false);
        // Focus back to input would be good here
    };

    const extractMentions = (content: string): string[] => {
        const mentionPattern = /@(\w+)/g;
        const mentions: string[] = [];
        let match;
        while ((match = mentionPattern.exec(content)) !== null) mentions.push(match[1]);
        return [...new Set(mentions)];
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 100 * 1024 * 1024) {
                toast.error('File size must be less than 100MB');
                return;
            }
            setSelectedFile(file);
        }
    };

    const uploadFile = async (): Promise<{ fileUrl: string; fileName: string; fileType: string } | null> => {
        if (!selectedFile) return null;
        setIsUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', selectedFile);
            const res = await fetch(`${API_URL}/chat/upload`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });
            if (!res.ok) throw new Error('Upload failed');
            return await res.json();
        } catch {
            toast.error('Failed to upload file');
            return null;
        } finally {
            setIsUploading(false);
        }
    };

    const handleSend = async () => {
        if ((!inputValue.trim() && !selectedFile) || isSending) return;
        const content = inputValue.trim();
        const mentions = extractMentions(content);
        setIsSending(true);
        setInputValue('');
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        lastTypingRef.current = false;
        sendTyping(false);

        try {
            let fileData = null;
            if (selectedFile) {
                fileData = await uploadFile();
                setSelectedFile(null);
            }
            sendMessage({ content, mentions, fileUrl: fileData?.fileUrl, fileName: fileData?.fileName, fileType: fileData?.fileType });
        } catch {
            toast.error('Failed to send message');
            setInputValue(content);
        } finally {
            setIsSending(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Avatar must be less than 5MB');
                return;
            }
            setNewAvatar(file);
            const reader = new FileReader();
            reader.onloadend = () => setNewAvatarPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleUpdateProfile = async () => {
        if (!newUsername.trim() && !newAvatar) return;

        // specific validation using the shared schema for username
        if (newUsername.trim()) {
            const result = signupSchema.shape.username.safeParse(newUsername.trim());
            if (!result.success) {
                toast.error(result.error.issues[0].message);
                return;
            }
        }

        setIsUpdatingProfile(true);

        try {
            const formData = new FormData();
            if (newUsername.trim() && newUsername !== user?.username) {
                formData.append('username', newUsername.trim());
            }
            if (newAvatar) {
                formData.append('avatar', newAvatar);
            }

            const res = await fetch(`${API_URL}/auth/profile`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });

            if (!res.ok) {
                const error = await res.json();
                throw new Error(error.message);
            }

            const result = await res.json();
            updateUser({ username: result.username, avatar: result.avatar });
            setIsEditingProfile(false);
            setNewAvatar(null);
            setNewAvatarPreview(null);
            toast.success('Profile updated!');
        } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to update profile');
        } finally {
            setIsUpdatingProfile(false);
        }
    };

    const typingUsersArray = Array.from(typingUsers.values()).filter((u) => u !== user?.username);
    const avatarUrl = user?.avatar ? `${API_BASE}/api/uploads/${user.avatar}` : undefined;

    return (
        <div className="h-screen bg-[#efeae2] dark:bg-[#0b141a] flex overflow-hidden">
            {/* Mobile Menu */}
            <Sheet>
                <SheetTrigger asChild>
                    <Button variant="ghost" size="icon" className="lg:hidden fixed top-3 left-3 z-50 bg-white dark:bg-[#202c33] shadow-md">
                        <Menu className="w-5 h-5 text-[#667781]" />
                    </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0 bg-white dark:bg-[#111b21] border-0">
                    <Sidebar
                        user={user}
                        avatarUrl={avatarUrl}
                        onlineCount={onlineCount}
                        onlineUsers={onlineUsers}
                        logout={logout}
                        isEditingProfile={isEditingProfile}
                        setIsEditingProfile={setIsEditingProfile}
                        newUsername={newUsername}
                        setNewUsername={setNewUsername}
                        onUpdateProfile={handleUpdateProfile}
                        isUpdatingProfile={isUpdatingProfile}
                        avatarInputRef={avatarInputRef}
                        newAvatarPreview={newAvatarPreview}
                    />
                </SheetContent>
            </Sheet>

            {/* Desktop Sidebar */}
            <aside className="hidden lg:block w-72 bg-white dark:bg-[#111b21] border-r border-[#e9edef] dark:border-[#2a3942]">
                <Sidebar
                    user={user}
                    avatarUrl={avatarUrl}
                    onlineCount={onlineCount}
                    onlineUsers={onlineUsers}
                    logout={logout}
                    isEditingProfile={isEditingProfile}
                    setIsEditingProfile={setIsEditingProfile}
                    newUsername={newUsername}
                    setNewUsername={setNewUsername}
                    onUpdateProfile={handleUpdateProfile}
                    isUpdatingProfile={isUpdatingProfile}
                    avatarInputRef={avatarInputRef}
                    newAvatarPreview={newAvatarPreview}
                />
            </aside>

            {/* Hidden file input for avatar */}
            <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />

            {/* Chat Area */}
            <main className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <header className="h-14 bg-[#f0f2f5] dark:bg-[#202c33] border-b border-[#e9edef] dark:border-[#2a3942] flex items-center justify-between px-4">
                    <div className="flex items-center gap-3 ml-12 lg:ml-0">
                        <div className="w-10 h-10 bg-[#00a884] rounded-full flex items-center justify-center">
                            <MessageCircle className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="font-semibold text-[#111b21] dark:text-[#e9edef] text-sm">🌍 World Chat</h2>
                            <p className="text-xs text-[#667781]">Everyone can see messages</p>
                        </div>
                    </div>
                    <Badge className="bg-[#00a884] text-white border-0 gap-1 text-xs">
                        <Users className="w-3 h-3" />
                        {onlineCount}
                    </Badge>
                </header>

                {/* Messages */}
                <ScrollArea className="flex-1 h-0 min-h-0 overflow-hidden" ref={scrollRef}>
                    <div className="py-3">
                        {isLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-[#00a884]" />
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-20 text-[#667781]">
                                <MessageCircle className="w-12 h-12 mb-3 opacity-50" />
                                <p className="font-medium">No messages yet</p>
                                <p className="text-sm">Start the conversation!</p>
                            </div>
                        ) : (
                            messages.map((msg) => <MessageBubble key={msg._id} message={msg} />)
                        )}
                    </div>
                </ScrollArea>

                {/* Typing */}
                {typingUsersArray.length > 0 && (
                    <div className="px-4 py-1.5 bg-[#f0f2f5] dark:bg-[#202c33] text-xs text-[#667781]">
                        {typingUsersArray.length === 1 ? `${typingUsersArray[0]} is typing...` : `${typingUsersArray.length} people are typing...`}
                    </div>
                )}

                {/* File Preview */}
                {selectedFile && (
                    <div className="px-4 py-2 bg-[#f0f2f5] dark:bg-[#202c33] border-t border-[#e9edef] dark:border-[#2a3942]">
                        <div className="flex items-center gap-2 p-2 bg-white dark:bg-[#2a3942] rounded-lg">
                            <div className="w-8 h-8 bg-[#00a884]/10 rounded flex items-center justify-center">
                                {selectedFile.type.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-[#00a884]" /> : <FileText className="w-4 h-4 text-[#00a884]" />}
                            </div>
                            <span className="flex-1 text-sm text-[#111b21] dark:text-[#e9edef] truncate">{selectedFile.name}</span>
                            <Button variant="ghost" size="icon" onClick={() => setSelectedFile(null)} className="h-6 w-6">
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                )}

                {/* Input */}
                <div className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] relative">
                    {/* Mention Suggestions */}
                    {showMentions && (
                        <div className="absolute bottom-full left-14 mb-2 w-64 bg-white dark:bg-[#202c33] rounded-lg shadow-xl border border-[#e9edef] dark:border-[#2a3942] overflow-hidden z-50">
                            <div className="p-2 max-h-48 overflow-y-auto">
                                {onlineUsers
                                    .filter(u => u.username.toLowerCase().includes(mentionQuery.toLowerCase()) && u.username !== user?.username)
                                    .map(u => (
                                        <button
                                            key={u._id}
                                            onClick={() => handleMentionSelect(u.username)}
                                            className="w-full flex items-center gap-3 p-2 hover:bg-[#f0f2f5] dark:hover:bg-[#2a3942] rounded-md transition-colors text-left"
                                        >
                                            <Avatar className="w-8 h-8">
                                                {u.avatar ? <AvatarImage src={`${API_BASE}/api/uploads/${u.avatar}`} /> : null}
                                                <AvatarFallback className="bg-[#00a884] text-white text-xs">
                                                    {u.username[0].toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <p className="font-medium text-sm text-[#111b21] dark:text-[#e9edef]">@{u.username}</p>
                                            </div>
                                        </button>
                                    ))}
                                {onlineUsers.filter(u => u.username.toLowerCase().includes(mentionQuery.toLowerCase()) && u.username !== user?.username).length === 0 && (
                                    <div className="p-2 text-center text-xs text-[#667781]">No matching users found</div>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2 items-end">
                        <input ref={fileInputRef} type="file" onChange={handleFileSelect} className="hidden" accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip" />
                        <Button variant="ghost" size="icon" onClick={() => fileInputRef.current?.click()} className="h-10 w-10 text-[#667781] hover:text-[#00a884]">
                            <Paperclip className="w-5 h-5" />
                        </Button>
                        <Textarea
                            placeholder="Type a message..."
                            value={inputValue}
                            onChange={(e) => handleInputChange(e.target.value)}
                            onKeyDown={handleKeyPress}
                            className="min-h-[40px] max-h-24 resize-none bg-white dark:bg-[#2a3942] border-0 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] focus-visible:ring-0 rounded-lg text-sm"
                            rows={1}
                        />
                        <Button onClick={handleSend} disabled={(!inputValue.trim() && !selectedFile) || isSending || isUploading} className="h-10 w-10 bg-[#00a884] hover:bg-[#008f72] p-0">
                            {isSending || isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        </Button>
                    </div>
                </div>
            </main>
        </div>
    );
}

// Sidebar Component
interface SidebarProps {
    user: { _id: string; username: string; email: string; avatar?: string } | null;
    avatarUrl: string | undefined;
    onlineCount: number;
    onlineUsers: { _id: string; username: string; avatar?: string }[];
    logout: () => void;
    isEditingProfile: boolean;
    setIsEditingProfile: (v: boolean) => void;
    newUsername: string;
    setNewUsername: (v: string) => void;
    onUpdateProfile: () => void;
    isUpdatingProfile: boolean;
    avatarInputRef: React.RefObject<HTMLInputElement | null>;
    newAvatarPreview: string | null;
}

function Sidebar({
    user,
    avatarUrl,
    onlineCount,
    onlineUsers,
    logout,
    isEditingProfile,
    setIsEditingProfile,
    newUsername,
    setNewUsername,
    onUpdateProfile,
    isUpdatingProfile,
    avatarInputRef,
    newAvatarPreview,
}: SidebarProps) {
    const [searchQuery, setSearchQuery] = useState('');

    const filteredUsers = onlineUsers.filter(u =>
        u.username.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="p-4 bg-[#f0f2f5] dark:bg-[#202c33]">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#00a884] rounded-xl flex items-center justify-center">
                        <MessageCircle className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h1 className="font-bold text-[#111b21] dark:text-[#e9edef] text-sm">World Chat</h1>
                        <p className="text-xs text-[#667781]">Global room</p>
                    </div>
                </div>
            </div>

            {/* Profile */}
            <div className="p-4 border-b border-[#e9edef] dark:border-[#2a3942]">
                <div className="flex items-center gap-3">
                    <Avatar className="w-12 h-12">
                        {avatarUrl ? <AvatarImage src={avatarUrl} /> : null}
                        <AvatarFallback className="bg-[#00a884] text-white font-medium">
                            {user?.username?.[0]?.toUpperCase() || <User className="w-5 h-5" />}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[#111b21] dark:text-[#e9edef] text-sm truncate">@{user?.username}</p>
                        <p className="text-xs text-[#667781] truncate">{user?.email}</p>
                    </div>
                    <Dialog open={isEditingProfile} onOpenChange={setIsEditingProfile}>
                        <DialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-[#00a884] hover:text-[#008f72] text-xs">
                                Edit
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-white dark:bg-[#202c33] border-0 max-w-xs">
                            <DialogHeader>
                                <DialogTitle className="text-[#111b21] dark:text-[#e9edef]">Edit Profile</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 pt-2">
                                {/* Avatar Upload */}
                                <div className="flex justify-center">
                                    <div className="relative cursor-pointer group" onClick={() => avatarInputRef.current?.click()}>
                                        <Avatar className="w-20 h-20 ring-2 ring-[#00a884]/20 group-hover:ring-[#00a884] transition-all">
                                            {newAvatarPreview ? (
                                                <AvatarImage src={newAvatarPreview} />
                                            ) : avatarUrl ? (
                                                <AvatarImage src={avatarUrl} />
                                            ) : (
                                                <AvatarFallback className="bg-[#00a884] text-white text-xl">
                                                    {user?.username?.[0]?.toUpperCase() || <User className="w-8 h-8" />}
                                                </AvatarFallback>
                                            )}
                                        </Avatar>
                                        <div className="absolute bottom-0 right-0 w-7 h-7 bg-[#00a884] rounded-full flex items-center justify-center shadow-lg group-hover:bg-[#008f72] transition-colors">
                                            <Camera className="w-3.5 h-3.5 text-white" />
                                        </div>
                                    </div>
                                </div>
                                <p className="text-center text-xs text-[#667781]">Click to change photo</p>

                                {/* Username */}
                                <Input
                                    value={newUsername}
                                    onChange={(e) => setNewUsername(e.target.value)}
                                    placeholder="Username"
                                    className="bg-[#f0f2f5] dark:bg-[#2a3942] border-0"
                                />

                                <Button
                                    onClick={onUpdateProfile}
                                    disabled={isUpdatingProfile}
                                    className="w-full bg-[#00a884] hover:bg-[#008f72]"
                                >
                                    {isUpdatingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {/* Online Users Search */}
            <div className="p-3 bg-white dark:bg-[#111b21]">
                <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-lg flex items-center px-3 py-1.5 gap-2">
                    <Users className="w-4 h-4 text-[#667781]" />
                    <input
                        placeholder="Search online users..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="bg-transparent border-0 outline-none text-sm text-[#111b21] dark:text-[#e9edef] flex-1 placeholder:text-[#667781]"
                    />
                </div>
            </div>

            {/* Online Users List */}
            <div className="flex-1 min-h-0 overflow-hidden">
                <ScrollArea className="h-full">
                    <div className="p-2">
                        <p className="px-3 py-2 text-xs font-medium text-[#00a884] uppercase tracking-wider">
                            Online - {onlineCount}
                        </p>
                        <div className="space-y-1">
                            {filteredUsers.map(u => {
                                const uAvatarUrl = u.avatar ? `${API_BASE}/api/uploads/${u.avatar}` : undefined;
                                return (
                                    <div key={u._id} className="flex items-center gap-3 p-2 hover:bg-[#f0f2f5] dark:hover:bg-[#202c33] rounded-lg cursor-pointer transition-colors group">
                                        <div className="relative">
                                            <Avatar className="w-10 h-10">
                                                {uAvatarUrl ? <AvatarImage src={uAvatarUrl} /> : null}
                                                <AvatarFallback className="bg-[#00a884] text-white">
                                                    {u.username[0].toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <span className="absolute bottom-0 right-0 w-3 h-3 bg-[#00a884] border-2 border-white dark:border-[#111b21] rounded-full"></span>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-[#111b21] dark:text-[#e9edef] text-sm truncate">@{u.username}</p>
                                            <p className="text-xs text-[#667781] truncate group-hover:text-[#00a884]">Online</p>
                                        </div>
                                    </div>
                                );
                            })}
                            {filteredUsers.length === 0 && (
                                <div className="p-4 text-center text-[#667781] text-xs">
                                    No users found
                                </div>
                            )}
                        </div>
                    </div>
                </ScrollArea>
            </div>

            {/* Logout */}
            <div className="p-4 border-t border-[#e9edef] dark:border-[#2a3942]">
                <Button variant="ghost" onClick={logout} className="w-full justify-start text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">
                    <LogOut className="w-4 h-4 mr-2" />
                    Sign out
                </Button>
            </div>
        </div>
    );
}
