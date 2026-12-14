# Telewave — Telegram-inspired reference clone

**Telewave** is an independent reference implementation inspired by Telegram Web, built for learning. It is **not affiliated with or endorsed by Telegram**. All people, companies, messages, and data are fictional. No real logos, artwork, or assets are used; the UI is recreated with CSS-variable tokens and inline SVG icons.

A three-pane dark messaging app: chat list with folders on the left, conversation in the center, info panel on the right — with DMs, groups, channels, reactions, pins, search, stories, and Saved Messages.

## Features

**Auth**
- Register / login / logout with bcryptjs (cost 12) + `jose` JWT in an httpOnly cookie
- `GET /api/auth/me` returns `{user:null}` (200) when signed out, for clean client boot

**Chats**
- 1:1 DMs (idempotent by sorted-pair `dmKey`), groups, and broadcast channels
- Create group/channel with member picker; channel posts restricted to admins/owner
- Members: add/remove, promote/demote (owner only), leave (ownership transfers), subscribe/unsubscribe
- Saved Messages self-chat auto-created for every account
- Folders/tabs: All, Unread, Groups, Channels, Personal (with counts) + per-chat unread badges
- Right info panel: profile, description, member/subscriber list with roles

**Messages**
- Send, edit (author only, "(edited)" label), delete (author or admin; soft-delete placeholder)
- Reply with quoted preview, forward with "Forwarded from" label and target picker
- Emoji reactions (toggle, grouped chips with counts), pin/unpin with pinned bar
- Read ticks (✓ sent / ✓✓ read), channel view counters, day dividers, grouped bubbles
- Cursor pagination for older messages (clamped limit 1–100)
- **Polls & quizzes**: create polls (2–10 options, optional multiple answers, optional close time) and quiz-mode polls with one correct answer + explanation from the composer 📊 button; vote/change/retract with live percentage bars; quiz answers stay hidden until you vote or the poll closes; channel polls are admin-only like posts
- **Scheduled & silent messages**: schedule a message for later (future, ≤1 year) or send silently (🔕) from the send-button options; scheduled messages are visible only to you in a Scheduled view (edit/cancel anytime) and are delivered lazily on read — no background worker

**Discovery & profile**
- Global search across people, chats, and messages (`escapeRegex`, min 2 chars, ≤100 chars)
- Contacts/people search, chat-list filter
- Simulated stories strip + viewer (labelled simulated)
- Settings: edit name, username (unique), bio, avatar colour

**Platform**
- Central `{error:{code,message}}` envelope; ownership-hiding 404s; Zod `.strict()` at every boundary
- Thin routes → services (authz) → lean batched queries; `publish()` event seam for future realtime
- Polling refresh every 8s (no scroll reset); optimistic-feel updates reconciled from server responses

## Scalability notes

- Stateless JWT sessions; single pooled Mongoose connection cached on `globalThis`
- Compound indexes matching real queries (`{chatId,createdAt,-1,_id,-1}`, `{"members.userId",lastMessageAt}`); lean projections, batched `$in` hydration (≤5 queries/request)
- Cursor pagination (opaque base64 `{createdAt,_id}`), server-clamped limits; atomic `$inc` per-chat `seq` counters; denormalized `lastMessageAt`/`memberCount` refreshed by the owning service
- Modular monolith: routes parse/authorize/call services; services own logic + authorization; repositories are the Mongoose models. Swap local Mongo → Atlas by changing `MONGODB_URI` only; fan out `lib/events.ts#publish` to SSE/WebSocket later without touching services/routes

## Setup

Prerequisites: Node 20+, local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # then set a real JWT_SECRET (32+ chars)
npm run seed                 # idempotent; safe to re-run
npm run dev                  # http://127.0.0.1:4001
# or production:
npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| `PORT` | no | `4001` | Assigned port for this clone |
| `MONGODB_URI` | yes | `mongodb://127.0.0.1:27017/telegram_ref` | Mongo connection string (own `<slug>_ref` DB) |
| `JWT_SECRET` | yes | 32+ random chars | Signs session JWTs |
| `COOKIE_SECURE` | no | `1` | Set `Secure` on the session cookie (HTTPS deploys) |

