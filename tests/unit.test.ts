import { test } from "node:test";
import assert from "node:assert/strict";
import { registerSchema, loginSchema, createChatSchema, sendMessageSchema, updateMeSchema, pollInputSchema, voteSchema, rescheduleSchema } from "../src/lib/schemas";
import { validateScheduledFor, dueScheduled, compareScheduled, MAX_SCHEDULE_AHEAD_MS } from "../src/lib/scheduling";
import { escapeRegex, sanitizeQuery } from "../src/lib/search";
import { clampLimit, encodeCursor, decodeCursor } from "../src/lib/pagination";
import { publicUser, serializeMessage, serializePoll } from "../src/lib/serialize";
import { buildPollDoc, pollPreview, applyVote, pollIsClosed } from "../src/lib/polls";

test("register schema valid + normalizes", () => {
  const v = registerSchema.parse({ email: "  Ava@Test.COM ", password: "Demo1234!", name: " Ava ", username: "AVA_CHEN" });
  assert.equal(v.email, "ava@test.com");
  assert.equal(v.username, "ava_chen");
});

test("register schema rejects weak password and unknown keys", () => {
  assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "short", name: "A", username: "abc" }));
  assert.throws(() => registerSchema.parse({ email: "a@b.co", password: "longenough1", name: "A", username: "abc", role: "admin" }));
});

test("login schema rejects missing password", () => {
  assert.throws(() => loginSchema.parse({ email: "a@b.co" }));
});

test("createChat dm requires userId, group requires title", () => {
  assert.throws(() => createChatSchema.parse({ type: "dm" }));
  assert.throws(() => createChatSchema.parse({ type: "group", memberIds: [] }));
  const ok = createChatSchema.parse({ type: "group", title: "Team", memberIds: ["507f1f77bcf86cd799439011"] });
  assert.equal(ok.type, "group");
});

test("sendMessage rejects empty body", () => {
  assert.throws(() => sendMessageSchema.parse({ body: "   " }));
  assert.equal(sendMessageSchema.parse({ body: " hi " }).body, "hi");
});

test("updateMe rejects empty patch and locked fields", () => {
  assert.throws(() => updateMeSchema.parse({}));
  assert.throws(() => updateMeSchema.parse({ email: "x@y.z" }));
  assert.equal(updateMeSchema.parse({ bio: "hello" }).bio, "hello");
});

test("escapeRegex neutralizes metachars", () => {
  assert.equal(escapeRegex(".*"), "\\.\\*");
  assert.equal(escapeRegex("a+b?"), "a\\+b\\?");
  assert.equal(sanitizeQuery("  hello  "), "hello");
  assert.equal(sanitizeQuery("x".repeat(200)).length, 100);
});

test("clampLimit bounds", () => {
  assert.equal(clampLimit("500"), 100);
  assert.equal(clampLimit("0"), 1);
  assert.equal(clampLimit(null), 30);
  assert.equal(clampLimit("abc"), 30);
});

test("cursor round-trip and tamper rejection", () => {
  const c = encodeCursor(new Date("2026-01-01T00:00:00.000Z"), "507f1f77bcf86cd799439011");
  const d = decodeCursor(c);
  assert.ok(d);
  assert.equal(d!.id, "507f1f77bcf86cd799439011");
  assert.equal(decodeCursor("not-a-cursor"), null);
  assert.equal(decodeCursor(Buffer.from(JSON.stringify({ c: "bad", i: "nope" })).toString("base64url")), null);
});

test("publicUser never leaks passwordHash", () => {
  const u = publicUser({ _id: "507f1f77bcf86cd799439011", name: "Ava", username: "ava", email: "a@b.co", bio: "", avatarHue: 10, lastSeenAt: new Date() } as never);
  assert.equal("passwordHash" in u, false);
  assert.equal(u.username, "ava");
});

test("poll schema: valid regular poll and quiz", () => {
  const p = pollInputSchema.parse({ question: "Lunch?", options: [{ text: "Ramen" }, { text: "Sushi" }] });
  assert.equal(p.options.length, 2);
  const q = pollInputSchema.parse({
    question: "2+2?", options: [{ id: "a", text: "3" }, { id: "b", text: "4" }],
    isQuiz: true, correctOptionId: "b", explanation: "Basic math.",
  });
  assert.equal(q.correctOptionId, "b");
});

