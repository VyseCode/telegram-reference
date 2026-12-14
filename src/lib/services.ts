import mongoose from "mongoose";
import { connectDB } from "./db";
import { User, Chat, Message, Story } from "./models";
import { badRequest, conflict, forbidden, notFound } from "./errors";
import { hashPassword, verifyPassword } from "./auth";
import { escapeRegex } from "./search";
import { clampLimit, decodeCursor, encodeCursor } from "./pagination";
import { publicUser, serializeMessage } from "./serialize";
import { publish } from "./events";
import { applyVote, buildPollDoc, pollIsClosed, pollPreview, type PollDocLike, type PollInput } from "./polls";
import { compareScheduled, dueScheduled, validateScheduledFor } from "./scheduling";

export { buildPollDoc, pollPreview } from "./polls";
export type { PollInput } from "./polls";

type Member = { userId: mongoose.Types.ObjectId; role: string; joinedAt?: Date; lastReadAt?: Date | null; muted?: boolean };
type ChatLean = {
  _id: mongoose.Types.ObjectId; type: string; title: string; description: string;
  ownerId: mongoose.Types.ObjectId; members: Member[]; memberCount: number;
  lastMessageAt: Date | null; lastMessagePreview: string;
  pinnedMessageId: mongoose.Types.ObjectId | null; createdAt: Date; updatedAt: Date;
};

function isMember(chat: ChatLean, userId: string) {
  return chat.members.some((m) => String(m.userId) === userId);
}
function myMember(chat: ChatLean, userId: string): Member | undefined {
  return chat.members.find((m) => String(m.userId) === userId);
}
function isAdminOrOwner(chat: ChatLean, userId: string) {
  if (String(chat.ownerId) === userId) return true;
  const m = myMember(chat, userId);
  return !!m && (m.role === "admin" || m.role === "owner");
}

async function loadChatVisible(chatId: string, userId: string): Promise<ChatLean> {
  await connectDB();
  const chat = (await Chat.findById(chatId).lean()) as unknown as ChatLean | null;
  if (!chat || !isMember(chat, userId)) throw notFound("Chat not found");
  return chat;
}

async function hydrateUsers(ids: string[]) {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return new Map<string, { name: string; username: string; avatarHue: number; bio: string; lastSeenAt: Date | null }>();
  const docs = await User.find({ _id: { $in: uniq } }).select("name username avatarHue bio lastSeenAt").lean();
  const map = new Map<string, { name: string; username: string; avatarHue: number; bio: string; lastSeenAt: Date | null }>();
  for (const d of docs) map.set(String(d._id), { name: d.name, username: d.username, avatarHue: d.avatarHue ?? 200, bio: d.bio ?? "", lastSeenAt: d.lastSeenAt ?? null });
  return map;
}

/**
 * Lazily promote due scheduled messages in a chat: flip status to "sent",
 * assign the next per-chat seq values in scheduled-time order, and refresh
 * the chat preview. Idempotent — the status filter makes repeat calls no-ops.
 * Returns the promoted message ids.
 */
export async function promoteDueScheduled(chatId: string, now: Date = new Date()): Promise<string[]> {
  const due = await Message.find({ chatId, status: "scheduled", scheduledFor: { $lte: now } })
    .select("_id chatId authorId status scheduledFor seq")
    .lean();
  const ready = dueScheduled(due as never, now).sort(compareScheduled);
  if (!ready.length) return [];
  const promoted: string[] = [];
  for (const m of ready) {
    const updated = await Chat.findOneAndUpdate({ _id: chatId }, { $inc: { seq: 1 } }, { new: true }).select("seq").lean();
    const seq = (updated as unknown as { seq: number })?.seq ?? 0;
    const res = await Message.updateOne(
      { _id: m._id, status: "scheduled" },
      { $set: { status: "sent", seq, createdAt: now, updatedAt: now } }
    );
    if (res.modifiedCount > 0) promoted.push(String(m._id));
  }
  if (promoted.length) {
    const last = await Message.findOne({ _id: promoted[promoted.length - 1] }).select("body kind poll createdAt").lean();
    if (last) {
      const preview = (last as unknown as PollMessageLean).kind === "poll" && (last as unknown as PollMessageLean).poll
        ? pollPreview((last as unknown as PollMessageLean).poll as PollDocLike)
        : String(last.body ?? "").slice(0, 200);
      await Chat.updateOne({ _id: chatId }, { $set: { lastMessageAt: (last as { createdAt: Date }).createdAt, lastMessagePreview: preview } });
    }
    publish({ type: "message.scheduled.promoted", entity: { chatId, ids: promoted } });
  }
  return promoted;
}

