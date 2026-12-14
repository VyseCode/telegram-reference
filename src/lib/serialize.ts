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

type PollVoteLike = { userId: unknown; optionIds?: unknown[] };
type PollLike = {
  question?: string;
  options?: Array<{ id: string; text: string }>;
  multipleAnswers?: boolean;
  isQuiz?: boolean;
  correctOptionId?: string | null;
  explanation?: string;
  closesAt?: Date | string | null;
  closedAt?: Date | string | null;
  votes?: PollVoteLike[];
} | null;

/**
 * Viewer-aware poll projection. Quiz correct answers/explanations are only
 * revealed to a viewer who has voted or once the poll is closed/expired.
 * Raw voter ids are never exposed — only per-option counts and the viewer's
 * own selection.
 */
export function serializePoll(poll: PollLike, viewerId?: string | null, now: Date = new Date()) {
  if (!poll) return null;
  const options = (poll.options ?? []).map((o) => ({ id: String(o.id), text: String(o.text) }));
  const votes = (poll.votes ?? []) as PollVoteLike[];
  const counts = new Map<string, number>(options.map((o) => [o.id, 0]));
  for (const v of votes) {
    for (const oid of (v.optionIds ?? []).map(String)) {
      if (counts.has(oid)) counts.set(oid, (counts.get(oid) ?? 0) + 1);
    }
  }
  const myVote = viewerId ? votes.find((v) => String(v.userId) === viewerId) : undefined;
  const myOptionIds = myVote ? (myVote.optionIds ?? []).map(String) : [];
  const closesAt = poll.closesAt ? new Date(poll.closesAt as string) : null;
  const closed = !!poll.closedAt || (!!closesAt && closesAt.getTime() <= now.getTime());
  const revealQuiz = !!poll.isQuiz && (closed || myOptionIds.length > 0);
  const totalVoters = votes.length;
  return {
    question: String(poll.question ?? ""),
    options: options.map((o) => ({
      id: o.id,
      text: o.text,
      votes: counts.get(o.id) ?? 0,
      percent: totalVoters > 0 ? Math.round(((counts.get(o.id) ?? 0) / totalVoters) * 100) : 0,
    })),
    multipleAnswers: !!poll.multipleAnswers,
    isQuiz: !!poll.isQuiz,
    correctOptionId: revealQuiz ? (poll.correctOptionId ?? null) : null,
    explanation: revealQuiz ? String(poll.explanation ?? "") : "",
    closesAt: closesAt ? closesAt.toISOString() : null,
    closedAt: poll.closedAt ? new Date(poll.closedAt as string).toISOString() : null,
    closed,
    totalVoters,
    myOptionIds,
  };
}

export function serializeMessage(m: Record<string, unknown>, author?: { name: string; username: string } | null, viewerId?: string | null) {
  const kind = m.deletedAt ? "text" : String(m.kind ?? "text") === "poll" ? "poll" : "text";
  const poll = kind === "poll" ? serializePoll((m.poll as PollLike) ?? null, viewerId) : null;
  return {
    id: String(m._id),
    chatId: String(m.chatId),
    authorId: String(m.authorId),
    authorName: author?.name ?? "",
    authorUsername: author?.username ?? "",
    kind,
    poll,
    status: String(m.status ?? "sent") === "scheduled" ? "scheduled" : "sent",
    scheduledFor: m.scheduledFor ? new Date(m.scheduledFor as string).toISOString() : null,
    silent: !!m.silent,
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
