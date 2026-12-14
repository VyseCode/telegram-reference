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

export type PollDraft = {
  question: string;
  options: string[];
  multipleAnswers: boolean;
  isQuiz: boolean;
  correctIndex: number;
  explanation: string;
  closesAtLocal: string;
};

export function PollComposerModal({ onClose, onCreate, busy }: {
  onClose: () => void;
  onCreate: (draft: PollDraft) => void;
  busy?: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [multipleAnswers, setMultipleAnswers] = useState(false);
  const [isQuiz, setIsQuiz] = useState(false);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [explanation, setExplanation] = useState("");
  const [closesAtLocal, setClosesAtLocal] = useState("");
  const [error, setError] = useState("");

  function setOption(i: number, v: string) {
    setOptions((prev) => prev.map((o, j) => (j === i ? v : o)));
  }
  function addOption() {
    if (options.length >= 10) return;
    setOptions((prev) => [...prev, ""]);
  }
  function removeOption(i: number) {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((_, j) => j !== i));
    setCorrectIndex((c) => (c > i ? c - 1 : c >= options.length - 1 ? options.length - 2 : c));
  }
  function submit() {
    const filled = options.map((o) => o.trim());
    if (!question.trim()) { setError("Add a question"); return; }
    if (filled.some((o) => !o)) { setError("Fill in every option, or remove the empty ones"); return; }
    if (new Set(filled.map((o) => o.toLowerCase())).size !== filled.length) { setError("Options must be different"); return; }
    setError("");
    onCreate({ question: question.trim(), options: filled, multipleAnswers, isQuiz, correctIndex, explanation: explanation.trim(), closesAtLocal });
  }
  return (
    <Modal title="Create poll" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <TextField label="Question" value={question} onChange={setQuestion} placeholder="What should we decide?" />
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium text-[var(--text-secondary)]">Options (2–10)</span>
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              {isQuiz ? (
                <label className="flex items-center gap-1 text-[12px] text-[var(--text-secondary)]" title="Correct answer">
                  <input type="radio" name="poll-correct" checked={correctIndex === i} onChange={() => setCorrectIndex(i)} aria-label={`Mark option ${i + 1} as correct`} className="accent-[var(--accent)]" />
                  correct
                </label>
              ) : null}
              <input
                value={o}
                onChange={(e) => setOption(i, e.target.value)}
                placeholder={`Option ${i + 1}`}
                aria-label={`Option ${i + 1}`}
                maxLength={100}
                className="h-10 min-w-0 flex-1 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              {options.length > 2 ? (
                <button type="button" onClick={() => removeOption(i)} aria-label={`Remove option ${i + 1}`} className="rounded-full px-2 py-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--danger)]">✕</button>
              ) : null}
            </div>
          ))}
          {options.length < 10 ? (
            <button type="button" onClick={addOption} className="self-start text-[13px] font-medium text-[var(--accent)] hover:underline">+ Add option</button>
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <input type="checkbox" checked={multipleAnswers} disabled={isQuiz} onChange={(e) => setMultipleAnswers(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
          Allow multiple answers
        </label>
        <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
          <input type="checkbox" checked={isQuiz} onChange={(e) => { setIsQuiz(e.target.checked); if (e.target.checked) setMultipleAnswers(false); }} className="h-4 w-4 accent-[var(--accent)]" />
          Quiz mode — one correct answer, revealed after voting
        </label>
        {isQuiz ? (
          <TextField label="Explanation (optional)" value={explanation} onChange={setExplanation} placeholder="Shown after someone answers" />
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="poll-closes" className="text-[13px] font-medium text-[var(--text-secondary)]">Closes at (optional)</label>
          <input
            id="poll-closes"
            type="datetime-local"
            value={closesAtLocal}
            onChange={(e) => setClosesAtLocal(e.target.value)}
            className="h-11 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-[15px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        {error ? <p role="alert" className="text-[13px] text-[var(--danger)]">{error}</p> : null}
        <PrimaryButton onClick={submit} loading={busy}>Create poll</PrimaryButton>
      </div>
    </Modal>
  );
}

export function ScheduledModal({ messages, onClose, onEdit, onCancel, notify }: {
  messages: import("./types").Message[];
  onClose: () => void;
  onEdit: (m: import("./types").Message, patch: { body?: string; scheduledFor?: string; silent?: boolean }) => Promise<boolean>;
  onCancel: (m: import("./types").Message) => void;
  notify: (m: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [editWhen, setEditWhen] = useState("");
  const [editSilent, setEditSilent] = useState(false);
  const [busy, setBusy] = useState(false);

  function startEdit(m: import("./types").Message) {
    setEditingId(m.id);
    setEditBody(m.body);
    setEditSilent(m.silent);
    if (m.scheduledFor) {
      const d = new Date(m.scheduledFor);
      const pad = (n: number) => String(n).padStart(2, "0");
      setEditWhen(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
    } else {
      setEditWhen("");
    }
  }
  async function save(m: import("./types").Message) {
    if (!editBody.trim()) { notify("Message body cannot be empty"); return; }
    setBusy(true);
    const ok = await onEdit(m, {
      body: editBody.trim(),
      silent: editSilent,
      ...(editWhen ? { scheduledFor: new Date(editWhen).toISOString() } : {}),
    });
    setBusy(false);
    if (ok) setEditingId(null);
  }
  return (
    <Modal title="Scheduled messages" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] text-[var(--text-muted)]">Only you can see these until they are delivered. Due messages appear in the chat automatically.</p>
        {messages.length === 0 ? (
          <p className="py-4 text-center text-sm text-[var(--text-muted)]">No scheduled messages in this chat.</p>
        ) : messages.map((m) => (
          <div key={m.id} className="rounded-[var(--radius-md)] bg-[var(--bg-input)] px-3 py-2.5">
            {editingId === m.id ? (
              <div className="flex flex-col gap-2">
                <textarea value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={2} aria-label="Scheduled message text" className="w-full rounded-[var(--radius-md)] bg-black/25 px-2.5 py-1.5 text-[14px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]" />
                <input type="datetime-local" value={editWhen} onChange={(e) => setEditWhen(e.target.value)} aria-label="Send at" className="h-10 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none" />
                <label className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                  <input type="checkbox" checked={editSilent} onChange={(e) => setEditSilent(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Send silently
                </label>
                <div className="flex gap-2">
                  <button onClick={() => void save(m)} disabled={busy} className="rounded-full bg-[var(--accent)] px-3 py-1 text-[13px] font-medium text-white disabled:opacity-50">Save</button>
                  <button onClick={() => setEditingId(null)} className="rounded-full px-3 py-1 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap break-words text-[14px]">{m.body}</p>
                <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                  Sends {m.scheduledFor ? new Date(m.scheduledFor).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                  {m.silent ? " · silently 🔕" : ""}
                </p>
                <div className="mt-2 flex gap-2">
                  <button onClick={() => startEdit(m)} className="rounded-full bg-[var(--bg-panel)] px-3 py-1 text-[13px] font-medium text-[var(--accent)] hover:bg-[var(--bg-hover)]">Edit</button>
                  <button onClick={() => onCancel(m)} className="rounded-full px-3 py-1 text-[13px] font-medium text-[var(--danger)] hover:bg-[var(--bg-hover)]">Cancel send</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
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
