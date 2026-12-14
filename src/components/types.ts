export type PublicUser = {
  id: string; name: string; username: string; bio: string; avatarHue: number;
  email?: string; lastSeenAt: string | null; online: boolean;
};

export type ChatMember = { userId: string; role: string; name: string; username: string; avatarHue: number };

export type Chat = {
  id: string; type: "dm" | "group" | "channel"; title: string; description: string;
  ownerId: string; myRole: string | null; memberCount: number; members: ChatMember[];
  otherUser: { id: string; name: string; username: string; avatarHue: number } | null;
  lastMessageAt: string | null; lastMessagePreview: string;
  pinnedMessageId: string | null; unreadCount?: number; createdAt: string;
  pinnedMessage?: Message | null;
};

export type Reaction = { userId: string; emoji: string };

export type PollOptionResult = { id: string; text: string; votes: number; percent: number };

export type Poll = {
  question: string;
  options: PollOptionResult[];
  multipleAnswers: boolean;
  isQuiz: boolean;
  correctOptionId: string | null;
  explanation: string;
  closesAt: string | null;
  closedAt: string | null;
  closed: boolean;
  totalVoters: number;
  myOptionIds: string[];
};

export type Message = {
  id: string; chatId: string; authorId: string; authorName: string; authorUsername: string;
  kind: "text" | "poll";
  poll: Poll | null;
  status: "sent" | "scheduled";
  scheduledFor: string | null;
  silent: boolean;
  body: string; deleted: boolean; replyToId: string | null;
  forwardedFromId: string | null; forwardedFromName: string;
  reactions: Reaction[]; readBy: string[]; views: number;
  editedAt: string | null; seq: number; createdAt: string; updatedAt: string;
};

export type Story = {
  id: string; userId: string; userName: string; username: string; avatarHue: number;
  caption: string; hue: number; mine: boolean; createdAt: string;
};

export type SearchResults = {
  chats: Array<{ id: string; type: string; title: string; description: string; memberCount: number }>;
  people: PublicUser[];
  messages: Array<Message & { snippet: string }>;
};
