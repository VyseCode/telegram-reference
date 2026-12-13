export function clampLimit(raw: string | null | undefined, def = 30, max = 100): number {
  const n = raw ? parseInt(raw, 10) : NaN;
  if (Number.isNaN(n)) return def;
  return Math.min(Math.max(n, 1), max);
}

export function encodeCursor(createdAt: Date | string, id: string): string {
  const t = createdAt instanceof Date ? createdAt.toISOString() : String(createdAt);
  return Buffer.from(JSON.stringify({ c: t, i: id }), "utf8").toString("base64url");
}

export function decodeCursor(raw: string | null | undefined): { createdAt: Date; id: string } | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { c?: string; i?: string };
    if (!obj.c || !obj.i || !/^[a-f\d]{24}$/i.test(obj.i)) return null;
    const d = new Date(obj.c);
    if (Number.isNaN(d.getTime())) return null;
    return { createdAt: d, id: obj.i };
  } catch {
    return null;
  }
}
