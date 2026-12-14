"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api-client";
import type { Chat, Message, PublicUser, Story } from "./types";
import { AuthScreen } from "./AuthScreen";
import { ChatList } from "./ChatList";
import { MessageList } from "./MessageList";
import { InfoPanel } from "./InfoPanel";
import { ForwardModal, NewChatModal, PollComposerModal, SettingsModal, StoryViewer, type PollDraft } from "./Modals";
import { SearchOverlay } from "./SearchOverlay";
import { Avatar, IconButton, Modal, PrimaryButton, Toast } from "./ui/primitives";
import { BackIcon, BookmarkIcon, CloseIcon, LogoutIcon, MegaphoneIcon, MoreIcon, PhoneIcon, PinIcon, SearchIcon, SendIcon, SettingsIcon, SmileIcon, UsersIcon, WaveLogo } from "./icons";

const REACTIONS = ["❤️", "👍", "🔥", "🎉", "👏", "😮", "😂", "🙏"];

export function TelewaveApp() {
  const [me, setMe] = useState<PublicUser | null>(null);
  const [booted, setBooted] = useState(false);
  const [chats, setChats] = useState<Chat[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [selected, setSelected] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [forwardFor, setForwardFor] = useState<Message | null>(null);
  const [storyFor, setStoryFor] = useState<Story | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showPoll, setShowPoll] = useState(false);
  const [pollBusy, setPollBusy] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState<Chat | null>(null);
  const [mobileChat, setMobileChat] = useState(false);
  const pollRef = useRef<number | null>(null);
  const selectedIdRef = useRef<string | null>(null);

  const notify = useCallback((m: string) => setToast(m), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await api.get<{ user: PublicUser | null }>("/api/auth/me");
      if (!cancelled && res.ok) setMe(res.data.user);
      if (!cancelled) setBooted(true);
    })();
    return () => { cancelled = true; };
  }, []);

  const loadChats = useCallback(async () => {
    const res = await api.get<Chat[]>("/api/chats");
    if (res.ok) {
      setChats(res.data);
      setSelected((prev) => {
        if (!prev) return prev;
        const fresh = res.data.find((c) => c.id === prev.id);
        return fresh ?? prev;
      });
    }
    setChatsLoading(false);
  }, []);

  const loadStories = useCallback(async () => {
    const res = await api.get<Story[]>("/api/stories");
    if (res.ok) setStories(res.data);
  }, []);

  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    const t = setTimeout(() => { if (!cancelled) { void loadChats(); void loadStories(); } }, 0);
    return () => { cancelled = true; clearTimeout(t); };
  }, [me, loadChats, loadStories]);

  const loadMessages = useCallback(async (chatId: string) => {
    const res = await api.get<Message[]>(`/api/chats/${chatId}/messages?limit=40`);
    if (res.ok) {
      setMessages(res.data);
      setNextCursor((res.meta?.nextCursor as string | null) ?? null);
    }
  }, []);

  // polling: refresh chats + open conversation every 8s (realtime seam)
  useEffect(() => {
    if (!me) return;
    pollRef.current = window.setInterval(() => {
      void loadChats();
      const id = selectedIdRef.current;
      if (id) void loadMessages(id);
    }, 8000);
    return () => { if (pollRef.current) window.clearInterval(pollRef.current); };
  }, [me, loadChats, loadMessages]);

  useEffect(() => { selectedIdRef.current = selected?.id ?? null; }, [selected]);

  async function openChat(chat: Chat) {
    setSelected(chat);
    setMobileChat(true);
    setReplyTo(null);
    setDraft("");
    await loadMessages(chat.id);
    await api.post(`/api/chats/${chat.id}/read`);
    void loadChats();
  }

  async function loadOlder() {
    if (!selected || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    const res = await api.get<Message[]>(`/api/chats/${selected.id}/messages?limit=40&cursor=${encodeURIComponent(nextCursor)}`);
    setLoadingOlder(false);
    if (res.ok) {
      setMessages((prev) => [...res.data, ...prev]);
      setNextCursor((res.meta?.nextCursor as string | null) ?? null);
    }
  }

  async function send() {
    const body = draft.trim();
    if (!body || !selected) return;
    const res = await api.post<Message>(`/api/chats/${selected.id}/messages`, {
      body,
      ...(replyTo ? { replyToId: replyTo.id } : {}),
      clientMutationId: `cm-${Date.now()}`,
    });
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => [...prev, res.data]);
    setDraft("");
    setReplyTo(null);
    void loadChats();
  }

  async function handleCreatePoll(draft: PollDraft) {
    if (!selected) return;
    setPollBusy(true);
    const options = draft.options.map((text, i) => ({ id: `opt_${i + 1}`, text }));
    const res = await api.post<Message>(`/api/chats/${selected.id}/messages`, {
      kind: "poll",
      poll: {
        question: draft.question,
        options,
        multipleAnswers: draft.isQuiz ? false : draft.multipleAnswers,
        isQuiz: draft.isQuiz,
        ...(draft.isQuiz ? { correctOptionId: options[draft.correctIndex]?.id } : {}),
        ...(draft.isQuiz && draft.explanation ? { explanation: draft.explanation } : {}),
        ...(draft.closesAtLocal ? { closesAt: new Date(draft.closesAtLocal).toISOString() } : {}),
      },
      ...(replyTo ? { replyToId: replyTo.id } : {}),
      clientMutationId: `cm-${Date.now()}`,
    });
    setPollBusy(false);
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => [...prev, res.data]);
    setReplyTo(null);
    setShowPoll(false);
    notify("Poll created");
    void loadChats();
  }

  async function handleVote(m: Message, optionIds: string[]) {
    const res = await api.post<Message>(`/api/messages/${m.id}/vote`, { optionIds });
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => prev.map((x) => (x.id === m.id ? res.data : x)));
  }

  async function handleClosePoll(m: Message) {
    const res = await api.post<Message>(`/api/messages/${m.id}/poll/close`);
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => prev.map((x) => (x.id === m.id ? res.data : x)));
    notify("Poll closed");
  }

  async function handleReact(m: Message, emoji: string) {
    const res = await api.post<Message>(`/api/messages/${m.id}/react`, { emoji });
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => prev.map((x) => (x.id === m.id ? res.data : x)));
  }

  async function handleEdit(m: Message) {
    const res = await api.patch<Message>(`/api/messages/${m.id}/edit`, { body: m.body });
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => prev.map((x) => (x.id === m.id ? res.data : x)));
    notify("Message edited");
  }

  async function handleDelete(m: Message) {
    const res = await api.post(`/api/messages/${m.id}/delete`);
    if (!res.ok) { notify(res.error.message); return; }
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, deleted: true, body: "" } : x)));
    notify("Message deleted");
  }

  async function handlePin(m: Message) {
    if (!selected) return;
    const res = await api.post<Chat>(`/api/chats/${selected.id}/pin`, { messageId: m.id });
    if (!res.ok) { notify(res.error.message); return; }
    setSelected(res.data);
    setChats((prev) => prev.map((c) => (c.id === res.data.id ? { ...c, pinnedMessageId: res.data.pinnedMessageId } : c)));
    notify("Message pinned");
  }

  async function handleForward(to: Chat) {
    if (!forwardFor) return;
    const res = await api.post<Message>(`/api/messages/${forwardFor.id}/forward`, { toChatId: to.id });
    setForwardFor(null);
    if (!res.ok) { notify(res.error.message); return; }
    notify(`Forwarded to ${to.title}`);
    void loadChats();
  }

  async function handleLeave(chat: Chat) {
    const res = await api.post(`/api/chats/${chat.id}/leave`);
    if (!res.ok) { notify(res.error.message); return; }
    notify("You left the chat");
    setConfirmLeave(null);
    if (selected?.id === chat.id) { setSelected(null); setMessages([]); setMobileChat(false); }
    void loadChats();
  }

  async function handleJoin(chat: Chat) {
    const res = await api.post<Chat>(`/api/chats/${chat.id}/members`, { join: true });
    if (!res.ok) { notify(res.error.message); return; }
    notify(`Subscribed to ${chat.title}`);
    setSelected(res.data);
    void loadChats();
  }

  async function handleAddMembers(chat: Chat, ids: string[]) {
    const res = await api.post<Chat>(`/api/chats/${chat.id}/members`, { userIds: ids });
    if (!res.ok) { notify(res.error.message); return; }
    setSelected(res.data);
    void loadChats();
  }

  async function handleRemoveMember(chat: Chat, userId: string) {
    const res = await apiFetchDelete(chat.id, userId);
    if (!res.ok) { notify(res.error.message); return; }
    notify("Member removed");
    const fresh = await api.get<Chat>(`/api/chats/${chat.id}`);
    if (fresh.ok) setSelected(fresh.data);
    void loadChats();
  }

  async function apiFetchDelete(chatId: string, userId: string) {
    const res = await fetch(`/api/chats/${chatId}/members`, { method: "DELETE", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
    const body = await res.json().catch(() => ({ error: { code: "error", message: "Request failed" } }));
    return res.ok ? { ok: true as const, data: body.data } : { ok: false as const, error: body.error ?? { code: "error", message: "Request failed" } };
  }

  async function handleSetRole(chat: Chat, userId: string, role: "admin" | "member") {
    const res = await api.patch<Chat>(`/api/chats/${chat.id}/members`, { userId, role });
    if (!res.ok) { notify(res.error.message); return; }
    setSelected(res.data);
    notify(role === "admin" ? "Promoted to admin" : "Demoted to member");
    void loadChats();
  }

  async function handleEditChat(chat: Chat, patch: { title?: string; description?: string }) {
    const res = await api.patch<Chat>(`/api/chats/${chat.id}`, patch);
    if (!res.ok) { notify(res.error.message); return; }
    setSelected(res.data);
    notify("Chat updated");
    void loadChats();
  }

  async function openDmWith(userId: string) {
    const res = await api.post<Chat>("/api/chats", { type: "dm", userId });
    if (!res.ok) { notify(res.error.message); return; }
    setShowSearch(false);
    setStoryFor(null);
    await loadChats();
    await openChat(res.data);
  }

  async function logout() {
    await api.post("/api/auth/logout");
    setMe(null);
    setSelected(null);
    setMessages([]);
    setChats([]);
  }

  if (!booted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)]">
        <div className="flex flex-col items-center gap-3">
          <WaveLogo size={56} />
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--accent)]" aria-label="Loading" />
        </div>
      </div>
    );
  }

  if (!me) return <AuthScreen onAuthed={setMe} />;

  const isSaved = selected?.type === "dm" && selected.members.length === 1;
  const canPost = selected ? (selected.type === "channel" ? selected.myRole === "owner" || selected.myRole === "admin" : true) : false;
  const subtitle = !selected ? "" : selected.type === "channel" ? `${selected.memberCount} subscribers` : selected.type === "group" ? `${selected.memberCount} members` : isSaved ? "Saved Messages" : selected.otherUser ? "online" : "";

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Left rail */}
      <div className={`w-full shrink-0 border-r border-[var(--border-subtle)] sm:w-[340px] ${mobileChat ? "hidden sm:block" : "block"}`}>
        <ChatList
          chats={chats}
          stories={stories}
          loading={chatsLoading}
          selectedId={selected?.id ?? null}
          meId={me.id}
          onSelect={openChat}
          onNewChat={() => setShowNew(true)}
          onOpenMenu={() => setShowMenu(true)}
          onStoryClick={setStoryFor}
          onSearchFocus={() => setShowSearch(true)}
        />
      </div>

      {/* Center */}
      <main className={`min-w-0 flex-1 flex-col ${mobileChat ? "flex" : "hidden sm:flex"}`} aria-label="Conversation">
        {selected ? (
          <>
            <header className="flex h-14 shrink-0 items-center gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 sm:px-3">
              <span className="sm:hidden"><IconButton label="Back to chats" onClick={() => setMobileChat(false)}><BackIcon /></IconButton></span>
              <button onClick={() => setShowInfo((v) => !v)} className="flex min-w-0 flex-1 items-center gap-3 rounded-[var(--radius-md)] px-1 py-1 text-left hover:bg-[var(--bg-hover)]" aria-label="Open chat info">
                {isSaved ? (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white"><BookmarkIcon size={20} /></span>
                ) : (
                  <Avatar name={selected.title} hue={selected.otherUser?.avatarHue ?? 200} size={40} />
                )}
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[16px] font-semibold leading-tight">{selected.title}</span>
                    {selected.type === "channel" ? <MegaphoneIcon size={15} className="shrink-0 text-[var(--text-muted)]" /> : selected.type === "group" ? <UsersIcon size={15} className="shrink-0 text-[var(--text-muted)]" /> : null}
                  </span>
                  <span className="block truncate text-[13px] text-[var(--text-muted)]">{subtitle}</span>
                </span>
              </button>
              <IconButton label="Search in conversation" onClick={() => setShowSearch(true)}><SearchIcon /></IconButton>
              <IconButton label="Voice call (simulated)" onClick={() => notify("Voice calls are simulated in this demo — no audio is transmitted")}><PhoneIcon /></IconButton>
              <IconButton label="Chat actions" onClick={() => setShowInfo((v) => !v)} active={showInfo}><MoreIcon /></IconButton>
            </header>

            {selected.pinnedMessage ? (
              <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-1.5">
                <PinIcon size={15} className="shrink-0 text-[var(--accent)]" />
                <button className="min-w-0 flex-1 truncate text-left text-[13px]" onClick={() => notify("Pinned message shown above")}>
                  <span className="font-medium text-[var(--accent)]">Pinned message</span>
                  <span className="text-[var(--text-secondary)]"> — {(selected.pinnedMessage.kind === "poll" && selected.pinnedMessage.poll ? `📊 ${selected.pinnedMessage.poll.question}` : selected.pinnedMessage.body).slice(0, 80)}</span>
                </button>
                <button aria-label="Unpin message" onClick={async () => { const res = await api.post<Chat>(`/api/chats/${selected.id}/pin`, { messageId: null }); if (res.ok) { setSelected(res.data); notify("Unpinned"); } else notify(res.error.message); }} className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"><CloseIcon size={15} /></button>
              </div>
            ) : null}

            <MessageList
              messages={messages}
              meId={me.id}
              chatType={selected.type}
              myRole={selected.myRole}
              onReact={handleReact}
              onReply={setReplyTo}
              onForward={setForwardFor}
              onPin={handlePin}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onVote={handleVote}
              onClosePoll={handleClosePoll}
              onLoadOlder={loadOlder}
              hasOlder={!!nextCursor}
              loadingOlder={loadingOlder}
            />

            {replyTo ? (
              <div className="flex shrink-0 items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2">
                <span className="h-8 w-0.5 rounded bg-[var(--accent)]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[var(--accent)]">Reply to {replyTo.authorName}</p>
                  <p className="truncate text-[13px] text-[var(--text-secondary)]">{replyTo.body}</p>
                </div>
                <IconButton label="Cancel reply" onClick={() => setReplyTo(null)}><CloseIcon size={16} /></IconButton>
              </div>
            ) : null}

            {canPost ? (
              <div className="relative shrink-0 bg-[var(--bg-panel)] px-2 pb-2 pt-1.5 sm:px-3">
                {showEmoji ? (
                  <div className="anim-pop absolute bottom-16 left-3 z-20 flex gap-1 rounded-full bg-[var(--bg-input)] px-2 py-1.5 shadow-xl" role="group" aria-label="Emoji picker">
                    {REACTIONS.map((e) => (
                      <button key={e} onClick={() => { setDraft((d) => d + e); setShowEmoji(false); }} className="rounded-full px-1.5 text-lg leading-none hover:scale-125 transition-transform" aria-label={`Insert ${e}`}>{e}</button>
                    ))}
                  </div>
                ) : null}
                <div className="flex items-end gap-1">
                  <IconButton label="Emoji" onClick={() => setShowEmoji((v) => !v)} active={showEmoji}><SmileIcon /></IconButton>
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                    placeholder={selected.type === "channel" ? "Post to channel…" : "Message"}
                    aria-label="Message text"
                    rows={1}
                    className="max-h-32 min-h-11 flex-1 resize-none rounded-full bg-[var(--bg-input)] px-4 py-2.5 text-[15px] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                  <IconButton label="Create poll" onClick={() => setShowPoll(true)}><span aria-hidden className="text-lg leading-none">📊</span></IconButton>
                  <IconButton label="Attach (simulated)" onClick={() => notify("Attachments are simulated in this demo")}><span aria-hidden className="text-lg leading-none">📎</span></IconButton>
                  <button type="button" onClick={() => void send()} disabled={!draft.trim()} aria-label="Send message" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white transition-all hover:bg-[var(--accent-hover)] disabled:opacity-40 active:scale-[0.96]">
                    <SendIcon size={19} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="shrink-0 bg-[var(--bg-panel)] px-4 py-3 text-center text-[13px] text-[var(--text-muted)]">
                Only channel admins can post here.{" "}
                <button className="text-[var(--accent)] hover:underline" onClick={() => void handleJoin(selected)}>Subscribe to follow posts</button>
              </div>
            )}
          </>
        ) : (
          <div className="chat-bg flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-center">
              <WaveLogo size={72} />
              <p className="text-[15px] text-[var(--text-secondary)]">Select a chat to start messaging</p>
              <p className="max-w-xs text-[13px] text-[var(--text-muted)]">Telewave is a fictional reference clone. Pick a conversation on the left, or create a new group or channel.</p>
              <PrimaryButton onClick={() => setShowNew(true)}>New chat</PrimaryButton>
            </div>
          </div>
        )}
      </main>

      {/* Right info panel */}
      {selected && showInfo ? (
        <div className="hidden lg:block">
          <InfoPanel
            chat={selected}
            meId={me.id}
            onClose={() => setShowInfo(false)}
            onLeave={(c) => setConfirmLeave(c)}
            onAddMembers={handleAddMembers}
            onRemoveMember={handleRemoveMember}
            onSetRole={handleSetRole}
            onEditChat={handleEditChat}
            onToggleMute={() => notify("Notifications muted for this chat (simulated)")}
            onJoin={handleJoin}
            notify={notify}
          />
        </div>
      ) : null}
      {selected && showInfo ? (
        <div className="fixed inset-y-0 right-0 z-40 lg:hidden">
          <InfoPanel
            chat={selected}
            meId={me.id}
            onClose={() => setShowInfo(false)}
            onLeave={(c) => setConfirmLeave(c)}
            onAddMembers={handleAddMembers}
            onRemoveMember={handleRemoveMember}
            onSetRole={handleSetRole}
            onEditChat={handleEditChat}
            onToggleMute={() => notify("Notifications muted for this chat (simulated)")}
            onJoin={handleJoin}
            notify={notify}
          />
        </div>
      ) : null}

      {/* Left drawer menu */}
      {showMenu ? (
        <div className="fixed inset-0 z-40 bg-black/50" onClick={() => setShowMenu(false)}>
          <div className="anim-fade-in h-full w-72 bg-[var(--bg-panel)] shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Menu">
            <div className="flex items-center gap-3 bg-[var(--accent)] px-4 py-5 text-white">
              <Avatar name={me.name} hue={me.avatarHue} size={52} />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold">{me.name}</p>
                <p className="truncate text-[13px] text-white/80">@{me.username}</p>
              </div>
            </div>
            <nav className="flex flex-col gap-1 p-2">
              <button onClick={() => { setShowMenu(false); setShowSettings(true); }} className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[15px] hover:bg-[var(--bg-hover)]"><SettingsIcon size={20} className="text-[var(--text-secondary)]" /> Settings</button>
              <button onClick={() => { setShowMenu(false); setShowNew(true); }} className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[15px] hover:bg-[var(--bg-hover)]"><UsersIcon size={20} className="text-[var(--text-secondary)]" /> New group / channel</button>
              <button onClick={() => { setShowMenu(false); setShowSearch(true); }} className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[15px] hover:bg-[var(--bg-hover)]"><SearchIcon size={20} className="text-[var(--text-secondary)]" /> Search</button>
              <button onClick={() => { setShowMenu(false); void logout(); }} className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[15px] text-[var(--danger)] hover:bg-[var(--bg-hover)]"><LogoutIcon size={20} /> Log out</button>
            </nav>
            <p className="px-4 pt-2 text-[12px] text-[var(--text-muted)]">Telewave demo · fictional data only</p>
          </div>
        </div>
      ) : null}

      {showNew ? <NewChatModal onClose={() => setShowNew(false)} notify={notify} onCreated={async (c) => { await loadChats(); await openChat(c); }} /> : null}
      {showSettings ? <SettingsModal me={me} onClose={() => setShowSettings(false)} onSaved={setMe} notify={notify} /> : null}
      {showSearch ? (
        <SearchOverlay
          onClose={() => setShowSearch(false)}
          chats={chats}
          onOpenChat={(c) => { setShowSearch(false); void openChat(c); }}
          onOpenUser={(u) => { void openDmWith(u.id); }}
        />
      ) : null}
      {showPoll && selected ? <PollComposerModal onClose={() => setShowPoll(false)} onCreate={handleCreatePoll} busy={pollBusy} /> : null}
      {forwardFor ? <ForwardModal chats={chats} onClose={() => setForwardFor(null)} onPick={handleForward} /> : null}
      {storyFor ? <StoryViewer story={storyFor} onClose={() => setStoryFor(null)} onOpenChat={(uid) => void openDmWith(uid)} /> : null}
      {confirmLeave ? (
        <Modal title={confirmLeave.type === "channel" ? "Unsubscribe?" : "Leave chat?"} onClose={() => setConfirmLeave(null)}>
          <p className="mb-4 text-sm text-[var(--text-secondary)]">You will leave “{confirmLeave.title}”. You can rejoin later if it is public.</p>
          <div className="flex justify-end gap-2">
            <button onClick={() => setConfirmLeave(null)} className="rounded-full px-4 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Cancel</button>
            <button onClick={() => void handleLeave(confirmLeave)} className="rounded-full bg-[var(--danger)] px-4 py-2 text-sm font-medium text-white">Leave</button>
          </div>
        </Modal>
      ) : null}
      {toast ? <Toast message={toast} onDone={() => setToast(null)} /> : null}
    </div>
  );
}
