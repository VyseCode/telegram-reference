# Telewave — Feature Matrix

Brand: **Telewave** (fictional). Inspired by Telegram Web; not affiliated. Port 4001, DB `telegram_ref`.

| # | Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------|----------|------------|------------|------|
| 1 | Register | guest | form → 201 + cookie | POST /api/auth/register | AuthScreen | dup email 409, weak pw 400 | 0 |
| 2 | Login | guest | form → cookie | POST /api/auth/login | AuthScreen | wrong pw 401 | 0 |
| 3 | Logout | user | clear cookie | POST /api/auth/logout | user menu | reuse cookie 401 | 0 |
| 4 | Session me | user | boot check | GET /api/auth/me (200 {user:null} if anon) | app boot | — | 0 |
| 5 | Chat list | user | list my chats sorted by last msg | GET /api/chats | left rail | empty state | 0 |
| 6 | Folders/tabs | user | All/Unread/Groups/Channels/Personal filter | client filter over chats | folder tabs | unread count | 1 |
| 7 | Open DM | user | click chat → messages | GET /api/chats/:id/messages | center pane | non-member 404 | 0 |
| 8 | Send message | member | type+Enter → append | POST /api/chats/:id/messages | composer | empty 400, channel non-admin 403 | 0 |
| 9 | Edit message | author | hover menu → edit inline | PATCH /api/messages/:id/edit | bubble menu | other user 403 | 1 |
| 10 | Delete message | author/admin | menu → delete | POST /api/messages/:id/delete | bubble menu | sets deleted flag | 1 |
| 11 | Reply | member | reply action → quoted preview | POST messages {replyToId} | composer banner + quote | deleted target | 1 |
| 12 | Forward | member | forward picker → copy to chat | POST /api/messages/:id/forward | modal picker | channel fwd | 1 |
| 13 | Reactions | member | hover emoji bar → toggle | POST /api/messages/:id/react | bubble chips | toggle off | 1 |
| 14 | Pin message | admin/author | pin → pinned bar | POST /api/chats/:id/pin | pinned bar | unpin | 1 |
| 15 | Read ticks | member | open chat → mark read | POST /api/chats/:id/read | ticks ✓✓ | own msgs only | 1 |
| 16 | Day dividers | member | group by calendar day | derived client-side | center pane | — | 1 |
| 17 | Create group | user | modal: title+members → group | POST /api/chats {type:group} | New Group modal | <1 member 400 | 0 |
| 18 | Create channel | user | modal: title+desc → channel | POST /api/chats {type:channel} | New Channel modal | broadcast only | 0 |
| 19 | Group members | admin | add/remove/promote | POST/PATCH /api/chats/:id/members | info panel | non-admin 403 | 1 |
| 20 | Channel subscribers | admin | subscribe/unsubscribe | POST /api/chats/:id/members (join) | info panel | — | 1 |
| 21 | Leave chat | member | leave → removed | POST /api/chats/:id/leave | info panel | owner leave blocked-ish | 1 |
| 22 | Saved Messages | user | self-chat always present | DM with self | chat list top | — | 1 |
| 23 | Contacts | user | list all users, start DM | GET /api/contacts, POST /api/chats {type:dm} | contacts view | search filter | 1 |
| 24 | Global search | user | q → chats+people+messages | GET /api/search?q= | search overlay | escapeRegex, min 2 | 1 |
| 25 | People search | user | q → users | GET /api/users?q= | search overlay | — | 1 |
| 26 | Stories list | user | simulated stories row | GET /api/stories | stories strip | simulated badge | 2 |
| 27 | Profile edit | user | name/bio/username | PATCH /api/users/me | settings modal | username unique 409 | 1 |
| 28 | Settings | user | profile + prefs toggles | PATCH /api/users/me | settings modal | — | 1 |
| 29 | Right info panel | user | toggle profile/members | GET /api/chats/:id | right panel | — | 1 |
| 30 | Presence | user | online dot from lastSeen | derived | avatars | — | 2 |
| 31 | Unread badges | user | per-chat unread count | chats payload | chat list | folder counts | 1 |
| 32 | Message grouping | member | consecutive same-author collapse | derived | bubbles | — | 2 |
| 33 | Typing indicator | member | simulated local only | client | composer area | labelled simulated | 3 |
| 34 | Polling refresh | user | poll messages/chats 8s | GET endpoints | all | backoff, no scroll reset | 1 |
| 35 | Health | ops | GET /api/health | GET /api/health | — | DB ping | 0 |
| 36 | Cursor pagination | user | older messages | ?cursor=&limit= | message list | clamp 1..100 | 1 |
| 37 | Ownership hiding | user | non-member → 404 | services | — | no existence leak | 0 |
| 38 | Error envelope | all | {error:{code,message}} | lib/errors | toasts | no stack leak | 0 |
| 39 | Seed idempotent | ops | seedKey upserts | scripts/seed.ts | — | twice = no-op | 0 |
| 40 | Mobile layout | user | single pane <768px | CSS | responsive | back button | 2 |
| 41 | Keyboard | user | Enter send, Esc close | client | composer/modals | — | 2 |
| 42 | Channel views counter | viewer | eye count on posts | denormalized views | bubbles | — | 2 |
| 43 | Forwarded-from label | member | show origin | message.forwardedFrom | bubble | — | 2 |
| 44 | Edited label | author | "(edited)" | message.editedAt | bubble | — | 2 |
| 45 | Chat search in list | user | filter chats by title | client | search input | — | 2 |
| 46 | Polls | member | composer 📊 → question/options → vote | POST messages {kind:poll}, POST /api/messages/:id/vote | poll bubble w/ bars | channel admin-only, closed/deadline | 1 |
| 47 | Quizzes | member | quiz mode, one correct answer | poll.isQuiz + correctOptionId | answer reveal after vote/close | hidden until voted/closed | 1 |
| 48 | Close poll | author/admin | close button on poll bubble | POST /api/messages/:id/poll/close | poll bubble | member 403, non-member 404 | 1 |
| 49 | Scheduled messages | author | send options → pick time | POST messages {scheduledFor}, GET /api/chats/:id/scheduled | Scheduled modal | author-only until due, lazy promotion | 1 |
| 50 | Reschedule/cancel | author | edit time/body or cancel send | PATCH/DELETE /api/messages/:id/schedule | Scheduled modal | others 404 | 1 |
| 51 | Silent messages | member | send options → silent toggle | POST messages {silent} | 🔕 marker in bubble meta | excluded from fan-out seam | 2 |
