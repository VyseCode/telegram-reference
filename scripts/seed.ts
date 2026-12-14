import "./load-env";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "../src/lib/db";
import { User, Chat, Message, Story } from "../src/lib/models";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);

const PEOPLE: Array<{ name: string; username: string; bio: string }> = [
  { name: "Ava Chen", username: "ava_chen", bio: "Product designer. Coffee first, pixels second." },
  { name: "Ben Okafor", username: "ben_okafor", bio: "Backend engineer. I break things so you don't have to." },
  { name: "Cleo Martins", username: "cleo_martins", bio: "Illustrator and weekend hiker." },
  { name: "Dev Patel", username: "dev_patel", bio: "Frontend dev. React enthusiast." },
  { name: "Elena Rossi", username: "elena_rossi", bio: "Data scientist. Charts are my love language." },
  { name: "Finn Murphy", username: "finn_murphy", bio: "Indie hacker building in public." },
  { name: "Grace Liu", username: "grace_liu", bio: "PM by day, baker by night." },
  { name: "Hugo Santos", username: "hugo_santos", bio: "DevOps. If it deploys on Friday, I did it." },
  { name: "Ivy Nakamura", username: "ivy_nakamura", bio: "Mobile engineer. Swift and Kotlin." },
  { name: "Jonas Weber", username: "jonas_weber", bio: "Security researcher. White hat, black coffee." },
  { name: "Kira Novak", username: "kira_novak", bio: "Technical writer. Docs that people actually read." },
  { name: "Leo Fischer", username: "leo_fischer", bio: "QA lead. Professional bug hunter." },
  { name: "Maya Haddad", username: "maya_haddad", bio: "Community manager. Hello, world." },
  { name: "Noah Kim", username: "noah_kim", bio: "ML engineer. Models, meet data." },
  { name: "Olive Grant", username: "olive_grant", bio: "UX researcher. Asking why since 2015." },
  { name: "Pavel Orlov", username: "pavel_orlov", bio: "Systems programmer. Rustacean." },
];

const DM_LINES = [
  "Hey! Did you see the new design mockups?",
  "Yes — they look great. The wave motif is a nice touch.",
  "Thanks! I pushed an update to the shared folder.",
  "Perfect, reviewing now. One small nit on spacing.",
  "Fixed. Also, lunch tomorrow?",
  "Sounds good. That ramen place near the office?",
  "Yes! 12:30 works for me.",
  "Booked. See you there.",
  "Can you send me the notes from standup?",
  "Sure, dropping them here in a sec.",
  "You're a lifesaver. Also check the channel post I pinned.",
  "Done — left a comment on the doc.",
  "Great, shipping it today then.",
  "Nice. Let me know when it's live.",
  "It's live! 🎉",
  "Amazing work, thank you!",
];

const GROUP_LINES = [
  "Morning team! Standup in 10.",
  "Sharing the sprint board — two tickets left.",
  "I can take the onboarding ticket.",
  "Great, assigning it to you now.",
  "Reminder: design review at 3pm today.",
  "I'll bring the latest prototypes.",
  "The new tokens are in — check the pinned message.",
  "Love the dark theme. Contrast looks solid.",
  "Agreed. Let's lock the palette today.",
  "Deploy window is Friday 10am, heads up.",
  "I'll be on call for the release.",
  "Thanks all — great progress this week.",
  "Retro notes are in the doc, please add yours.",
  "Added mine. The async standup idea worked well.",
  "Shipping the beta to 5% today.",
  "Metrics look healthy so far.",
];

const CHANNEL_POSTS = [
  "Telewave beta is live for everyone. Faster sync, folders, and stories — welcome aboard!",
  "Tip of the day: pin important messages in your groups so nobody has to scroll forever.",
  "We just crossed 10,000 fictional users in this demo world. Thanks for exploring!",
  "New in Telewave: reaction picker, forwarded labels, and day dividers. Try them in any chat.",
  "Weekend challenge: create a channel and invite three friends. Best name wins bragging rights.",
  "Maintenance complete. Everything is fictional, but the uptime is real (in this demo).",
];

