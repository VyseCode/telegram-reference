"use client";
import { useState } from "react";
import type { Chat } from "./types";
import { Avatar, GhostButton, IconButton, Modal, PrimaryButton, TextField } from "./ui/primitives";
import { BookmarkIcon, CloseIcon, MegaphoneIcon, UsersIcon } from "./icons";

export function InfoPanel({
  chat, meId, onClose, onLeave, onAddMembers, onRemoveMember, onSetRole, onEditChat, onToggleMute, onJoin, notify,
}: {
  chat: Chat; meId: string;
  onClose: () => void;
  onLeave: (c: Chat) => void;
  onAddMembers: (c: Chat, ids: string[]) => void;
  onRemoveMember: (c: Chat, userId: string) => void;
  onSetRole: (c: Chat, userId: string, role: "admin" | "member") => void;
  onEditChat: (c: Chat, patch: { title?: string; description?: string }) => void;
  onToggleMute: (c: Chat) => void;
  onJoin: (c: Chat) => void;
  notify: (msg: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(chat.title);
  const [desc, setDesc] = useState(chat.description);
  const [adding, setAdding] = useState(false);
  const isSaved = chat.type === "dm" && chat.members.length === 1;
  const isAdmin = chat.myRole === "owner" || chat.myRole === "admin";
  const isOwner = chat.myRole === "owner";
  const subtitle = chat.type === "channel" ? `${chat.memberCount} subscribers` : chat.type === "group" ? `${chat.memberCount} members` : isSaved ? "Saved Messages" : "online";

  return (
    <aside className="flex h-full w-[320px] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]" aria-label="Chat info">
      <div className="flex items-center justify-between px-3 py-2">
        <h2 className="text-[15px] font-semibold">Info</h2>
        <IconButton label="Close info panel" onClick={onClose}><CloseIcon size={18} /></IconButton>
      </div>
      <div className="flex flex-col items-center gap-2 px-4 pb-4 pt-2 text-center">
        {isSaved ? (
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-[var(--accent)] text-white"><BookmarkIcon size={40} /></span>
        ) : (
          <Avatar name={chat.title} hue={chat.otherUser?.avatarHue ?? 200} size={96} />
        )}
        <p className="text-[17px] font-semibold leading-tight">{chat.title}</p>
        <p className="text-[13px] text-[var(--text-muted)]">{subtitle}</p>
        {chat.description ? <p className="text-[13px] text-[var(--text-secondary)]">{chat.description}</p> : null}
        {chat.otherUser ? <p className="text-[13px] text-[var(--accent)]">@{chat.otherUser.username}</p> : null}
      </div>

      <div className="flex flex-col gap-1 px-3">
        {isAdmin && chat.type !== "dm" ? (
          <GhostButton onClick={() => { setTitle(chat.title); setDesc(chat.description); setEditing(true); }}>Edit chat info</GhostButton>
        ) : null}
        {chat.type !== "dm" && isAdmin ? (
          <GhostButton onClick={() => setAdding(true)}>Add members</GhostButton>
        ) : null}
        <GhostButton onClick={() => onToggleMute(chat)}>Mute notifications</GhostButton>
        {chat.type === "channel" && !isAdmin ? (
          <GhostButton onClick={() => onJoin(chat)}>Subscribe</GhostButton>
        ) : null}
        {!isSaved ? <GhostButton danger onClick={() => onLeave(chat)}>{chat.type === "channel" ? "Unsubscribe" : "Leave chat"}</GhostButton> : null}
      </div>

      {chat.type !== "dm" ? (
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto scroll-thin px-3 pb-4">
          <p className="mb-2 flex items-center gap-2 px-1 text-[13px] font-medium text-[var(--text-muted)]">
            {chat.type === "channel" ? <MegaphoneIcon size={16} /> : <UsersIcon size={16} />}
            {chat.type === "channel" ? `${chat.memberCount} subscribers` : `${chat.memberCount} members`}
          </p>
          <ul className="flex flex-col">
            {chat.members.map((m) => (
              <li key={m.userId} className="flex items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 hover:bg-[var(--bg-hover)]">
                <Avatar name={m.name || m.username} hue={m.avatarHue} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium">{m.name || m.username}{m.userId === meId ? " (you)" : ""}</span>
                  <span className="block text-[12px] capitalize text-[var(--text-muted)]">{m.role === "owner" ? "owner" : m.role}</span>
                </span>
                {isOwner && m.userId !== meId ? (
                  <span className="flex gap-1">
                    <button onClick={() => onSetRole(chat, m.userId, m.role === "admin" ? "member" : "admin")} className="rounded-full bg-[var(--bg-input)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                      {m.role === "admin" ? "Demote" : "Promote"}
                    </button>
                    <button onClick={() => onRemoveMember(chat, m.userId)} aria-label={`Remove ${m.name}`} className="rounded-full bg-[var(--bg-input)] px-2.5 py-1 text-[12px] text-[var(--danger)]">Remove</button>
                  </span>
                ) : isAdmin && m.userId !== meId && m.role !== "owner" ? (
                  <button onClick={() => onRemoveMember(chat, m.userId)} aria-label={`Remove ${m.name}`} className="rounded-full bg-[var(--bg-input)] px-2.5 py-1 text-[12px] text-[var(--danger)]">Remove</button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="px-5 text-[13px] text-[var(--text-muted)]">Private chat. Messages here are only visible to participants.</p>
      )}

      {editing ? (
        <Modal title="Edit chat info" onClose={() => setEditing(false)}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onEditChat(chat, { title: title.trim() || undefined, description: desc }); setEditing(false); }}>
            <TextField label="Title" value={title} onChange={setTitle} />
            <TextField label="Description" value={desc} onChange={setDesc} placeholder="What is this chat about?" />
            <PrimaryButton type="submit">Save changes</PrimaryButton>
          </form>
        </Modal>
      ) : null}

      {adding ? (
        <Modal title="Add members" onClose={() => setAdding(false)}>
          <AddMembersPicker chat={chat} onDone={(ids) => { if (ids.length) onAddMembers(chat, ids); setAdding(false); notify(ids.length ? "Members added" : "No members selected"); }} />
        </Modal>
      ) : null}
    </aside>
  );
}

function AddMembersPicker({ chat, onDone }: { chat: Chat; onDone: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Array<{ id: string; name: string; username: string; avatarHue: number }>>([]);
  const [picked, setPicked] = useState<string[]>([]);
  async function search(v: string) {
    setQ(v);
    if (v.trim().length < 2) { setResults([]); return; }
    const res = await fetch(`/api/users?q=${encodeURIComponent(v)}`, { credentials: "include" });
    const body = await res.json().catch(() => null);
    if (body?.ok) setResults(body.data.filter((u: { id: string }) => !chat.members.some((m) => m.userId === u.id)));
  }
  return (
    <div className="flex flex-col gap-3">
      <TextField label="Search people" value={q} onChange={search} placeholder="Type a name or username" />
      <div className="max-h-56 overflow-y-auto scroll-thin">
        {results.map((u) => (
          <button key={u.id} type="button" onClick={() => setPicked((p) => (p.includes(u.id) ? p.filter((x) => x !== u.id) : [...p, u.id]))} className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]" aria-pressed={picked.includes(u.id)}>
            <Avatar name={u.name} hue={u.avatarHue} size={36} />
            <span className="flex-1"><span className="block text-sm font-medium">{u.name}</span><span className="block text-[12px] text-[var(--text-muted)]">@{u.username}</span></span>
            {picked.includes(u.id) ? <span className="text-[var(--accent)]" aria-label="Selected">✓</span> : null}
          </button>
        ))}
        {q.trim().length >= 2 && results.length === 0 ? <p className="px-2 py-3 text-sm text-[var(--text-muted)]">No people found.</p> : null}
      </div>
      <PrimaryButton onClick={() => onDone(picked)} disabled={picked.length === 0}>Add {picked.length > 0 ? `${picked.length} ` : ""}member{picked.length === 1 ? "" : "s"}</PrimaryButton>
    </div>
  );
}
