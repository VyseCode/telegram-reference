"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";

export function Avatar({ name, hue = 200, size = 48, online }: { name: string; hue?: number; size?: number; online?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="flex items-center justify-center rounded-full text-white font-medium select-none"
        style={{ width: size, height: size, background: `hsl(${hue} 55% 42%)`, fontSize: Math.max(12, size * 0.36) }}
        aria-hidden="true"
      >
        {initials}
      </span>
      {online ? <span className="absolute bottom-0 right-0 rounded-full border-2 border-[var(--bg-rail)] bg-[var(--success)]" style={{ width: size * 0.28, height: size * 0.28 }} /> : null}
    </span>
  );
}

export function IconButton({ label, onClick, children, active }: { label: string; onClick?: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 active:scale-[0.97] ${active ? "text-[var(--accent)] bg-[var(--bg-active)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"}`}
    >
      {children}
    </button>
  );
}

export function PrimaryButton({ children, onClick, disabled, loading, type = "button" }: { children: ReactNode; onClick?: () => void; disabled?: boolean; loading?: boolean; type?: "button" | "submit" }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 text-[15px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50 active:scale-[0.98]"
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : null}
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick, danger }: { children: ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors hover:bg-[var(--bg-hover)] active:scale-[0.98] ${danger ? "text-[var(--danger)]" : "text-[var(--text-primary)]"}`}
    >
      {children}
    </button>
  );
}

export function TextField({ label, value, onChange, placeholder, type = "text", error, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; error?: string; hint?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-[var(--text-secondary)]">{label}</label>
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
      />
      {error ? <p id={`${id}-err`} role="alert" className="text-[13px] text-[var(--danger)]">{error}</p> : hint ? <p id={`${id}-hint`} className="text-[12px] text-[var(--text-muted)]">{hint}</p> : null}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input,button")?.focus();
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div ref={ref} className="anim-pop w-full max-w-md rounded-[var(--radius-lg)] bg-[var(--bg-panel)] shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="px-5 pb-5">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <p className="text-[15px] font-medium text-[var(--text-primary)]">{title}</p>
      {hint ? <p className="max-w-xs text-[13px] text-[var(--text-muted)]">{hint}</p> : null}
      {action}
    </div>
  );
}

export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <div className="flex flex-col" aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-3 py-2.5">
          <div className="h-12 w-12 animate-pulse rounded-full bg-[var(--bg-hover)]" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-3.5 w-2/5 animate-pulse rounded bg-[var(--bg-hover)]" />
            <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--bg-hover)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[12px] font-semibold leading-none text-white">{children}</span>;
}

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 3200); return () => clearTimeout(t); }, [onDone]);
  return (
    <div role="status" aria-live="polite" className="anim-pop fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-black/85 px-5 py-2.5 text-sm text-white shadow-xl">
      {message}
    </div>
  );
}