async function upsertUser(p: (typeof PEOPLE)[number], idx: number) {
  const email = `${p.username}@telewave.example.test`;
  const hue = (idx * 47 + 180) % 360;
  const existing = await User.findOne({ seedKey: `user:${p.username}` }).lean();
  if (existing) return existing;
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const doc = await User.create({
    email, passwordHash, name: p.name, username: p.username, bio: p.bio,
    avatarHue: hue, seedKey: `user:${p.username}`,
    lastSeenAt: new Date(Date.now() - Math.floor(rand() * 3600_000)),
  });
  return doc.toObject();
}

async function ensureSavedChat(userId: mongoose.Types.ObjectId) {
  const dmKey = `${userId}_${userId}`;
  let chat = await Chat.findOne({ dmKey }).lean();
  if (!chat) {
    chat = await Chat.create({
      type: "dm", title: "Saved Messages", ownerId: userId,
      members: [{ userId, role: "owner" }], memberCount: 1, dmKey,
    }).then((d) => d.toObject());
  }
  return chat;
}

async function ensureDm(a: mongoose.Types.ObjectId, b: mongoose.Types.ObjectId) {
  const dmKey = [String(a), String(b)].sort().join("_");
  let chat = await Chat.findOne({ dmKey }).lean();
  if (!chat) {
    chat = await Chat.create({
      type: "dm", title: "", ownerId: a,
      members: [{ userId: a, role: "owner" }, { userId: b, role: "member" }],
      memberCount: 2, dmKey,
    }).then((d) => d.toObject());
  }
  return chat;
}

async function ensureGroup(seedKey: string, title: string, description: string, ownerId: mongoose.Types.ObjectId, memberIds: mongoose.Types.ObjectId[], type: "group" | "channel") {
  let chat = await Chat.findOne({ seedKey }).lean();
  if (!chat) {
    chat = await Chat.create({
      type, title, description, ownerId, seedKey,
      members: memberIds.map((id) => ({ userId: id, role: String(id) === String(ownerId) ? "owner" : "member" })),
      memberCount: memberIds.length,
    }).then((d) => d.toObject());
  }
  return chat;
}

async function addMessage(chatId: mongoose.Types.ObjectId, authorId: mongoose.Types.ObjectId, body: string, seedKey: string, createdAt: Date, extra: Record<string, unknown> = {}) {
  const existing = await Message.findOne({ seedKey }).lean();
  if (existing) return existing;
  const chat = await Chat.findById(chatId).select("seq").lean();
  const seq = ((chat as unknown as { seq: number })?.seq ?? 0) + 1;
  await Chat.updateOne({ _id: chatId }, { $set: { seq } });
  const msg = await Message.create({ chatId, authorId, body, seedKey, seq, createdAt, updatedAt: createdAt, ...extra });
  const preview = extra.kind === "poll" && extra.poll ? `📊 Poll: ${body}`.slice(0, 200) : body.slice(0, 200);
  await Chat.updateOne({ _id: chatId }, { $set: { lastMessageAt: createdAt, lastMessagePreview: preview } });
  return msg.toObject();
}