## Demo accounts

Uniform password: `Demo1234!` (bcrypt-hashed in DB). Seed creates 16 users total.

| Email | Role | Try first |
|-------|------|-----------|
| `ava_chen@telewave.example.test` | group owner, channel owner | Open **Design Systems**, pin a message |
| `ben_okafor@telewave.example.test` | group owner | Open **Wave News**, react to a post |
| `cleo_martins@telewave.example.test` | channel owner | Post to **Makers Daily** |

Seeded world: 16 users, 10 chats (3 DMs, 2 groups, 2 channels, 3 Saved Messages), 65 messages, 6 stories — plus a Design Systems group poll, a Wave News channel quiz, one scheduled reminder, and one silent note.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run seed   # counts: users=16 chats=10 messages=69 stories=6 (fresh DB)
npm run seed   # identical counts — idempotence proof
PORT=4001 npm run start &
BASE_URL=http://127.0.0.1:4001 npm run smoke
```

## API

| Method | Path | Auth | Summary |
|--------|------|------|---------|
| POST | `/api/auth/register` | no | Create account → 201 + cookie |
| POST | `/api/auth/login` | no | Login → cookie |
| POST | `/api/auth/logout` | yes | Clear cookie |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` |
| GET | `/api/chats` | yes | My chats with unread counts |
| POST | `/api/chats` | yes | Create dm/group/channel |
| GET/PATCH | `/api/chats/:id` | member | Chat detail / edit (admin) |
| GET/POST | `/api/chats/:id/messages` | member | Cursor-paginated messages / send |
| POST/PATCH/DELETE | `/api/chats/:id/members` | admin/owner | Add, set role, remove; `{join:true}` subscribes |
| POST | `/api/chats/:id/pin` | admin/owner | Pin/unpin (`messageId:null`) |
| POST | `/api/chats/:id/read` | member | Mark read |
| POST | `/api/chats/:id/leave` | member | Leave chat |
| PATCH | `/api/messages/:id/edit` | author | Edit message |
| POST | `/api/messages/:id/delete` | author/admin | Soft-delete |
| POST | `/api/messages/:id/react` | member | Toggle reaction |
| POST | `/api/messages/:id/forward` | member | Forward to a chat |
| POST | `/api/messages/:id/vote` | member | Vote on a poll (`{optionIds}`; re-voting retracts/changes) |
| POST | `/api/messages/:id/poll/close` | author/admin | Close a poll |
| GET | `/api/chats/:id/scheduled` | member | My scheduled messages in a chat |
| PATCH/DELETE | `/api/messages/:id/schedule` | author | Edit/cancel a scheduled message |
| GET | `/api/search?q=` | yes | People + chats + messages |
| GET | `/api/contacts?q=` | yes | People list/search |
| GET/PATCH | `/api/users` | yes | People search / update my profile |
| GET/POST | `/api/stories` | yes | Simulated stories |
| GET | `/api/health` | no | `{status:"ok",db:"connected"}` |

Errors: `400` validation · `401` unauthenticated · `403` visible-but-forbidden · `404` not found **or hidden by ownership** · `409` conflict · `503` DB down. Body: `{error:{code,message,details?}}`.

## Simulation boundary

Real: auth, authorization, CRUD, pagination, counters, search, seed. Simulated (labelled in UI): stories (demo content), voice-call button, attachments, mute toggle, presence derived from `lastSeenAt`, and realtime (8s polling behind the `publish()` seam — no WebSocket server). No email/SMS/payment/storage externals exist in this product surface.

## Known limitations

- No realtime push: lists/conversation poll every 8s; typing indicators are not implemented
- No media uploads, voice/video, calls, bots, stickers, or secret chats
- Scheduled delivery is lazy (promoted on read), so a due message appears when someone next opens the chat or list — there is no background worker or push
- Channels/groups are private-by-membership (no public `@username` directory or join links)
- Presence is a 5-minute `lastSeenAt` heuristic, not live sockets
- Single-device sessions only (stateless JWT, no session list/revocation)
