import { test } from "node:test";
import assert from "node:assert/strict";
import { registerSchema, loginSchema, createChatSchema, sendMessageSchema, updateMeSchema } from "../src/lib/schemas";
import { escapeRegex, sanitizeQuery } from "../src/lib/search";
import { clampLimit, encodeCursor, decodeCursor } from "../src/lib/pagination";
import { publicUser, serializeMessage } from "../src/lib/serialize";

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

test("serializeMessage hides deleted body", () => {
  const m = serializeMessage({ _id: "507f1f77bcf86cd799439011", chatId: "507f1f77bcf86cd799439012", authorId: "507f1f77bcf86cd799439013", body: "secret", deletedAt: new Date(), reactions: [], readBy: [], views: 0, seq: 1, createdAt: new Date(), updatedAt: new Date() } as never, { name: "Ava", username: "ava" });
  assert.equal(m.body, "");
  assert.equal(m.deleted, true);
});
