"use client";
import { useEffect, useRef, useState } from "react";
import type { Chat, PublicUser, SearchResults } from "./types";
import { Avatar, EmptyState } from "./ui/primitives";
import { api } from "@/lib/api-client";

export function SearchOverlay({
  onClose, onOpenChat, onOpenUser, chats,
}: {
  onClose: () => void;
  onOpenChat: (c: Chat) => void;
  onOpenUser: (u: PublicUser) => void;
  chats: Chat[];
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      if (q.trim().length < 2) { if (!cancelled) setResults(null); return; }
      if (!cancelled) setBusy(true);
      const res = await api.get<SearchResults>(`/api/search?q=${encodeURIComponent(q.trim())}`);
      if (!cancelled) { if (res.ok) setResults(res.data); setBusy(false); }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q]);

  const chatById = new Map(chats.map((c) => [c.id, c]));

  return (
    <div className="fixed inset-0 z-40 bg-black/50" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search">
      <div className="anim-pop mx-auto mt-16 w-[min(560px,92vw)] overflow-hidden rounded-[var(--radius-lg)] bg-[var(--bg-panel)] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-[var(--text-muted)]"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages, people and chats…" aria-label="Search" className="flex-1 bg-transparent text-[15px] placeholder:text-[var(--text-muted)] focus:outline-none" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} />
          <button onClick={onClose} aria-label="Close search" className="rounded-full px-2 py-1 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Esc</button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto scroll-thin p-2">
          {q.trim().length < 2 ? (
            <EmptyState title="Search Telewave" hint="Type at least 2 characters to search people, chats and messages." />
          ) : busy && !results ? (
            <p className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">Searching…</p>
          ) : results && results.chats.length === 0 && results.people.length === 0 && results.messages.length === 0 ? (
            <EmptyState title={`No results for “${q.trim()}”`} hint="Try a different spelling, or search for a person by username." />
          ) : results ? (
            <div className="flex flex-col gap-4 p-1">
              {results.people.length > 0 ? (
                <section>
                  <h3 className="px-2 pb-1 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">People</h3>
                  {results.people.map((u) => (
                    <button key={u.id} onClick={() => onOpenUser(u)} className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]">
                      <Avatar name={u.name} hue={u.avatarHue} size={40} online={u.online} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.name}</span><span className="block text-[12px] text-[var(--text-muted)]">@{u.username}</span></span>
                    </button>
                  ))}
                </section>
              ) : null}
              {results.chats.length > 0 ? (
                <section>
                  <h3 className="px-2 pb-1 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Chats</h3>
                  {results.chats.map((c) => (
                    <button key={c.id} onClick={() => { const full = chatById.get(c.id); if (full) onOpenChat(full); }} className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]">
                      <Avatar name={c.title} hue={200} size={40} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{c.title}</span><span className="block text-[12px] capitalize text-[var(--text-muted)]">{c.type} · {c.memberCount} members</span></span>
                    </button>
                  ))}
                </section>
              ) : null}
              {results.messages.length > 0 ? (
                <section>
                  <h3 className="px-2 pb-1 text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">Messages</h3>
                  {results.messages.map((m) => {
                    const chat = chatById.get(m.chatId);
                    return (
                      <button key={m.id} onClick={() => { if (chat) onOpenChat(chat); }} className="flex w-full flex-col gap-0.5 rounded-[var(--radius-md)] px-2 py-2 text-left hover:bg-[var(--bg-hover)]">
                        <span className="text-[13px] font-medium text-[var(--accent)]">{chat?.title ?? "Chat"} · {m.authorName}</span>
                        <span className="truncate text-sm text-[var(--text-secondary)]">{m.snippet}</span>
                      </button>
                    );
                  })}
                </section>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