function dmTitle(chat: ChatLean, userId: string, users: Map<string, { name: string }>) {
  if (chat.type !== "dm") return chat.title;
  const other = chat.members.find((m) => String(m.userId) !== userId);
  if (!other) return "Saved Messages";
  return users.get(String(other.userId))?.name ?? chat.title ?? "Chat";
}

export async function registerUser(input: { email: string; password: string; name: string; username: string }) {
  await connectDB();
  const existing = await User.findOne({ $or: [{ email: input.email }, { username: input.username }] }).select("_id").lean();
  if (existing) throw conflict("Email or username already taken");
  const passwordHash = await hashPassword(input.password);
  const hue = [...input.username].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 0);
  const user = await User.create({ email: input.email, passwordHash, name: input.name, username: input.username, avatarHue: hue, bio: "" });
  // Saved Messages self-chat
  const dmKey = [String(user._id), String(user._id)].sort().join("_");
  await Chat.updateOne(
    { dmKey },
    { $setOnInsert: { type: "dm", title: "Saved Messages", ownerId: user._id, members: [{ userId: user._id, role: "owner" }], memberCount: 1, dmKey } },
    { upsert: true }
  );
  return publicUser(user.toObject() as never);
}

export async function loginUser(input: { email: string; password: string }) {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select("+passwordHash").lean();
  if (!user) throw new (await import("./errors")).ApiError(401, "unauthorized", "Invalid credentials");
  const okPw = await verifyPassword(input.password, user.passwordHash);
  if (!okPw) throw new (await import("./errors")).ApiError(401, "unauthorized", "Invalid credentials");
  await User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } });
  return publicUser({ ...user, lastSeenAt: new Date() });
}

export async function getMe(userId: string) {
  await connectDB();
  const u = await User.findById(userId).lean();
  if (!u) return null;
  return publicUser(u);
}

export async function updateMe(userId: string, patch: { name?: string; username?: string; bio?: string; avatarHue?: number }) {
  await connectDB();
  if (patch.username) {
    const dup = await User.findOne({ username: patch.username, _id: { $ne: userId } }).select("_id").lean();
    if (dup) throw conflict("Username already taken");
  }
  const updated = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true }).lean();
  if (!updated) throw notFound("User not found");
  return publicUser(updated);
}

export async function listUsers(userId: string, q: string) {
  await connectDB();
  const filter: Record<string, unknown> = { _id: { $ne: userId } };
  if (q.length >= 2) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ name: rx }, { username: rx }];
  }
  const docs = await User.find(filter).select("name username bio avatarHue lastSeenAt email").sort({ name: 1 }).limit(50).lean();
  return docs.map((d) => publicUser(d));
}

export async function createChat(userId: string, input: { type: string; title?: string; description?: string; memberIds?: string[]; userId?: string }) {
  await connectDB();
  if (input.type === "dm") {
    const otherId = input.userId as string;
    if (otherId === userId) {
      const dmKey = [userId, userId].sort().join("_");
      let chat = await Chat.findOne({ dmKey }).lean();
      if (!chat) {
        chat = await Chat.create({ type: "dm", title: "Saved Messages", ownerId: userId, members: [{ userId, role: "owner" }], memberCount: 1, dmKey });
      }
      return serializeChat(chat as never, userId, new Map());
    }
    const other = await User.findById(otherId).select("_id").lean();
    if (!other) throw notFound("User not found");
    const dmKey = [userId, otherId].sort().join("_");
    let chat = await Chat.findOne({ dmKey }).lean();
    if (!chat) {
      chat = await Chat.create({
        type: "dm", title: "", ownerId: userId,
        members: [{ userId, role: "owner" }, { userId: otherId, role: "member" }],
        memberCount: 2, dmKey,
      });
    }
    const users = await hydrateUsers([userId, otherId]);
    return serializeChat(chat as never, userId, users);
  }
  const memberIds = [...new Set([userId, ...(input.memberIds ?? [])])];
  if (memberIds.length < 1) throw badRequest("At least one member is required");
  const members = memberIds.map((id) => ({ userId: id, role: id === userId ? "owner" : "member" }));
  const chat = await Chat.create({
    type: input.type as "group" | "channel", title: (input.title ?? "").trim(), description: (input.description ?? "").trim(),
    ownerId: userId, members, memberCount: members.length,
  });
  publish({ type: "chat.created", entity: { id: String(chat._id) } });
  return serializeChat(chat.toObject() as never, userId, new Map());
}

