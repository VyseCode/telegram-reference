export type ApiResult<T> = { ok: true; data: T; meta?: Record<string, unknown> } | { ok: false; error: { code: string; message: string; details?: unknown } };

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const body = (await res.json().catch(() => ({ error: { code: "bad_response", message: "Bad response" } }))) as ApiResult<T> & { error?: { code: string; message: string } };
  if (!res.ok || body.ok === false) {
    const err = (body as { error?: { code: string; message: string; details?: unknown } }).error;
    return { ok: false, error: err ?? { code: "error", message: `Request failed (${res.status})` } };
  }
  return body as ApiResult<T>;
}

export const api = {
  get: <T>(p: string) => apiFetch<T>(p),
  post: <T>(p: string, data?: unknown) => apiFetch<T>(p, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  patch: <T>(p: string, data: unknown) => apiFetch<T>(p, { method: "PATCH", body: JSON.stringify(data) }),
};
