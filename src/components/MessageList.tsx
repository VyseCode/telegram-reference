"use client";
import { useEffect, useRef, useState } from "react";
import type { Message, Poll } from "./types";
import { CheckIcon, DoubleCheckIcon, EyeIcon, ForwardIcon, PinIcon, ReplyIcon } from "./icons";

const REACTION_CHOICES = ["❤️", "👍", "🔥", "🎉", "👏", "😮"];

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
}
function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function PollBubble({ poll, onVote, onClosePoll, canClose }: {
  poll: Poll;
  onVote: (optionIds: string[]) => void;
  onClosePoll: () => void;
  canClose: boolean;
}) {
  const [picked, setPicked] = useState<string[]>(poll.myOptionIds);
  const voted = poll.myOptionIds.length > 0;
  const showResults = voted || poll.closed || poll.totalVoters > 0;
  const correctId = poll.correctOptionId;
  function toggle(id: string) {
    if (poll.closed) return;
    if (poll.multipleAnswers) {
      setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    } else {
      setPicked([id]);
      onVote([id]);
    }
  }
  return (
    <div className="w-72 max-w-full">
      <p className="mb-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent)]">
        <span aria-hidden>📊</span> {poll.isQuiz ? "Quiz" : "Poll"}
        {poll.multipleAnswers ? <span className="font-normal text-[var(--text-secondary)]">· multiple answers</span> : null}
      </p>
      <p className="mb-2 whitespace-pre-wrap break-words text-[15px] font-medium leading-snug">{poll.question}</p>
      <div className="flex flex-col gap-1.5">
        {poll.options.map((o) => {
          const mine = poll.myOptionIds.includes(o.id);
          const isCorrect = correctId !== null && o.id === correctId;
          const isWrongPick = mine && correctId !== null && o.id !== correctId;
          return (
            <button
              key={o.id}
              type="button"
              disabled={poll.closed}
              aria-pressed={picked.includes(o.id)}
              onClick={() => toggle(o.id)}
              className={`relative overflow-hidden rounded-[var(--radius-md)] px-2.5 py-1.5 text-left text-[14px] transition-colors ${poll.closed ? "cursor-default" : "hover:bg-black/25"} ${mine ? "ring-1 ring-[var(--accent)]" : ""}`}
            >
              {showResults ? (
                <span
                  className={`absolute inset-y-0 left-0 ${isCorrect ? "bg-[var(--success)]/35" : isWrongPick ? "bg-[var(--danger)]/35" : "bg-[var(--accent)]/30"}`}
                  style={{ width: `${o.percent}%` }}
                  aria-hidden
                />
              ) : null}
              <span className="relative flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">
                  {o.text}
                  {isCorrect ? <span className="ml-1.5 text-[12px] font-semibold text-[var(--success)]">✓ correct</span> : null}
                  {isWrongPick ? <span className="ml-1.5 text-[12px] font-semibold text-[var(--danger)]">✗ your answer</span> : null}
                </span>
                {showResults ? <span className="shrink-0 text-[12px] font-medium text-[var(--text-secondary)]">{o.percent}%</span> : mine ? <span className="shrink-0 text-[var(--accent)]" aria-label="Your vote">✓</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      {poll.multipleAnswers && !poll.closed ? (
        <button
          type="button"
          disabled={picked.length === 0}
          onClick={() => onVote(picked)}
          className="mt-2 w-full rounded-full bg-[var(--accent)] py-1.5 text-[13px] font-medium text-white disabled:opacity-40"
        >
          {voted ? "Update vote" : "Vote"}
        </button>
      ) : null}
      <div className="mt-1.5 flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
        <span>
          {poll.totalVoters} {poll.totalVoters === 1 ? "vote" : "votes"}
          {voted ? " · you voted" : ""}
        </span>
        <span>
          {poll.closed ? "Closed" : poll.closesAt ? `Closes ${new Date(poll.closesAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Open"}
        </span>
      </div>
      {poll.isQuiz && correctId !== null && poll.explanation ? (
        <p className="mt-1.5 rounded-[var(--radius-sm)] bg-black/20 px-2 py-1 text-[13px] text-[var(--text-secondary)]">{poll.explanation}</p>
      ) : null}
      {canClose && !poll.closed ? (
        <button type="button" onClick={onClosePoll} className="mt-1.5 text-[12px] font-medium text-[var(--accent)] hover:underline">
          Close poll
        </button>
      ) : null}
    </div>
  );
}

export function MessageList({
  messages, meId, chatType, myRole, onReact, onReply, onForward, onPin, onEdit, onDelete, onVote, onClosePoll, onLoadOlder, hasOlder, loadingOlder,
}: {
  messages: Message[]; meId: string; chatType: string; myRole?: string | null;
  onReact: (m: Message, emoji: string) => void;
  onReply: (m: Message) => void;
  onForward: (m: Message) => void;
  onPin: (m: Message) => void;
  onEdit: (m: Message) => void;
  onDelete: (m: Message) => void;
  onVote: (m: Message, optionIds: string[]) => void;
  onClosePoll: (m: Message) => void;
  onLoadOlder: () => void; hasOlder: boolean; loadingOlder: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLen = useRef(0);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  useEffect(() => {
    const el = scrollRef.current;
    if (el && messages.length !== prevLen.current) {
      el.scrollTop = el.scrollHeight;
      prevLen.current = messages.length;
    }
  }, [messages.length]);

  const byId = new Map(messages.map((m) => [m.id, m]));

  function grouped(i: number): boolean {
    const m = messages[i]; const p = messages[i - 1];
    if (!p) return false;
    if (p.authorId !== m.authorId) return false;
    if (new Date(m.createdAt).toDateString() !== new Date(p.createdAt).toDateString()) return false;
    return new Date(m.createdAt).getTime() - new Date(p.createdAt).getTime() < 5 * 60 * 1000;
  }

  return (
    <div ref={scrollRef} className="chat-bg min-h-0 flex-1 overflow-y-auto scroll-thin px-3 py-3 sm:px-6" aria-label="Messages">
      {hasOlder ? (
        <div className="mb-3 flex justify-center">
          <button onClick={onLoadOlder} disabled={loadingOlder} className="rounded-full bg-[var(--bg-panel)] px-4 py-1.5 text-[13px] text-[var(--accent)] hover:bg-[var(--bg-hover)] disabled:opacity-50">
            {loadingOlder ? "Loading…" : "Load older messages"}
          </button>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-3xl flex-col">
        {messages.map((m, i) => {
          const mine = m.authorId === meId;
          const isGroup = grouped(i);
          const showDay = i === 0 || dayLabel(m.createdAt) !== dayLabel(messages[i - 1].createdAt);
          const replyTarget = m.replyToId ? byId.get(m.replyToId) : undefined;
          const read = m.readBy.length > 0;
          const reactionGroups = new Map<string, { count: number; mine: boolean }>();
          for (const r of m.reactions) {
            const g = reactionGroups.get(r.emoji) ?? { count: 0, mine: false };
            g.count++; if (r.userId === meId) g.mine = true;
            reactionGroups.set(r.emoji, g);
          }
          return (
            <div key={m.id}>
              {showDay ? (
                <div className="my-3 flex justify-center">
                  <span className="rounded-full bg-black/35 px-3 py-1 text-[12px] font-medium text-white/85">{dayLabel(m.createdAt)}</span>
                </div>
              ) : null}
              <div className={`group relative flex ${mine ? "justify-end" : "justify-start"} ${isGroup ? "mt-0.5" : "mt-2.5"}`}>
                <div className="relative max-w-[78%] sm:max-w-[65%]">
                  {/* hover action bar */}
                  {!m.deleted ? (
                    <div className={`absolute -top-9 z-10 hidden items-center gap-0.5 rounded-full bg-[var(--bg-panel)] px-1.5 py-1 shadow-lg group-hover:flex ${mine ? "right-0" : "left-0"}`}>
                      {REACTION_CHOICES.slice(0, 4).map((e) => (
                        <button key={e} onClick={() => onReact(m, e)} aria-label={`React ${e}`} className="rounded-full px-1 text-[15px] leading-none hover:scale-125 transition-transform">{e}</button>
                      ))}
                      <button onClick={() => onReply(m)} aria-label="Reply" className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"><ReplyIcon size={15} /></button>
                      <button onClick={() => onForward(m)} aria-label="Forward" className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"><ForwardIcon size={15} /></button>
                      <button onClick={() => setMenuFor(menuFor === m.id ? null : m.id)} aria-label="More actions" className="rounded-full p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
                      </button>
                    </div>
                  ) : null}
                  {menuFor === m.id ? (
                    <div className={`absolute top-8 z-20 w-44 rounded-[var(--radius-md)] bg-[var(--bg-panel)] py-1.5 shadow-2xl ${mine ? "right-0" : "left-0"}`} role="menu">
                      <button className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-[var(--bg-hover)]" onClick={() => { onReply(m); setMenuFor(null); }}><ReplyIcon size={16} /> Reply</button>
                      <button className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-[var(--bg-hover)]" onClick={() => { onForward(m); setMenuFor(null); }}><ForwardIcon size={16} /> Forward</button>
                      <button className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-[var(--bg-hover)]" onClick={() => { onPin(m); setMenuFor(null); }}><PinIcon size={16} /> Pin</button>
                      {mine && m.kind !== "poll" ? (
                        <button className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-[var(--bg-hover)]" onClick={() => { setEditingId(m.id); setEditText(m.body); setMenuFor(null); }}><span aria-hidden>✎</span> Edit</button>
                      ) : null}
                      <button className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-[var(--danger)] hover:bg-[var(--bg-hover)]" onClick={() => { onDelete(m); setMenuFor(null); }}><span aria-hidden>🗑</span> Delete</button>
                    </div>
                  ) : null}

                  <div
                    className={`px-3 pb-1.5 pt-2 shadow-sm ${mine ? "bg-[var(--bg-bubble-own)]" : "bg-[var(--bg-bubble-other)]"} ${isGroup ? "rounded-[var(--radius-lg)]" : mine ? "rounded-[var(--radius-lg)] rounded-br-md" : "rounded-[var(--radius-lg)] rounded-bl-md"}`}
                  >
                    {!mine && !isGroup && chatType !== "dm" ? (
                      <p className="mb-0.5 text-[13px] font-semibold" style={{ color: `hsl(${[...m.authorName].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)} 70% 65%)` }}>{m.authorName}</p>
                    ) : null}
                    {m.forwardedFromName ? <p className="mb-0.5 text-[12px] italic text-[var(--text-secondary)]">Forwarded from {m.forwardedFromName}</p> : null}
                    {replyTarget ? (
                      <div className="mb-1.5 rounded-[var(--radius-sm)] border-l-[3px] border-[var(--accent)] bg-black/20 px-2 py-1">
                        <p className="text-[12px] font-medium text-[var(--accent)]">{replyTarget.authorName}</p>
                        <p className="truncate text-[13px] text-[var(--text-secondary)]">{replyTarget.deleted ? "Message deleted" : replyTarget.kind === "poll" && replyTarget.poll ? `📊 ${replyTarget.poll.question}` : replyTarget.body}</p>
                      </div>
                    ) : m.replyToId ? (
                      <div className="mb-1.5 rounded-[var(--radius-sm)] border-l-[3px] border-[var(--accent)] bg-black/20 px-2 py-1">
                        <p className="text-[13px] italic text-[var(--text-secondary)]">Original message unavailable</p>
                      </div>
                    ) : null}
                    {m.deleted ? (
                      <p className="text-[14px] italic text-[var(--text-muted)]">This message was deleted</p>
                    ) : m.kind === "poll" && m.poll ? (
                      <PollBubble
                        key={`${m.id}:${m.poll.myOptionIds.join(",")}:${m.poll.totalVoters}:${m.poll.closed}`}
                        poll={m.poll}
                        onVote={(optionIds) => onVote(m, optionIds)}
                        onClosePoll={() => onClosePoll(m)}
                        canClose={mine || myRole === "owner" || myRole === "admin"}
                      />
                    ) : editingId === m.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          autoFocus
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={2}
                          aria-label="Edit message"
                          className="w-64 rounded-[var(--radius-md)] bg-black/25 px-2.5 py-1.5 text-[14px] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onEdit({ ...m, body: editText }); setEditingId(null); } if (e.key === "Escape") setEditingId(null); }}
                        />
                        <div className="flex gap-2">
                          <button onClick={() => { onEdit({ ...m, body: editText }); setEditingId(null); }} className="rounded-full bg-[var(--accent)] px-3 py-1 text-[13px] font-medium text-white">Save</button>
                          <button onClick={() => setEditingId(null)} className="rounded-full px-3 py-1 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">{m.body}</p>
                    )}
                    <div className="mt-0.5 flex items-center justify-end gap-1.5 text-[11px] text-white/60">
                      {m.silent ? <span aria-label="Sent silently" title="Sent silently">🔕</span> : null}
                      {m.editedAt ? <span>edited</span> : null}
                      {chatType === "channel" ? (
                        <span className="inline-flex items-center gap-1"><EyeIcon size={13} /> {m.views}</span>
                      ) : mine && !m.deleted ? (
                        read ? <span className="text-[var(--accent)]" aria-label="Read"><DoubleCheckIcon size={15} /></span> : <span aria-label="Sent"><CheckIcon size={13} /></span>
                      ) : null}
                      <span>{timeLabel(m.createdAt)}</span>
                    </div>
                  </div>
                  {reactionGroups.size > 0 ? (
                    <div className={`mt-1 flex flex-wrap gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                      {[...reactionGroups.entries()].map(([emoji, g]) => (
                        <button
                          key={emoji}
                          onClick={() => onReact(m, emoji)}
                          aria-label={`React ${emoji}, ${g.count} reactions`}
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] shadow ${g.mine ? "bg-[var(--accent)] text-white" : "bg-[var(--bg-panel)] text-[var(--text-primary)]"}`}
                        >
                          <span>{emoji}</span><span className="text-[12px] font-medium">{g.count}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