function serializeChat(chat: ChatLean, userId: string, users: Map<string, { name: string; username?: string; avatarHue?: number }>) {
  const me = myMember(chat, userId);
  const other = chat.type === "dm" ? chat.members.find((m) => String(m.userId) !== userId) : undefined;
  const otherInfo = other ? users.get(String(other.userId)) : undefined;
  return {
    id: String(chat._id),
    type: chat.type,
    title: dmTitle(chat, userId, users as Map<string, { name: string }>),
    description: chat.description ?? "",
    ownerId: String(chat.ownerId),
    myRole: me?.role ?? null,
    memberCount: chat.memberCount,
    members: chat.members.map((m) => ({
      userId: String(m.userId),
      role: m.role,
      name: users.get(String(m.userId))?.name ?? "",
      username: users.get(String(m.userId))?.username ?? "",
      avatarHue: users.get(String(m.userId))?.avatarHue ?? 200,
    })),
    otherUser: other ? { id: String(other.userId), name: otherInfo?.name ?? "", username: otherInfo?.username ?? "", avatarHue: otherInfo?.avatarHue ?? 200 } : null,
    lastMessageAt: chat.lastMessageAt ? new Date(chat.lastMessageAt).toISOString() : null,
    lastMessagePreview: chat.lastMessagePreview ?? "",
    pinnedMessageId: chat.pinnedMessageId ? String(chat.pinnedMessageId) : null,
    createdAt: new Date(chat.createdAt).toISOString(),
  };
}

export async function listChats(userId: string) {
  await connectDB();
  // Promote any due scheduled messages across my chats so previews/unread
  // counts reflect deliveries without a background worker.
  const myChatIds = await Chat.find({ "members.userId": userId }).select("_id").lean();
  for (const c of myChatIds) await promoteDueScheduled(String(c._id));
  const chats = (await Chat.find({ "members.userId": userId }).sort({ lastMessageAt: -1, updatedAt: -1 }).limit(200).lean()) as unknown as ChatLean[];
  const ids = new Set<string>();
  for (const c of chats) for (const m of c.members) ids.add(String(m.userId));
  const users = await hydrateUsers([...ids]);
  // unread counts: messages after my lastReadAt, not mine, not deleted
  const unread = new Map<string, number>();
  if (chats.length) {
    const msgs = await Message.find({
      chatId: { $in: chats.map((c) => c._id) },
      authorId: { $ne: userId },
      deletedAt: null,
      status: { $ne: "scheduled" },
    }).select("chatId createdAt").lean();
    for (const c of chats) {
      const me = myMember(c, userId);
      const since = me?.lastReadAt ? new Date(me.lastReadAt).getTime() : 0;
      let n = 0;
      for (const m of msgs) if (String(m.chatId) === String(c._id) && new Date(m.createdAt).getTime() > since) n++;
      unread.set(String(c._id), n);
    }
  }
  return chats.map((c) => ({ ...serializeChat(c, userId, users), unreadCount: unread.get(String(c._id)) ?? 0 }));
}

