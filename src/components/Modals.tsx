"use client";
import { useEffect, useState } from "react";
import type { Chat, PublicUser } from "./types";
import { Avatar, EmptyState, Modal, PrimaryButton, TextField } from "./ui/primitives";
import { api } from "@/lib/api-client";

export function NewChatModal({ onClose, onCreated, notify }: { onClose: () => void; onCreated: (c: Chat) => void; notify: (m: string) => void }) {
  const [kind, setKind] = useState<"group" | "channel" | "dm">("group");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<PublicUser[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const res = await api.get<PublicUser[]>(`/api/contacts${q.trim().length >= 2 ? `?q=${encodeURIComponent(q)}` : ""}`);
      if (!cancelled && res.ok) setPeople(res.data);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  async function create() {
    setError(""); setBusy(true);
    let res;
    if (kind === "dm") {
      if (!picked[0]) { setError("Pick a person first"); setBusy(false); return; }
      res = await api.post<Chat>("/api/chats", { type: "dm", userId: picked[0] });
    } else if (kind === "group") {
      res = await api.post<Chat>("/api/chats", { type: "group", title: title.trim(), description: desc.trim(), memberIds: picked });
    } else {
      res = await api.post<Chat>("/api/chats", { type: "channel", title: title.trim(), description: desc.trim(), memberIds: picked });
    }
    setBusy(false);
    if (!res.ok) { setError(res.error.message); return; }
    notify(kind === "channel" ? "Channel created" : kind === "group" ? "Group created" : "Chat opened");
    onCreated(res.data);
    onClose();
  }

  return (
    <Modal title="New chat" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex gap-2" role="tablist" aria-label="Chat type">
          {(["group", "channel", "dm"] as const).map((k) => (
            <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`flex-1 rounded-full py-2 text-sm font-medium capitalize transition-colors ${kind === k ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-input)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}>
              {k === "dm" ? "Message" : k}
            </button>
          ))}
        </div>
        {kind !== "dm" ? (
          <>
            <TextField label={kind === "channel" ? "Channel name" : "Group name"} value={title} onChange={setTitle} placeholder={kind === "channel" ? "Wave News" : "Design Systems"} />
            <TextField label="Description (optional)" value={desc} onChange={setDesc} placeholder="What is this about?" />
          </>
        ) : null}
        <TextField label={kind === "dm" ? "Who do you want to message?" : "Add people (optional)"} value={q} onChange={setQ} placeholder="Search by name or username" />
        <div className="max-h-52 overflow-y-auto scroll-thin">
          {people.length === 0 ? <p className="px-1 py-2 text-sm text-[var(--text-muted)]">No people found. Try a different search.</p> : people.map((u) => {
            const active = picked.includes(u.id);
            return (
              <button key={u.id} type="button" aria-pressed={active} onClick={() => setPicked((p) => (kind === "dm" ? [u.id] : p.includes(u.id) ? p.filter((x) => x !== u.id) : [...p, u.id]))} className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]">
                <Avatar name={u.name} hue={u.avatarHue} size={38} online={u.online} />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.name}</span><span className="block text-[12px] text-[var(--text-muted)]">@{u.username}</span></span>
                {active ? <span className="text-[var(--accent)]" aria-label="Selected">✓</span> : null}
              </button>
            );
          })}
        </div>
        {error ? <p role="alert" className="text-[13px] text-[var(--danger)]">{error}</p> : null}
        <PrimaryButton onClick={create} loading={busy} disabled={kind !== "dm" && !title.trim()}>
          {kind === "channel" ? "Create channel" : kind === "group" ? "Create group" : "Open chat"}
        </PrimaryButton>
      </div>
    </Modal>
  );
}

export function ForwardModal({ chats, onClose, onPick }: { chats: Chat[]; onClose: () => void; onPick: (c: Chat) => void }) {
  const [q, setQ] = useState("");
  const list = chats.filter((c) => !q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Modal title="Forward to…" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <TextField label="Search chats" value={q} onChange={setQ} placeholder="Chat name" />
        <div className="max-h-64 overflow-y-auto scroll-thin">
          {list.length === 0 ? <EmptyState title="No chats found" hint="You have no chats matching that search." /> : list.map((c) => (
            <button key={c.id} onClick={() => onPick(c)} className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]">
              <Avatar name={c.title} hue={c.otherUser?.avatarHue ?? 200} size={38} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.title}</span><span className="block text-[12px] capitalize text-[var(--text-muted)]">{c.type === "dm" ? "Private chat" : c.type}</span></span>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export function SettingsModal({ me, onClose, onSaved, notify }: { me: PublicUser; onClose: () => void; onSaved: (u: PublicUser) => void; notify: (m: string) => void }) {
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username);
  const [bio, setBio] = useState(me.bio);
  const [hue, setHue] = useState(me.avatarHue);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    const res = await api.patch<PublicUser>("/api/users", { name: name.trim(), username: username.trim().toLowerCase(), bio: bio.trim(), avatarHue: hue });
    setBusy(false);
    if (!res.ok) { setError(res.error.message); return; }
    notify("Profile saved");
    onSaved(res.data);
    onClose();
  }
  return (
    <Modal title="Settings" onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={name || me.name} hue={hue} size={72} />
          <div className="flex-1">
            <label htmlFor="hue-range" className="mb-1 block text-[13px] font-medium text-[var(--text-secondary)]">Avatar colour</label>
            <input id="hue-range" type="range" min={0} max={360} value={hue} onChange={(e) => setHue(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </div>
        </div>
        <TextField label="Name" value={name} onChange={setName} />
        <TextField label="Username" value={username} onChange={setUsername} hint="Unique. Letters, numbers and underscores." />
        <TextField label="Bio" value={bio} onChange={setBio} placeholder="Tell people a little about yourself" />
        {error ? <p role="alert" className="text-[13px] text-[var(--danger)]">{error}</p> : null}
        <PrimaryButton type="submit" loading={busy}>Save changes</PrimaryButton>
      </form>
    </Modal>
  );
}

export function StoryViewer({ story, onClose, onOpenChat }: { story: { userName: string; caption: string; hue: number; avatarHue: number; userId: string }; onClose: () => void; onOpenChat: (userId: string) => void }) {
  return (
    <Modal title={story.userName} onClose={onClose}>
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-56 w-full items-center justify-center rounded-[var(--radius-lg)]" style={{ background: `linear-gradient(150deg, hsl(${story.hue} 65% 32%), hsl(${(story.hue + 70) % 360} 65% 22%))` }}>
          <Avatar name={story.userName} hue={story.avatarHue} size={84} />
        </div>
        <p className="text-center text-[15px]">{story.caption || "No caption"}</p>
        <p className="text-[12px] text-[var(--text-muted)]">Simulated story — demo content only.</p>
        <PrimaryButton onClick={() => onOpenChat(story.userId)}>Message {story.userName.split(" ")[0]}</PrimaryButton>
      </div>
    </Modal>
  );
}