test("poll schema rejects bad shapes", () => {
  // too few / too many options
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "only" }] }));
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: Array.from({ length: 11 }, (_, i) => ({ text: `o${i}` })) }));
  // duplicate option ids
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ id: "x", text: "a" }, { id: "x", text: "b" }] }));
  // quiz without correct answer / with unknown correct id / multiple answers
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], isQuiz: true }));
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], isQuiz: true, correctOptionId: "nope" }));
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], isQuiz: true, correctOptionId: "opt_1", multipleAnswers: true }));
  // correctOptionId on a regular poll
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], correctOptionId: "opt_1" }));
  // past closesAt
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], closesAt: new Date(Date.now() - 1000).toISOString() }));
  // unknown keys stay rejected (.strict)
  assert.throws(() => pollInputSchema.parse({ question: "Q?", options: [{ text: "a" }, { text: "b" }], prize: "x" }));
});

test("sendMessageSchema: poll kind requires poll, text kind forbids it", () => {
  assert.throws(() => sendMessageSchema.parse({ kind: "poll" }));
  assert.throws(() => sendMessageSchema.parse({ body: "hi", poll: { question: "Q?", options: [{ text: "a" }, { text: "b" }] } }));
  assert.throws(() => sendMessageSchema.parse({ kind: "poll", body: "hi" }));
  const ok = sendMessageSchema.parse({ kind: "poll", poll: { question: "Q?", options: [{ text: "a" }, { text: "b" }] } });
  assert.equal(ok.kind, "poll");
  // legacy text payloads still work
  assert.equal(sendMessageSchema.parse({ body: "hello" }).body, "hello");
});

test("vote schema bounds and uniqueness", () => {
  assert.equal(voteSchema.parse({ optionIds: ["opt_1"] }).optionIds.length, 1);
  assert.throws(() => voteSchema.parse({ optionIds: [] }));
  assert.throws(() => voteSchema.parse({ optionIds: ["a", "a"] }));
  assert.throws(() => voteSchema.parse({ optionIds: ["a"], extra: 1 }));
});

test("buildPollDoc assigns ids and defaults; preview labels polls", () => {
  const doc = buildPollDoc({ question: "  Best color? ", options: [{ text: "Blue" }, { text: "Green" }] });
  assert.deepEqual(doc.options.map((o) => o.id), ["opt_1", "opt_2"]);
  assert.equal(doc.question, "Best color?");
  assert.equal(doc.isQuiz, false);
  assert.equal(doc.correctOptionId, null);
  assert.match(pollPreview(doc), /^📊 Poll: Best color\?$/);
});

test("serializePoll counts votes, percents and viewer state without leaking voter ids", () => {
  const poll = {
    question: "Lunch?",
    options: [{ id: "opt_1", text: "Ramen" }, { id: "opt_2", text: "Sushi" }],
    multipleAnswers: false, isQuiz: false, correctOptionId: null, explanation: "",
    closesAt: null, closedAt: null,
    votes: [
      { userId: "507f1f77bcf86cd799439011", optionIds: ["opt_1"] },
      { userId: "507f1f77bcf86cd799439012", optionIds: ["opt_1"] },
      { userId: "507f1f77bcf86cd799439013", optionIds: ["opt_2"] },
    ],
  };
  const out = serializePoll(poll, "507f1f77bcf86cd799439011")!;
  assert.equal(out.totalVoters, 3);
  assert.equal(out.options[0].votes, 2);
  assert.equal(out.options[0].percent, 67);
  assert.equal(out.options[1].percent, 33);
  assert.deepEqual(out.myOptionIds, ["opt_1"]);
  assert.equal(out.closed, false);
  assert.equal(JSON.stringify(out).includes("507f1f77bcf86cd799439012"), false);
});

test("serializePoll hides quiz answers until voted or closed", () => {
  const quiz = {
    question: "2+2?",
    options: [{ id: "a", text: "3" }, { id: "b", text: "4" }],
    multipleAnswers: false, isQuiz: true, correctOptionId: "b", explanation: "Basic math.",
    closesAt: null, closedAt: null,
    votes: [{ userId: "507f1f77bcf86cd799439011", optionIds: ["a"] }],
  };
  const before = serializePoll(quiz, "507f1f77bcf86cd799439099")!;
  assert.equal(before.correctOptionId, null);
  assert.equal(before.explanation, "");
  const afterVote = serializePoll(quiz, "507f1f77bcf86cd799439011")!;
  assert.equal(afterVote.correctOptionId, "b");
  assert.equal(afterVote.explanation, "Basic math.");
  const closedQuiz = { ...quiz, closedAt: new Date() };
  const afterClose = serializePoll(closedQuiz, "507f1f77bcf86cd799439099")!;
  assert.equal(afterClose.correctOptionId, "b");
  assert.equal(afterClose.closed, true);
  // expired deadline also closes and reveals
  const expired = { ...quiz, closesAt: new Date(Date.now() - 1000) };
  assert.equal(serializePoll(expired, "507f1f77bcf86cd799439099")!.correctOptionId, "b");
});