export async function getChat(userId: string, chatId: string) {
  const chat = await loadChatVisible(chatId, userId);
  const users = await hydrateUsers(chat.members.map((m) => String(m.userId)));
  let pinned: ReturnType<typeof serializeMessage> | null = null;
  if (chat.pinnedMessageId) {
    const pm = await Message.findById(chat.pinnedMessageId).lean();
    if (pm && !pm.deletedAt) {
      const au = await hydrateUsers([String(pm.authorId)]);
      pinned = serializeMessage(pm as never, au.get(String(pm.authorId)) ?? null, userId);
    }
  }
  return { ...serializeChat(chat, userId, users), pinnedMessage: pinned };
}

export async function updateChat(userId: string, chatId: string, patch: { title?: string; description?: string }) {
  const chat = await loadChatVisible(chatId, userId);
  if (!isAdminOrOwner(chat, userId)) throw forbidden("Only admins can edit this chat");
  const updated = await Chat.findByIdAndUpdate(chatId, { $set: patch }, { new: true }).lean();
  const users = await hydrateUsers((updated as unknown as ChatLean).members.map((m) => String(m.userId)));
  return serializeChat(updated as never, userId, users);
}

export async function addMembers(userId: string, chatId: string, userIds: string[]) {
  const chat = await loadChatVisible(chatId, userId);
  if (chat.type === "dm") throw badRequest("Cannot add members to a DM");
  if (!isAdminOrOwner(chat, userId)) throw forbidden("Only admins can add members");
  const existing = new Set(chat.members.map((m) => String(m.userId)));
  const toAdd = [...new Set(userIds)].filter((id) => !existing.has(id));
  if (toAdd.length) {
    await Chat.updateOne({ _id: chatId }, { $push: { members: { $each: toAdd.map((id) => ({ userId: id, role: "member" })) } }, $inc: { memberCount: toAdd.length } });
  }
  return getChat(userId, chatId);
}

export async function removeMember(userId: string, chatId: string, targetId: string) {
  const chat = await loadChatVisible(chatId, userId);
  if (chat.type === "dm") throw badRequest("Cannot remove members from a DM");
  const isSelf = targetId === userId;
  if (!isSelf && !isAdminOrOwner(chat, userId)) throw forbidden("Only admins can remove members");
  if (String(chat.ownerId) === targetId && !isSelf) throw forbidden("Cannot remove the owner");
  await Chat.updateOne({ _id: chatId }, { $pull: { members: { userId: targetId } }, $inc: { memberCount: -1 } });
  return { removed: true };
}

export async function setMemberRole(userId: string, chatId: string, targetId: string, role: string) {
  const chat = await loadChatVisible(chatId, userId);
  if (String(chat.ownerId) !== userId) throw forbidden("Only the owner can change roles");
  await Chat.updateOne({ _id: chatId, "members.userId": targetId }, { $set: { "members.$.role": role } });
  return getChat(userId, chatId);
}

export async function leaveChat(userId: string, chatId: string) {
  const chat = await loadChatVisible(chatId, userId);
  if (String(chat.ownerId) === userId && chat.type !== "dm") {
    // transfer ownership to first admin/member if any
    const next = chat.members.find((m) => String(m.userId) !== userId);
    if (next) {
      await Chat.updateOne({ _id: chatId }, { $set: { ownerId: next.userId, "members.$[m].role": "owner" } }, { arrayFilters: [{ "m.userId": next.userId }] });
    }
  }
  await Chat.updateOne({ _id: chatId }, { $pull: { members: { userId } }, $inc: { memberCount: -1 } });
  return { left: true };
}

export async function joinChat(userId: string, chatId: string) {
  await connectDB();
  const chat = (await Chat.findById(chatId).lean()) as unknown as ChatLean | null;
  if (!chat || chat.type === "dm") throw notFound("Chat not found");
  if (isMember(chat, userId)) return getChat(userId, chatId);
  await Chat.updateOne({ _id: chatId }, { $push: { members: { userId, role: "member" } }, $inc: { memberCount: 1 } });
  return getChat(userId, chatId);
}

