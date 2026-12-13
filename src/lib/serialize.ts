export function publicUser(u: {
  _id: unknown; email?: string; name: string; username: string; bio?: string; avatarHue?: number; lastSeenAt?: Date | string | null; createdAt?: Date | string;
}) {
  return {
    id: String(u._id),
    name: u.name,
    username: u.username,
    bio: u.bio ?? "",
    avatarHue: u.avatarHue ?? 200,
    ...(u.email ? { email: u.email } : {}),
    lastSeenAt: u.lastSeenAt ? new Date(u.lastSeenAt as string).toISOString() : null,
    online: u.lastSeenAt ? Date.now() - new Date(u.lastSeenAt as string).getTime() < 5 * 60 * 1000 : false,
  };
}

export function serializeMessage(m: Record<string, unknown>, author?: { name: string; username: string } | null) {
  return {
    id: String(m._id),
    chatId: String(m.chatId),
    authorId: String(m.authorId),
    authorName: author?.name ?? "",
    authorUsername: author?.username ?? "",
    body: m.deletedAt ? "" : String(m.body ?? ""),
    deleted: !!m.deletedAt,
    replyToId: m.replyToId ? String(m.replyToId) : null,
    forwardedFromId: m.forwardedFromId ? String(m.forwardedFromId) : null,
    forwardedFromName: String(m.forwardedFromName ?? ""),
    reactions: ((m.reactions as Array<{ userId: unknown; emoji: string }>) ?? []).map((r) => ({ userId: String(r.userId), emoji: r.emoji })),
    readBy: ((m.readBy as unknown[]) ?? []).map(String),
    views: Number(m.views ?? 0),
    editedAt: m.editedAt ? new Date(m.editedAt as string).toISOString() : null,
    seq: Number(m.seq ?? 0),
    createdAt: new Date(m.createdAt as string).toISOString(),
    updatedAt: new Date(m.updatedAt as string).toISOString(),
  };
}