test("serializeMessage exposes poll kind and hides deleted polls", () => {
  const base = {
    _id: "507f1f77bcf86cd799439011", chatId: "507f1f77bcf86cd799439012", authorId: "507f1f77bcf86cd799439013",
    body: "Lunch?", reactions: [], readBy: [], views: 0, seq: 1, createdAt: new Date(), updatedAt: new Date(),
    kind: "poll",
    poll: {
      question: "Lunch?", options: [{ id: "opt_1", text: "Ramen" }, { id: "opt_2", text: "Sushi" }],
      multipleAnswers: false, isQuiz: false, correctOptionId: null, explanation: "",
      closesAt: null, closedAt: null, votes: [],
    },
  };
  const m = serializeMessage(base as never, { name: "Ava", username: "ava" }, "507f1f77bcf86cd799439013");
  assert.equal(m.kind, "poll");
  assert.equal(m.poll?.question, "Lunch?");
  const deleted = serializeMessage({ ...base, deletedAt: new Date() } as never, { name: "Ava", username: "ava" });
  assert.equal(deleted.kind, "text");
  assert.equal(deleted.poll, null);
  assert.equal(deleted.deleted, true);
});

test("applyVote: single-answer replace and retract", () => {
  const poll = buildPollDoc({ question: "Lunch?", options: [{ text: "Ramen" }, { text: "Sushi" }] });
  const u1 = "507f1f77bcf86cd799439011";
  const u2 = "507f1f77bcf86cd799439012";
  let votes = applyVote(poll, u1, ["opt_1"])!;
  assert.deepEqual(votes, [{ userId: u1, optionIds: ["opt_1"] }]);
  // change vote replaces
  votes = applyVote({ ...poll, votes }, u1, ["opt_2"])!;
  assert.deepEqual(votes, [{ userId: u1, optionIds: ["opt_2"] }]);
  // same selection retracts
  votes = applyVote({ ...poll, votes }, u1, ["opt_2"])!;
  assert.deepEqual(votes, []);
  // second voter is independent
  votes = applyVote({ ...poll, votes }, u2, ["opt_1"])!;
  assert.equal(votes.length, 1);
  // invalid selections rejected
  assert.equal(applyVote(poll, u1, ["opt_1", "opt_2"]), null);
  assert.equal(applyVote(poll, u1, ["nope"]), null);
  assert.equal(applyVote(poll, u1, []), null);
});

test("applyVote: multiple-answer toggles options", () => {
  const poll = buildPollDoc({ question: "Toppings?", options: [{ text: "A" }, { text: "B" }, { text: "C" }], multipleAnswers: true });
  const u1 = "507f1f77bcf86cd799439011";
  let votes = applyVote(poll, u1, ["opt_1", "opt_2"])!;
  assert.deepEqual(votes[0].optionIds.sort(), ["opt_1", "opt_2"]);
  // toggling opt_2 off and opt_3 on
  votes = applyVote({ ...poll, votes }, u1, ["opt_2", "opt_3"])!;
  assert.deepEqual(votes[0].optionIds.sort(), ["opt_1", "opt_3"]);
  // resubmitting the identical set retracts everything
  votes = applyVote({ ...poll, votes }, u1, ["opt_3", "opt_1"])!;
  assert.deepEqual(votes, []);
});

test("pollIsClosed honors closedAt and deadlines", () => {
  const open = buildPollDoc({ question: "Q?", options: [{ text: "a" }, { text: "b" }] });
  assert.equal(pollIsClosed(open), false);
  assert.equal(pollIsClosed({ ...open, closedAt: new Date() }), true);
  assert.equal(pollIsClosed({ ...open, closesAt: new Date(Date.now() - 1000) }), true);
  assert.equal(pollIsClosed({ ...open, closesAt: new Date(Date.now() + 60_000) }), false);
});