export async function listMessages(userId: string, chatId: string, cursorRaw: string | null, limitRaw: string | null) {
  const chat = await loadChatVisible(chatId, userId);
  await connectDB();
  await promoteDueScheduled(chatId);
  const limit = clampLimit(limitRaw, 40, 100);
  const cursor = decodeCursor(cursorRaw);
  const filter: Record<string, unknown> = { chatId, status: { $ne: "scheduled" } };
  if (cursor) {
    filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor.id } }];
  }
  const docs = await Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const authorIds = page.map((d) => String(d.authorId));
  const users = await hydrateUsers(authorIds);
  const messages = page.map((d) => serializeMessage(d as never, users.get(String(d.authorId)) ?? null, userId)).reverse();
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor(last.createdAt, String(last._id)) : null;
  // channel view bump (fire-and-forget-ish, awaited but cheap)
  if (chat.type === "channel" && page.length) {
    await Message.updateMany({ _id: { $in: page.map((d) => d._id) } }, { $inc: { views: 1 } });
  }
  return { messages, nextCursor, chatType: chat.type };
}

export async function sendMessage(userId: string, chatId: string, input: { body?: string; kind?: "text" | "poll"; poll?: PollInput; scheduledFor?: string; silent?: boolean; replyToId?: string; clientMutationId?: string }) {
  const chat = await loadChatVisible(chatId, userId);
  if (chat.type === "channel" && !isAdminOrOwner(chat, userId)) throw forbidden("Only channel admins can post");
  await connectDB();
  const kind = input.kind ?? "text";
  let scheduledAt: Date | null = null;
  if (input.scheduledFor) {
    if (kind === "poll") throw badRequest("Polls cannot be scheduled");
    if (input.replyToId) throw badRequest("Scheduled messages cannot be replies");
    const v = validateScheduledFor(input.scheduledFor);
    if (!v.ok) throw badRequest(v.message);
    scheduledAt = v.at;
  }
  let replyToId: string | null = null;
  if (input.replyToId) {
    const target = await Message.findOne({ _id: input.replyToId, chatId, status: { $ne: "scheduled" } }).select("_id").lean();
    if (!target) throw badRequest("Reply target not found in this chat");
    replyToId = input.replyToId;
  }
  const pollDoc = kind === "poll" && input.poll ? buildPollDoc(input.poll) : null;
  const body = kind === "poll" && pollDoc ? pollDoc.question : (input.body ?? "").trim();
  const silent = !!input.silent;
  if (scheduledAt) {
    // Scheduled messages are author-only until due: no seq, no preview bump,
    // no publish fan-out. Promotion assigns seq/preview lazily on read.
    const msg = await Message.create({
      chatId, authorId: userId, kind: "text", poll: null, body,
      status: "scheduled", scheduledFor: scheduledAt, silent, replyToId: null, seq: 0,
    });
    const users = await hydrateUsers([userId]);
    const serialized = serializeMessage(msg.toObject() as never, users.get(userId) ?? null, userId);
    publish({ type: "message.scheduled", entity: serialized, clientMutationId: input.clientMutationId });
    return serialized;
  }
  const updated = await Chat.findOneAndUpdate({ _id: chatId }, { $inc: { seq: 1 } }, { new: true }).select("seq").lean();
  const seq = (updated as unknown as { seq: number })?.seq ?? 1;
  const msg = await Message.create({
    chatId, authorId: userId, kind, poll: pollDoc, body, replyToId, seq, silent,
  });
  const preview = pollDoc ? pollPreview(pollDoc) : body.slice(0, 200);
  await Chat.updateOne({ _id: chatId }, { $set: { lastMessageAt: msg.createdAt, lastMessagePreview: preview } });
  const users = await hydrateUsers([userId]);
  const serialized = serializeMessage(msg.toObject() as never, users.get(userId) ?? null, userId);
  publish({ type: "message.created", entity: serialized, clientMutationId: input.clientMutationId });
  return serialized;
}

export async function listScheduledMessages(userId: string, chatId: string) {
  const chat = await loadChatVisible(chatId, userId);
  void chat;
  await connectDB();
  await promoteDueScheduled(chatId);
  const docs = await Message.find({ chatId, authorId: userId, status: "scheduled", deletedAt: null })
    .sort({ scheduledFor: 1, _id: 1 })
    .lean();
  const users = await hydrateUsers([userId]);
  return docs.map((d) => serializeMessage(d as never, users.get(userId) ?? null, userId));
}

