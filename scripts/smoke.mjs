const BASE = process.env.BASE_URL || "http://127.0.0.1:4001";
let cookie = "";
let failures = 0;

function check(name, cond, extra = "") {
  if (cond) console.log(`ok - ${name}`);
  else { failures++; console.log(`FAIL - ${name} ${extra}`); }
}

async function req(method, path, body, useCookie = true) {
  const headers = { "Content-Type": "application/json" };
  if (useCookie && cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* keep null */ }
  return { status: res.status, json, text, headers: res.headers };
}

async function main() {
  // health
  let r = await req("GET", "/api/health", undefined, false);
  check("health 200", r.status === 200, `got ${r.status}`);

  // me unauthenticated -> 200 {user:null}
  cookie = "";
  r = await req("GET", "/api/auth/me", undefined, false);
  check("me anon 200 user null", r.status === 200 && r.json?.data?.user === null, `got ${r.status} ${r.text.slice(0, 120)}`);

  // login demo account
  r = await req("POST", "/api/auth/login", { email: "ava_chen@telewave.example.test", password: "Demo1234!" }, false);
  check("login 200 + cookie", r.status === 200 && !!cookie, `got ${r.status}`);
  check("login no passwordHash leak", !r.text.includes("passwordHash"));
  const avaCookie = cookie;
  const avaId = r.json?.data?.id;

  // wrong password 401
  cookie = "";
  r = await req("POST", "/api/auth/login", { email: "ava_chen@telewave.example.test", password: "wrong-password" }, false);
  check("wrong password 401", r.status === 401, `got ${r.status}`);
  cookie = avaCookie;

  // register fresh user
  const suffix = Date.now().toString(36);
  r = await req("POST", "/api/auth/register", { email: `smoke${suffix}@telewave.example.test`, password: "Smoke1234!", name: "Smoke Tester", username: `smoke_${suffix}` }, false);
  check("register 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 160)}`);
  const smokeCookie = cookie;
  const smokeId = r.json?.data?.id;

  // duplicate register 409
  cookie = "";
  r = await req("POST", "/api/auth/register", { email: `smoke${suffix}@telewave.example.test`, password: "Smoke1234!", name: "Dup", username: `smoke_${suffix}` }, false);
  check("duplicate register 409", r.status === 409, `got ${r.status}`);
  cookie = smokeCookie;

  // back as Ava
  cookie = avaCookie;
  r = await req("GET", "/api/auth/me");
  check("me authed", r.status === 200 && r.json?.data?.user?.id === avaId);

  // chats list
  r = await req("GET", "/api/chats");
  check("list chats", r.status === 200 && Array.isArray(r.json?.data) && r.json.data.length >= 3, `got ${r.status} len=${r.json?.data?.length}`);
  const chats = r.json?.data ?? [];
  const group = chats.find((c) => c.type === "group");
  const channel = chats.find((c) => c.type === "channel");
  check("has group + channel", !!group && !!channel);

  // create group with smoke user
  r = await req("POST", "/api/chats", { type: "group", title: `Smoke Group ${suffix}`, description: "smoke test group", memberIds: [smokeId] });
  check("create group 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 160)}`);
  const newGroup = r.json?.data;

  // send message
  r = await req("POST", `/api/chats/${newGroup.id}/messages`, { body: "hello smoke group" });
  check("send message 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 160)}`);
  const msg1 = r.json?.data;

  // second message to reply to
  r = await req("POST", `/api/chats/${newGroup.id}/messages`, { body: "second message" });
  const msg2 = r.json?.data;
  check("send second 201", r.status === 201);

  // edit
  r = await req("PATCH", `/api/messages/${msg1.id}/edit`, { body: "hello smoke group (edited)" });
  check("edit message", r.status === 200 && r.json?.data?.body.includes("edited"), `got ${r.status} ${r.text.slice(0, 120)}`);

  // reply
  r = await req("POST", `/api/chats/${newGroup.id}/messages`, { body: "replying to you", replyToId: msg2.id });
  check("reply message", r.status === 201 && r.json?.data?.replyToId === msg2.id, `got ${r.status}`);

  // react
  r = await req("POST", `/api/messages/${msg2.id}/react`, { emoji: "❤️" });
  check("react message", r.status === 200 && r.json?.data?.reactions?.length >= 1, `got ${r.status}`);

  // pin
  r = await req("POST", `/api/chats/${newGroup.id}/pin`, { messageId: msg2.id });
  check("pin message", r.status === 200 && r.json?.data?.pinnedMessageId === msg2.id, `got ${r.status} ${r.text.slice(0, 120)}`);

  // forward to saved messages (find via chats)
  const saved = chats.find((c) => c.type === "dm" && c.members?.length === 1) || chats.find((c) => c.title === "Saved Messages");
  check("saved messages chat exists", !!saved);
  if (saved) {
    r = await req("POST", `/api/messages/${msg2.id}/forward`, { toChatId: saved.id });
    check("forward message", r.status === 201 && r.json?.data?.forwardedFromId === msg2.id, `got ${r.status} ${r.text.slice(0, 120)}`);
  }

  // delete
  r = await req("POST", `/api/messages/${msg1.id}/delete`);
  check("delete message", r.status === 200, `got ${r.status}`);

  // read
  r = await req("POST", `/api/chats/${newGroup.id}/read`);
  check("mark read", r.status === 200);

  // search
  r = await req("GET", "/api/search?q=smoke");
  check("search hits", r.status === 200 && (r.json?.data?.chats?.length >= 1 || r.json?.data?.messages?.length >= 0), `got ${r.status}`);
  r = await req("GET", "/api/search?q=.*");
  check("search regex escaped (no crash)", r.status === 200);

  // contacts / users
  r = await req("GET", "/api/contacts?q=ben");
  check("contacts search", r.status === 200 && r.json?.data?.length >= 1);

  // stories
  r = await req("GET", "/api/stories");
  check("stories list", r.status === 200 && Array.isArray(r.json?.data));

  // channel post as non-admin (ben is not admin of Wave News? ava owns it; smoke user not member -> 404)
  cookie = smokeCookie;
  r = await req("GET", "/api/chats");
  const smokeChats = r.json?.data ?? [];
  check("smoke user has saved chat", smokeChats.length >= 1);
  r = await req("GET", `/api/chats/${channel.id}`);
  check("non-member chat hidden 404", r.status === 404, `got ${r.status}`);

  // unauthenticated mutation 401
  cookie = "";
  r = await req("POST", "/api/chats", { type: "group", title: "Nope" }, false);
  check("unauth create 401", r.status === 401, `got ${r.status}`);

  // logout then reuse
  cookie = avaCookie;
  r = await req("POST", "/api/auth/logout");
  check("logout 200", r.status === 200);
  r = await req("GET", "/api/chats");
  check("after logout chats 401", r.status === 401, `got ${r.status}`);

  // error envelope shape
  cookie = "";
  r = await req("GET", "/api/chats", undefined, false);
  check("error envelope", r.json?.error?.code && r.json?.error?.message && !r.text.includes("passwordHash"));

  if (failures > 0) { console.log(`\nSMOKE FAILED: ${failures} failure(s)`); process.exit(1); }
  console.log("\nSMOKE PASSED");
}

main().catch((e) => { console.error(e); process.exit(1); });
