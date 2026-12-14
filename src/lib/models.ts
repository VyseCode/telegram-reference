import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

function reg<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 32 },
    bio: { type: String, default: "", trim: true, maxlength: 280 },
    avatarHue: { type: Number, default: 200, min: 0, max: 360 },
    lastSeenAt: { type: Date, default: Date.now },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
userSchema.index({ name: 1 });
export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = reg<UserDoc>("TwUser", userSchema);

const memberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    role: { type: String, enum: ["owner", "admin", "member"], default: "member" },
    joinedAt: { type: Date, default: Date.now },
    lastReadAt: { type: Date, default: null },
    muted: { type: Boolean, default: false },
  },
  { _id: false }
);

const chatSchema = new Schema(
  {
    type: { type: String, enum: ["dm", "group", "channel"], required: true },
    title: { type: String, default: "", trim: true, maxlength: 120 },
    description: { type: String, default: "", trim: true, maxlength: 500 },
    ownerId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    members: { type: [memberSchema], default: [] },
    memberCount: { type: Number, default: 0 },
    lastMessageAt: { type: Date, default: null },
    lastMessagePreview: { type: String, default: "", maxlength: 200 },
    pinnedMessageId: { type: Schema.Types.ObjectId, ref: "TwMessage", default: null },
    dmKey: { type: String, unique: true, sparse: true },
    seedKey: { type: String, unique: true, sparse: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true, strict: true }
);
chatSchema.index({ "members.userId": 1, lastMessageAt: -1 });
chatSchema.index({ type: 1, lastMessageAt: -1 });
export type ChatDoc = InferSchemaType<typeof chatSchema>;
export const Chat = reg<ChatDoc>("TwChat", chatSchema);

const reactionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    emoji: { type: String, required: true, maxlength: 8 },
  },
  { _id: false }
);

const pollOptionSchema = new Schema(
  {
    id: { type: String, required: true, maxlength: 40 },
    text: { type: String, required: true, trim: true, maxlength: 100 },
  },
  { _id: false }
);

const pollVoteSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    optionIds: { type: [String], default: [] },
  },
  { _id: false }
);

const pollSchema = new Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 300 },
    options: { type: [pollOptionSchema], default: [] },
    multipleAnswers: { type: Boolean, default: false },
    isQuiz: { type: Boolean, default: false },
    correctOptionId: { type: String, default: null },
    explanation: { type: String, default: "", trim: true, maxlength: 500 },
    closesAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    votes: { type: [pollVoteSchema], default: [] },
  },
  { _id: false }
);

const messageSchema = new Schema(
  {
    chatId: { type: Schema.Types.ObjectId, ref: "TwChat", required: true },
    authorId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    kind: { type: String, enum: ["text", "poll"], default: "text" },
    poll: { type: pollSchema, default: null },
    status: { type: String, enum: ["sent", "scheduled"], default: "sent" },
    scheduledFor: { type: Date, default: null },
    silent: { type: Boolean, default: false },
    body: { type: String, default: "", trim: true, maxlength: 4096 },
    replyToId: { type: Schema.Types.ObjectId, ref: "TwMessage", default: null },
    forwardedFromId: { type: Schema.Types.ObjectId, ref: "TwMessage", default: null },
    forwardedFromName: { type: String, default: "", maxlength: 120 },
    reactions: { type: [reactionSchema], default: [] },
    readBy: { type: [Schema.Types.ObjectId], default: [] },
    views: { type: Number, default: 0 },
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    seq: { type: Number, default: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
messageSchema.index({ chatId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ chatId: 1, seq: 1 });
messageSchema.index({ authorId: 1, createdAt: -1 });
messageSchema.index({ status: 1, scheduledFor: 1 });
messageSchema.index({ chatId: 1, status: 1, scheduledFor: 1 });
export type MessageDoc = InferSchemaType<typeof messageSchema>;
export const Message = reg<MessageDoc>("TwMessage", messageSchema);

const storySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "TwUser", required: true },
    caption: { type: String, default: "", trim: true, maxlength: 200 },
    hue: { type: Number, default: 200, min: 0, max: 360 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
storySchema.index({ userId: 1, createdAt: -1 });
export type StoryDoc = InferSchemaType<typeof storySchema>;
export const Story = reg<StoryDoc>("TwStory", storySchema);