async function loadScheduledOwned(messageId: string, userId: string) {
  await connectDB();
  const msg = await Message.findById(messageId).lean();
  // Ownership-hiding: scheduled messages are invisible to everyone but the
  // author, so any other viewer (or a non-scheduled id) gets a plain 404.
  if (!msg || String(msg.authorId) !== userId || (msg as unknown as { status?: string }).status !== "scheduled") {
    throw notFound("Message not found");
  }
  return msg;
}

export async function rescheduleMessage(userId: string, messageId: string, patch: { body?: string; scheduledFor?: string; silent?: boolean }) {
  const msg = await loadScheduledOwned(messageId, userId);
  const set: Record<string, unknown> = {};
  if (patch.body !== undefined) set.body = patch.body.trim();
  if (patch.silent !== undefined) set.silent = patch.silent;
  if (patch.scheduledFor !== undefined) {
    const v = validateScheduledFor(patch.scheduledFor);
    if (!v.ok) throw badRequest(v.message);
    set.scheduledFor = v.at;
  }
  const updated = await Message.findByIdAndUpdate(messageId, { $set: set }, { new: true }).lean();
  void msg;
  const users = await hydrateUsers([userId]);
  return serializeMessage(updated as never, users.get(userId) ?? null, userId);
}

export async function cancelScheduledMessage(userId: string, messageId: string) {
  await loadScheduledOwned(messageId, userId);
  await Message.deleteOne({ _id: messageId });
  return { cancelled: true, id: messageId };
}

type PollMessageLean = {
  _id: mongoose.Types.ObjectId; chatId: mongoose.Types.ObjectId; authorId: mongoose.Types.ObjectId;
  kind?: string; poll?: PollDocLike | null; deletedAt?: Date | null;
};

async function loadPollMessage(messageId: string, userId: string) {
  const { msg, chat } = await loadMessageVisible(messageId, userId);
  const m = msg as unknown as PollMessageLean;
  if (m.deletedAt) throw badRequest("Message is deleted");
  if (m.kind !== "poll" || !m.poll) throw badRequest("Message is not a poll");
  return { msg: m, chat };
}

export async function voteOnPoll(userId: string, messageId: string, optionIds: string[]) {
  const { msg } = await loadPollMessage(messageId, userId);
  const poll = msg.poll as PollDocLike;
  if (pollIsClosed(poll)) throw badRequest("This poll is closed");
  const next = applyVote(poll, userId, optionIds);
  if (!next) {
    const validIds = new Set(poll.options.map((o) => o.id));
    if (optionIds.some((id) => !validIds.has(id))) throw badRequest("Unknown poll option");
    throw badRequest(poll.multipleAnswers ? "Invalid option selection" : "Select exactly one option");
  }
  const updated = await Message.findByIdAndUpdate(messageId, { $set: { "poll.votes": next } }, { new: true }).lean();
  const users = await hydrateUsers([String(updated!.authorId)]);
  return serializeMessage(updated as never, users.get(String(updated!.authorId)) ?? null, userId);
}

export async function closePoll(userId: string, messageId: string) {
  const { msg, chat } = await loadPollMessage(messageId, userId);
  const isAuthor = String(msg.authorId) === userId;
  if (!isAuthor && !isAdminOrOwner(chat, userId)) throw forbidden("Only the poll author or a chat admin can close this poll");
  const poll = msg.poll as PollDocLike;
  if (!poll.closedAt) {
    await Message.updateOne({ _id: messageId }, { $set: { "poll.closedAt": new Date() } });
  }
  const updated = await Message.findById(messageId).lean();
  const users = await hydrateUsers([String(updated!.authorId)]);
  return serializeMessage(updated as never, users.get(String(updated!.authorId)) ?? null, userId);
}

async function loadMessageVisible(messageId: string, userId: string) {
  await connectDB();
  const msg = await Message.findById(messageId).lean();
  if (!msg) throw notFound("Message not found");
  const chat = (await Chat.findById(msg.chatId).lean()) as unknown as ChatLean | null;
  if (!chat || !isMember(chat, userId)) throw notFound("Message not found");
  // Scheduled messages are visible only to their author until promoted;
  // everyone else gets the same ownership-hiding 404 as a missing message.
  const status = (msg as unknown as { status?: string }).status;
  if (status === "scheduled" && String(msg.authorId) !== userId) throw notFound("Message not found");
  return { msg, chat };
}