test("validateScheduledFor enforces future and one-year bounds", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  assert.equal(validateScheduledFor(new Date(now.getTime() + 60_000).toISOString(), now).ok, true);
  assert.equal(validateScheduledFor(new Date(now.getTime() - 1000).toISOString(), now).ok, false);
  assert.equal(validateScheduledFor(new Date(now.getTime() + 1000).toISOString(), now).ok, false); // too soon (<5s)
  assert.equal(validateScheduledFor(new Date(now.getTime() + MAX_SCHEDULE_AHEAD_MS + 1000).toISOString(), now).ok, false);
  assert.equal(validateScheduledFor("not-a-date", now).ok, false);
});

test("dueScheduled + compareScheduled drive lazy promotion order", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  const msgs = [
    { _id: "b", chatId: "c", authorId: "u", status: "scheduled", scheduledFor: new Date(now.getTime() - 1000) },
    { _id: "a", chatId: "c", authorId: "u", status: "scheduled", scheduledFor: new Date(now.getTime() - 5000) },
    { _id: "c", chatId: "c", authorId: "u", status: "scheduled", scheduledFor: new Date(now.getTime() + 60_000) },
    { _id: "d", chatId: "c", authorId: "u", status: "sent", scheduledFor: new Date(now.getTime() - 5000) },
    { _id: "e", chatId: "c", authorId: "u", status: "scheduled", scheduledFor: null },
  ];
  const due = dueScheduled(msgs, now).sort(compareScheduled).map((m) => m._id);
  assert.deepEqual(due, ["a", "b"]);
});

test("sendMessageSchema: scheduling rules", () => {
  const future = new Date(Date.now() + 3600_000).toISOString();
  const ok = sendMessageSchema.parse({ body: "later", scheduledFor: future, silent: true });
  assert.equal(ok.silent, true);
  // past / far-future rejected
  assert.throws(() => sendMessageSchema.parse({ body: "x", scheduledFor: new Date(Date.now() - 1000).toISOString() }));
  assert.throws(() => sendMessageSchema.parse({ body: "x", scheduledFor: new Date(Date.now() + 400 * 24 * 3600 * 1000).toISOString() }));
  // scheduled replies rejected
  assert.throws(() => sendMessageSchema.parse({ body: "x", scheduledFor: future, replyToId: "507f1f77bcf86cd799439011" }));
  // scheduled polls rejected
  assert.throws(() => sendMessageSchema.parse({ kind: "poll", scheduledFor: future, poll: { question: "Q?", options: [{ text: "a" }, { text: "b" }] } }));
  // silent alone is fine; unknown keys still rejected
  assert.equal(sendMessageSchema.parse({ body: "quiet", silent: true }).silent, true);
  assert.throws(() => sendMessageSchema.parse({ body: "x", notify: true }));
});

test("rescheduleSchema requires a change and validates bounds", () => {
  assert.throws(() => rescheduleSchema.parse({}));
  assert.throws(() => rescheduleSchema.parse({ scheduledFor: new Date(Date.now() - 1000).toISOString() }));
  assert.equal(rescheduleSchema.parse({ body: "new text" }).body, "new text");
  assert.equal(rescheduleSchema.parse({ silent: false }).silent, false);
});

test("serializeMessage exposes scheduling fields with safe defaults", () => {
  const base = {
    _id: "507f1f77bcf86cd799439011", chatId: "507f1f77bcf86cd799439012", authorId: "507f1f77bcf86cd799439013",
    body: "hi", reactions: [], readBy: [], views: 0, seq: 1, createdAt: new Date(), updatedAt: new Date(),
  };
  const plain = serializeMessage(base as never, { name: "Ava", username: "ava" });
  assert.equal(plain.status, "sent");
  assert.equal(plain.scheduledFor, null);
  assert.equal(plain.silent, false);
  const sched = serializeMessage({ ...base, status: "scheduled", scheduledFor: new Date("2026-06-02T09:00:00.000Z"), silent: true } as never, { name: "Ava", username: "ava" });
  assert.equal(sched.status, "scheduled");
  assert.equal(sched.scheduledFor, "2026-06-02T09:00:00.000Z");
  assert.equal(sched.silent, true);
});

test("serializeMessage hides deleted body", () => {
  const m = serializeMessage({ _id: "507f1f77bcf86cd799439011", chatId: "507f1f77bcf86cd799439012", authorId: "507f1f77bcf86cd799439013", body: "secret", deletedAt: new Date(), reactions: [], readBy: [], views: 0, seq: 1, createdAt: new Date(), updatedAt: new Date() } as never, { name: "Ava", username: "ava" });
  assert.equal(m.body, "");
  assert.equal(m.deleted, true);
});
