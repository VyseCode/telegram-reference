/**
 * Pure scheduling helpers (no DB imports) so unit tests can exercise the
 * bounds and lazy-promotion math without a Mongo connection.
 */

export const MAX_SCHEDULE_AHEAD_MS = 365 * 24 * 3600 * 1000; // 1 year
export const MIN_SCHEDULE_AHEAD_MS = 5 * 1000; // must be at least ~5s out

export type ScheduleValidation =
  | { ok: true; at: Date }
  | { ok: false; message: string };

/** Validate a requested scheduledFor instant against now-relative bounds. */
export function validateScheduledFor(iso: string, now: Date = new Date()): ScheduleValidation {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return { ok: false, message: "scheduledFor must be a valid datetime" };
  const diff = at.getTime() - now.getTime();
  if (diff < MIN_SCHEDULE_AHEAD_MS) return { ok: false, message: "scheduledFor must be in the future" };
  if (diff > MAX_SCHEDULE_AHEAD_MS) return { ok: false, message: "scheduledFor must be within one year" };
  return { ok: true, at };
}

export type SchedulableMessage = {
  _id: unknown;
  chatId: unknown;
  authorId: unknown;
  status?: string | null;
  scheduledFor?: Date | string | null;
  seq?: number;
};

/**
 * Decide which scheduled messages are due for promotion at `now`.
 * A message is due when it is still marked scheduled and its time has come.
 * Promotion itself (status flip + seq assignment) happens in the service.
 */
export function dueScheduled<T extends SchedulableMessage>(messages: T[], now: Date = new Date()): T[] {
  return messages.filter((m) => {
    if (m.status !== "scheduled" || !m.scheduledFor) return false;
    return new Date(m.scheduledFor).getTime() <= now.getTime();
  });
}

/** Stable promotion order: by scheduled time, then id. */
export function compareScheduled(a: SchedulableMessage, b: SchedulableMessage): number {
  const ta = a.scheduledFor ? new Date(a.scheduledFor).getTime() : 0;
  const tb = b.scheduledFor ? new Date(b.scheduledFor).getTime() : 0;
  if (ta !== tb) return ta - tb;
  return String(a._id).localeCompare(String(b._id));
}