export async function editMessage(userId: string, messageId: string, body: string) {
  const { msg } = await loadMessageVisible(messageId, userId);
  if (String(msg.authorId) !== userId) throw forbidden("You can only edit your own messages");
  if (msg.deletedAt) throw badRequest("Message is deleted");
  if ((msg as unknown as { status?: string }).status === "scheduled") throw badRequest("Scheduled messages are edited from the Scheduled list");
  if ((msg as unknown as PollMessageLean).kind === "poll") throw badRequest("Polls cannot be edited");
  const updated = await Message.findByIdAndUpdate(messageId, { $set: { body: body.trim(), editedAt: new Date() } }, { new: true }).lean();
  const users = await hydrateUsers([userId]);
  return serializeMessage(updated as never, users.get(userId) ?? null, userId);
}

export async function deleteMessage(userId: string, messageId: string) {
  const { msg, chat } = await loadMessageVisible(messageId, userId);
  const isAuthor = String(msg.authorId) === userId;
  if (!isAuthor && !isAdminOrOwner(chat, userId)) throw forbidden("You can only delete your own messages");
  await Message.updateOne({ _id: messageId }, { $set: { deletedAt: new Date(), body: "" } });
  if (chat.pinnedMessageId && String(chat.pinnedMessageId) === messageId) {
    await Chat.updateOne({ _id: msg.chatId }, { $set: { pinnedMessageId: null } });
  }
  return { deleted: true, id: messageId };
}

export async function reactToMessage(userId: string, messageId: string, emoji: string) {
  const { msg } = await loadMessageVisible(messageId, userId);
  if (msg.deletedAt) throw badRequest("Message is deleted");
  const reactions = (msg.reactions ?? []) as Array<{ userId: mongoose.Types.ObjectId; emoji: string }>;
  const has = reactions.some((r) => String(r.userId) === userId && r.emoji === emoji);
  let next: Array<{ userId: string; emoji: string }>;
  if (has) {
    next = reactions.filter((r) => !(String(r.userId) === userId && r.emoji === emoji)).map((r) => ({ userId: String(r.userId), emoji: r.emoji }));
  } else {
    next = [...reactions.map((r) => ({ userId: String(r.userId), emoji: r.emoji })), { userId, emoji }];
  }
  const updated = await Message.findByIdAndUpdate(messageId, { $set: { reactions: next } }, { new: true }).lean();
  const users = await hydrateUsers([String(updated!.authorId)]);
  return serializeMessage(updated as never, users.get(String(updated!.authorId)) ?? null, userId);
}

export async function forwardMessage(userId: string, messageId: string, toChatId: string) {
  const { msg } = await loadMessageVisible(messageId, userId);
  if (msg.deletedAt) throw badRequest("Message is deleted");
  if ((msg as unknown as { status?: string }).status === "scheduled") throw badRequest("Scheduled messages cannot be forwarded");
  const target = await loadChatVisible(toChatId, userId);
  if (target.type === "channel" && !isAdminOrOwner(target, userId)) throw forbidden("Only channel admins can post");
  const author = await hydrateUsers([String(msg.authorId)]);
  const updated = await Chat.findOneAndUpdate({ _id: toChatId }, { $inc: { seq: 1 } }, { new: true }).select("seq").lean();
  const seq = (updated as unknown as { seq: number })?.seq ?? 1;
  const src = msg as unknown as PollMessageLean;
  const isPoll = src.kind === "poll" && !!src.poll;
  // Forwarded polls start fresh: votes and close state do not carry over.
  const pollCopy = isPoll
    ? { ...(src.poll as PollDocLike), votes: [], closedAt: null }
    : null;
  const created = await Message.create({
    chatId: toChatId, authorId: userId, body: msg.body,
    kind: isPoll ? "poll" : "text", poll: pollCopy,
    forwardedFromId: msg._id, forwardedFromName: author.get(String(msg.authorId))?.name ?? "",
    seq,
  });
  const preview = pollCopy ? pollPreview(pollCopy) : msg.body.slice(0, 200);
  await Chat.updateOne({ _id: toChatId }, { $set: { lastMessageAt: created.createdAt, lastMessagePreview: preview } });
  const users = await hydrateUsers([userId]);
  return serializeMessage(created.toObject() as never, users.get(userId) ?? null, userId);
}

