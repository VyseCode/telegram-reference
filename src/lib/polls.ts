/**
 * Pure poll helpers (no DB imports) so unit tests can exercise vote math and
 * document building without a Mongo connection. services.ts re-exports these.
 */

export type PollInput = {
  question: string;
  options: Array<{ id?: string; text: string }>;
  multipleAnswers?: boolean;
  isQuiz?: boolean;
  correctOptionId?: string;
  explanation?: string;
  closesAt?: string;
};

export type PollVote = { userId: string; optionIds: string[] };

export type PollDocLike = {
  question: string;
  options: Array<{ id: string; text: string }>;
  multipleAnswers: boolean;
  isQuiz: boolean;
  correctOptionId: string | null;
  explanation: string;
  closesAt: Date | null;
  closedAt: Date | null;
  votes: Array<{ userId: unknown; optionIds: string[] }>;
};

/** Normalize a validated poll payload into the stored subdocument shape. */
export function buildPollDoc(input: PollInput): PollDocLike {
  const options = input.options.map((o, i) => ({ id: o.id ?? `opt_${i + 1}`, text: o.text.trim() }));
  return {
    question: input.question.trim(),
    options,
    multipleAnswers: !!input.multipleAnswers,
    isQuiz: !!input.isQuiz,
    correctOptionId: input.isQuiz ? (input.correctOptionId ?? null) : null,
    explanation: (input.explanation ?? "").trim(),
    closesAt: input.closesAt ? new Date(input.closesAt) : null,
    closedAt: null,
    votes: [],
  };
}

export function pollPreview(poll: PollDocLike): string {
  return `📊 Poll: ${poll.question}`.slice(0, 200);
}

export function pollIsClosed(poll: PollDocLike, now: Date = new Date()): boolean {
  if (poll.closedAt) return true;
  return !!poll.closesAt && new Date(poll.closesAt).getTime() <= now.getTime();
}

/**
 * Telegram-like vote rules:
 * - Re-voting with the identical selection retracts the vote.
 * - Single-answer polls: a different selection replaces the previous vote.
 * - Multiple-answer polls: submitted options toggle against the current vote.
 * Returns the next votes array (string userIds), or null when the selection
 * is invalid for this poll (unknown option / wrong cardinality).
 */
export function applyVote(poll: PollDocLike, userId: string, optionIds: string[]): PollVote[] | null {
  const validIds = new Set(poll.options.map((o) => o.id));
  const picked = [...new Set(optionIds)];
  if (picked.length === 0 || picked.some((id) => !validIds.has(id))) return null;
  if (!poll.multipleAnswers && picked.length !== 1) return null;
  if (poll.multipleAnswers && picked.length > poll.options.length) return null;
  const votes: PollVote[] = (poll.votes ?? []).map((v) => ({ userId: String(v.userId), optionIds: [...v.optionIds] }));
  const idx = votes.findIndex((v) => v.userId === userId);
  if (idx >= 0 && votes[idx].optionIds.length === picked.length && picked.every((id) => votes[idx].optionIds.includes(id))) {
    return votes.filter((_, i) => i !== idx);
  }
  if (poll.multipleAnswers && idx >= 0) {
    const merged = new Set(votes[idx].optionIds);
    for (const id of picked) {
      if (merged.has(id)) merged.delete(id); else merged.add(id);
    }
    return votes.map((v, i) => (i === idx ? { userId, optionIds: [...merged] } : v)).filter((v) => v.optionIds.length > 0);
  }
  if (idx >= 0) return votes.map((v, i) => (i === idx ? { userId, optionIds: picked } : v));
  return [...votes, { userId, optionIds: picked }];
}
