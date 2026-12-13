"use client";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { PrimaryButton, TextField } from "./ui/primitives";
import { WaveLogo } from "./icons";
import type { PublicUser } from "./types";

export function AuthScreen({ onAuthed }: { onAuthed: (u: PublicUser) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const res = mode === "login"
      ? await api.post<PublicUser>("/api/auth/login", { email, password })
      : await api.post<PublicUser>("/api/auth/register", { email, password, name, username });
    setBusy(false);
    if (!res.ok) { setError(res.error.message); return; }
    onAuthed(res.data);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-4">
      <div className="anim-fade-in w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <WaveLogo size={64} />
          <h1 className="text-[26px] font-semibold">Telewave</h1>
          <p className="text-sm text-[var(--text-secondary)]">Fast, fictional messaging — inspired by Telegram Web.</p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-[var(--radius-lg)] bg-[var(--bg-panel)] p-6 shadow-xl">
          {mode === "register" ? (
            <>
              <TextField label="Full name" value={name} onChange={setName} placeholder="Ada Lovelace" />
              <TextField label="Username" value={username} onChange={setUsername} placeholder="ada_lovelace" hint="Letters, numbers and underscores." />
            </>
          ) : null}
          <TextField label="Email" type="email" value={email} onChange={setEmail} placeholder="you@example.test" />
          <TextField label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" />
          {error ? <p role="alert" className="rounded-[var(--radius-md)] bg-[var(--danger)]/15 px-3 py-2 text-[13px] text-[var(--danger)]">{error}</p> : null}
          <PrimaryButton type="submit" loading={busy}>{mode === "login" ? "Log in" : "Create account"}</PrimaryButton>
          <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }} className="text-sm text-[var(--accent)] hover:underline">
            {mode === "login" ? "No account yet? Sign up" : "Already have an account? Log in"}
          </button>
        </form>
        <div className="mt-4 rounded-[var(--radius-md)] bg-[var(--bg-panel)] p-4 text-[13px] text-[var(--text-secondary)]">
          <p className="mb-1 font-medium text-[var(--text-primary)]">Demo accounts (password: Demo1234!)</p>
          <p>ava_chen@telewave.example.test — try first: open Design Systems group</p>
          <p>ben_okafor@telewave.example.test — try first: check the Wave News channel</p>
          <p>cleo_martins@telewave.example.test — try first: react to a message</p>
        </div>
        <p className="mt-4 text-center text-[12px] text-[var(--text-muted)]">Independent reference clone. Not affiliated with Telegram.</p>
      </div>
    </div>
  );
}