export async function pinMessage(userId: string, chatId: string, messageId: string | null) {
  const chat = await loadChatVisible(chatId, userId);
  if (!isAdminOrOwner(chat, userId) && chat.type !== "dm") throw forbidden("Only admins can pin messages");
  if (messageId) {
    const msg = await Message.findOne({ _id: messageId, chatId }).select("_id deletedAt status").lean();
    if (!msg || msg.deletedAt || (msg as unknown as { status?: string }).status === "scheduled") throw badRequest("Message not found in this chat");
  }
  await Chat.updateOne({ _id: chatId }, { $set: { pinnedMessageId: messageId } });
  return getChat(userId, chatId);
}

export async function markRead(userId: string, chatId: string) {
  const chat = await loadChatVisible(chatId, userId);
  void chat;
  await connectDB();
  await Chat.updateOne({ _id: chatId, "members.userId": userId }, { $set: { "members.$.lastReadAt": new Date() } });
  await Message.updateMany({ chatId, authorId: { $ne: userId }, deletedAt: null }, { $addToSet: { readBy: userId } });
  return { read: true };
}

export async function searchAll(userId: string, qRaw: string) {
  await connectDB();
  const q = qRaw.trim().slice(0, 100);
  if (q.length < 2) return { chats: [], people: [], messages: [] };
  const rx = new RegExp(escapeRegex(q), "i");
  const [peopleDocs, chatDocs] = await Promise.all([
    User.find({ _id: { $ne: userId }, $or: [{ name: rx }, { username: rx }] }).select("name username bio avatarHue lastSeenAt").limit(20).lean(),
    Chat.find({ "members.userId": userId, $or: [{ title: rx }, { description: rx }] }).select("type title description memberCount").limit(20).lean(),
  ]);
  const myChats = await Chat.find({ "members.userId": userId }).select("_id").lean();
  const chatIds = myChats.map((c) => c._id);
  const msgDocs = chatIds.length
    ? await Message.find({ chatId: { $in: chatIds }, body: rx, deletedAt: null, status: { $ne: "scheduled" } }).sort({ createdAt: -1 }).limit(20).lean()
    : [];
  const users = await hydrateUsers(msgDocs.map((m) => String(m.authorId)));
  return {
    chats: chatDocs.map((c) => ({ id: String(c._id), type: c.type, title: c.title, description: c.description, memberCount: c.memberCount })),
    people: peopleDocs.map((p) => publicUser(p)),
    messages: msgDocs.map((m) => ({ ...serializeMessage(m as never, users.get(String(m.authorId)) ?? null, userId), snippet: String(m.body).slice(0, 160) })),
  };
}

export async function listStories(userId: string) {
  await connectDB();
  const docs = await Story.find({}).sort({ createdAt: -1 }).limit(30).lean();
  const users = await hydrateUsers(docs.map((d) => String(d.userId)));
  return docs.map((d) => ({
    id: String(d._id),
    userId: String(d.userId),
    userName: users.get(String(d.userId))?.name ?? "",
    username: users.get(String(d.userId))?.username ?? "",
    avatarHue: users.get(String(d.userId))?.avatarHue ?? d.hue,
    caption: d.caption,
    hue: d.hue,
    mine: String(d.userId) === userId,
    createdAt: new Date(d.createdAt).toISOString(),
  }));
}

export async function createStory(userId: string, caption: string) {
  await connectDB();
  const u = await User.findById(userId).select("avatarHue").lean();
  const story = await Story.create({ userId, caption: caption.trim().slice(0, 200), hue: u?.avatarHue ?? 200 });
  return { id: String(story._id), userId, caption: story.caption, hue: story.hue, createdAt: story.createdAt.toISOString() };
}