async function main() {
  const dbName = mongoose.connection.name || process.env.MONGODB_URI?.split("/").pop()?.split("?")[0] || "";
  await connectDB();
  const actualDb = mongoose.connection.db?.databaseName ?? dbName;
  if (!actualDb.endsWith("_ref")) throw new Error(`Refusing to seed unexpected database: ${actualDb}`);

  const users = [];
  for (let i = 0; i < PEOPLE.length; i++) users.push(await upsertUser(PEOPLE[i], i));
  const byUsername = new Map(users.map((u) => [u.username, u]));
  const ava = byUsername.get("ava_chen")!;
  const ben = byUsername.get("ben_okafor")!;
  const cleo = byUsername.get("cleo_martins")!;

  // Saved chats for the three demo accounts
  for (const u of [ava, ben, cleo]) await ensureSavedChat(u._id as mongoose.Types.ObjectId);

  const now = Date.now();
  const day = 24 * 3600 * 1000;

  // DMs: Ava-Ben, Ava-Cleo, Ben-Cleo
  const dmPairs: Array<[typeof ava, typeof ben]> = [
    [ava, ben], [ava, cleo], [ben, cleo],
  ];
  let dmIdx = 0;
  for (const [a, b] of dmPairs) {
    const chat = (await ensureDm(a._id as mongoose.Types.ObjectId, b._id as mongoose.Types.ObjectId))!;
    for (let i = 0; i < 8; i++) {
      const author = i % 2 === 0 ? a : b;
      const at = new Date(now - (8 - i) * 3600 * 1000 - Math.floor(rand() * 600_000));
      await addMessage(chat._id as mongoose.Types.ObjectId, author._id as mongoose.Types.ObjectId, DM_LINES[(dmIdx * 8 + i) % DM_LINES.length], `dm:${dmIdx}:${i}`, at);
    }
    dmIdx++;
  }

  // Groups
  const designMembers = users.slice(0, 8).map((u) => u._id as mongoose.Types.ObjectId);
  const design = (await ensureGroup("group:design-systems", "Design Systems", "Tokens, components and dark-theme craft.", ava._id as mongoose.Types.ObjectId, designMembers, "group"))!;
  for (let i = 0; i < 16; i++) {
    const author = users[i % 8];
    const at = new Date(now - (16 - i) * 5 * 3600 * 1000);
    const extra: Record<string, unknown> = {};
    if (i === 5) extra.reactions = [{ userId: ben._id, emoji: "❤️" }, { userId: cleo._id, emoji: "👍" }];
    if (i === 10) extra.reactions = [{ userId: ava._id, emoji: "🔥" }];
    await addMessage(design._id as mongoose.Types.ObjectId, author._id as mongoose.Types.ObjectId, GROUP_LINES[i], `group:design:${i}`, at, extra);
  }
  // pin first group message
  const firstGroupMsg = await Message.findOne({ seedKey: "group:design:0" }).lean();
  if (firstGroupMsg && !(await Chat.findById(design._id).select("pinnedMessageId").lean())?.pinnedMessageId) {
    await Chat.updateOne({ _id: design._id }, { $set: { pinnedMessageId: firstGroupMsg._id } });
  }

  const engMembers = users.slice(4, 12).map((u) => u._id as mongoose.Types.ObjectId);
  const eng = (await ensureGroup("group:engineering", "Engineering", "Build logs, deploys and on-call notes.", ben._id as mongoose.Types.ObjectId, engMembers, "group"))!;
  for (let i = 0; i < 12; i++) {
    const author = users[4 + (i % 8)];
    const at = new Date(now - (12 - i) * 7 * 3600 * 1000);
    await addMessage(eng._id as mongoose.Types.ObjectId, author._id as mongoose.Types.ObjectId, GROUP_LINES[(i + 3) % GROUP_LINES.length], `group:eng:${i}`, at);
  }

  // Channels
  const waveMembers = users.slice(0, 12).map((u) => u._id as mongoose.Types.ObjectId);
  const wave = (await ensureGroup("channel:wave-news", "Wave News", "Official Telewave announcements (fictional).", ava._id as mongoose.Types.ObjectId, waveMembers, "channel"))!;
  for (let i = 0; i < 6; i++) {
    const at = new Date(now - (6 - i) * day);
    await addMessage(wave._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, CHANNEL_POSTS[i], `channel:wave:${i}`, at, { views: 40 + i * 17 });
  }

  const makersMembers = users.slice(2, 10).map((u) => u._id as mongoose.Types.ObjectId);
  const makers = (await ensureGroup("channel:makers", "Makers Daily", "Build-in-public notes from the community.", cleo._id as mongoose.Types.ObjectId, makersMembers, "channel"))!;
  for (let i = 0; i < 5; i++) {
    const at = new Date(now - (5 - i) * day - 3600 * 1000);
    await addMessage(makers._id as mongoose.Types.ObjectId, cleo._id as mongoose.Types.ObjectId, CHANNEL_POSTS[(i + 2) % CHANNEL_POSTS.length], `channel:makers:${i}`, at, { views: 12 + i * 9 });
  }

  // Polls & quizzes (fictional demo content)
  const pollQuestion = "Where should the team offsite be?";
  const existingPoll = await Message.findOne({ seedKey: "poll:design:offsite" }).lean();
  if (!existingPoll) {
    await addMessage(design._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, pollQuestion, "poll:design:offsite", new Date(now - 3 * 3600 * 1000), {
      kind: "poll",
      poll: {
        question: pollQuestion,
        options: [
          { id: "opt_1", text: "Lisbon" },
          { id: "opt_2", text: "Kyoto" },
          { id: "opt_3", text: "Banff" },
        ],
        multipleAnswers: false,
        isQuiz: false,
        correctOptionId: null,
        explanation: "",
        closesAt: null,
        closedAt: null,
        votes: [
          { userId: ben._id, optionIds: ["opt_1"] },
          { userId: cleo._id, optionIds: ["opt_1"] },
          { userId: users[3]._id, optionIds: ["opt_2"] },
          { userId: users[4]._id, optionIds: ["opt_3"] },
        ],
      },
    });
  }
  const quizQuestion = "Which CSS property creates a stacking context?";
  const existingQuiz = await Message.findOne({ seedKey: "quiz:wave:css" }).lean();
  if (!existingQuiz) {
    await addMessage(wave._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, quizQuestion, "quiz:wave:css", new Date(now - 2 * day), {
      kind: "poll",
      views: 128,
      poll: {
        question: quizQuestion,
        options: [
          { id: "opt_1", text: "z-index alone" },
          { id: "opt_2", text: "opacity < 1" },
          { id: "opt_3", text: "position: static" },
        ],
        multipleAnswers: false,
        isQuiz: true,
        correctOptionId: "opt_2",
        explanation: "opacity below 1 forces a new stacking context (as do transforms and will-change).",
        closesAt: null,
        closedAt: null,
        votes: [
          { userId: ben._id, optionIds: ["opt_2"] },
          { userId: cleo._id, optionIds: ["opt_1"] },
          { userId: users[5]._id, optionIds: ["opt_2"] },
        ],
      },
    });
  }

  // Scheduled + silent examples (fictional demo content)
  const existingSched = await Message.findOne({ seedKey: "sched:design:reminder" }).lean();
  if (!existingSched) {
    await addMessage(design._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, "Reminder: design review moved to 3pm — bring the latest prototypes.", "sched:design:reminder", new Date(now - 3600 * 1000), {
      status: "scheduled",
      scheduledFor: new Date(now + 2 * 3600 * 1000),
      silent: false,
      seq: 0,
    });
  }
  const existingSilent = await Message.findOne({ seedKey: "silent:design:note" }).lean();
  if (!existingSilent) {
    await addMessage(design._id as mongoose.Types.ObjectId, ben._id as mongoose.Types.ObjectId, "Quiet note: tokens are frozen for the beta branch.", "silent:design:note", new Date(now - 30 * 60 * 1000), {
      silent: true,
    });
  }

  // Saved Messages content for Ava
  const saved = (await ensureSavedChat(ava._id as mongoose.Types.ObjectId))!;
  await addMessage(saved._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, "Idea: folders for every project, stories for the team, channels for announcements.", "saved:ava:0", new Date(now - 2 * day));
  await addMessage(saved._id as mongoose.Types.ObjectId, ava._id as mongoose.Types.ObjectId, "Reading list: dark UI tokens, cursor pagination, optimistic updates.", "saved:ava:1", new Date(now - day));

  // Stories (simulated)
  const storyCaptions = ["Golden hour over the studio", "New prototype day", "Coffee and code", "Weekend hike views", "Design crit, round two", "Shipping day energy"];
  for (let i = 0; i < 6; i++) {
    const u = users[i];
    const existing = await Story.findOne({ seedKey: `story:${i}` }).lean();
    if (!existing) {
      await Story.create({ userId: u._id, caption: storyCaptions[i], hue: u.avatarHue ?? 200, seedKey: `story:${i}`, createdAt: new Date(now - i * 3 * 3600 * 1000), updatedAt: new Date(now - i * 3 * 3600 * 1000) });
    }
  }

  const [uc, cc, mc, sc] = await Promise.all([
    User.countDocuments({}), Chat.countDocuments({}), Message.countDocuments({}), Story.countDocuments({}),
  ]);
  console.log("Telewave seed complete");
  console.log(`users=${uc} chats=${cc} messages=${mc} stories=${sc}`);
  console.log(`Demo password: ${DEMO_PASSWORD}`);
  console.log("Demo accounts: ava_chen@telewave.example.test, ben_okafor@telewave.example.test, cleo_martins@telewave.example.test");
  await mongoose.disconnect();
}

main().catch(async (e) => { console.error(e); await mongoose.disconnect().catch(() => undefined); process.exit(1); });
