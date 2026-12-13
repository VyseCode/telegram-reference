"use client";
import { useMemo, useState } from "react";
import type { Chat, Story } from "./types";
import { Avatar, Badge, EmptyState, IconButton, SkeletonRows } from "./ui/primitives";
import { BookmarkIcon, MegaphoneIcon, MenuIcon, PlusIcon, SearchIcon, UsersIcon } from "./icons";

export type Folder = "all" | "unread" | "groups" | "channels" | "personal";

const FOLDERS: Array<{ id: Folder; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "groups", label: "Groups" },
  { id: "channels", label: "Channels" },
  { id: "personal", label: "Personal" },
];

function timeLabel(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { day: "2-digit", month: "short" });
}

function chatIcon(chat: Chat) {
  if (chat.type === "channel") return <MegaphoneIcon size={16} className="text-[var(--text-muted)]" />;
  if (chat.type === "group") return <UsersIcon size={16} className="text-[var(--text-muted)]" />;
  return null;
}

export function ChatList({
  chats, stories, loading, selectedId, meId, onSelect, onNewChat, onOpenMenu, onStoryClick, onSearchFocus,
}: {
  chats: Chat[]; stories: Story[]; loading: boolean; selectedId: string | null; meId: string;
  onSelect: (c: Chat) => void; onNewChat: () => void; onOpenMenu: () => void;
  onStoryClick: (s: Story) => void; onSearchFocus: () => void;
}) {
  const [folder, setFolder] = useState<Folder>("all");
  const [filter, setFilter] = useState("");

  const filtered = useMemo(() => {
    let list = chats;
    if (folder === "unread") list = list.filter((c) => (c.unreadCount ?? 0) > 0);
    else if (folder === "groups") list = list.filter((c) => c.type === "group");
    else if (folder === "channels") list = list.filter((c) => c.type === "channel");
    else if (folder === "personal") list = list.filter((c) => c.type === "dm");
    if (filter.trim()) {
      const q = filter.trim().toLowerCase();
      list = list.filter((c) => c.title.toLowerCase().includes(q) || c.lastMessagePreview.toLowerCase().includes(q));
    }
    return list;
  }, [chats, folder, filter]);

  const counts = useMemo(() => ({
    unread: chats.filter((c) => (c.unreadCount ?? 0) > 0).length,
    groups: chats.filter((c) => c.type === "group").length,
    channels: chats.filter((c) => c.type === "channel").length,
    personal: chats.filter((c) => c.type === "dm").length,
  }), [chats]);

  return (
    <div className="flex h-full flex-col bg-[var(--bg-rail)]">
      <div className="flex items-center gap-1 px-2 pt-2">
        <IconButton label="Menu" onClick={onOpenMenu}><MenuIcon /></IconButton>
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"><SearchIcon size={18} /></span>
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onFocus={onSearchFocus}
            placeholder="Search"
            aria-label="Search chats"
            className="h-10 w-full rounded-full bg-[var(--bg-input)] pl-10 pr-3 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <IconButton label="New chat" onClick={onNewChat}><PlusIcon /></IconButton>
      </div>

      <div className="mt-1 flex gap-1 overflow-x-auto px-2 scroll-thin" role="tablist" aria-label="Chat folders">
        {FOLDERS.map((f) => {
          const active = folder === f.id;
          const count = f.id === "all" ? chats.length : f.id === "unread" ? counts.unread : f.id === "groups" ? counts.groups : f.id === "channels" ? counts.channels : counts.personal;
          return (
            <button
              key={f.id}
              role="tab"
              aria-selected={active}
              onClick={() => setFolder(f.id)}
              className={`relative whitespace-nowrap px-3 py-2 text-[14px] font-medium transition-colors ${active ? "text-[var(--accent)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}
            >
              {f.label}
              {count > 0 && f.id !== "all" ? <span className="ml-1.5 text-[12px] text-[var(--text-muted)]">{count}</span> : null}
              {active ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" /> : null}
            </button>
          );
        })}
      </div>

      {stories.length > 0 ? (
        <div className="flex gap-3 overflow-x-auto px-3 py-2.5 scroll-thin" aria-label="Stories">
          {stories.slice(0, 12).map((s) => (
            <button key={s.id} onClick={() => onStoryClick(s)} className="flex shrink-0 flex-col items-center gap-1" aria-label={`Story by ${s.userName}`}>
              <span className="rounded-full p-[2px]" style={{ background: `linear-gradient(135deg, hsl(${s.hue} 80% 55%), hsl(${(s.hue + 60) % 360} 80% 55%))` }}>
                <Avatar name={s.userName} hue={s.avatarHue} size={44} />
              </span>
              <span className="max-w-14 truncate text-[11px] text-[var(--text-secondary)]">{s.mine ? "You" : s.userName.split(" ")[0]}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto scroll-thin">
        {loading ? <SkeletonRows count={8} /> : filtered.length === 0 ? (
          <EmptyState title="No chats here" hint={folder === "unread" ? "You are all caught up. Unread chats will appear here." : "Start a new conversation with the + button."} />
        ) : (
          filtered.map((chat) => {
            const selected = chat.id === selectedId;
            const isSaved = chat.type === "dm" && chat.members.length === 1;
            const unread = chat.unreadCount ?? 0;
            return (
              <button
                key={chat.id}
                onClick={() => onSelect(chat)}
                aria-current={selected ? "true" : undefined}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors duration-150 ${selected ? "bg-[var(--bg-active)]" : "hover:bg-[var(--bg-hover)]"}`}
              >
                {isSaved ? (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white"><BookmarkIcon size={22} /></span>
                ) : (
                  <Avatar name={chat.title} hue={chat.otherUser?.avatarHue ?? 200} size={48} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-medium leading-tight">{chat.title}</span>
                    {chatIcon(chat)}
                  </span>
                  <span className={`block truncate text-[14px] leading-snug ${unread > 0 ? "text-[var(--text-secondary)]" : "text-[var(--text-muted)]"}`}>
                    {chat.lastMessagePreview || (chat.type === "channel" ? "No posts yet" : "No messages yet")}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`text-[12px] ${unread > 0 ? "text-[var(--accent)]" : "text-[var(--text-muted)]"}`}>{timeLabel(chat.lastMessageAt)}</span>
                  {unread > 0 ? <Badge>{unread > 99 ? "99+" : unread}</Badge> : null}
                </span>
              </button>
            );
          })
        )}
      </div>
      <p className="sr-only">Signed in as user {meId}</p>
    </div>
  );
}
