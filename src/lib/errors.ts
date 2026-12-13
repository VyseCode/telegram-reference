import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
export const badRequest = (m = "Bad request", d?: unknown) => new ApiError(400, "bad_request", m, d);
export const unauthorized = (m = "Unauthorized") => new ApiError(401, "unauthorized", m);
export const forbidden = (m = "Forbidden") => new ApiError(403, "forbidden", m);
export const notFound = (m = "Not found") => new ApiError(404, "not_found", m);
export const conflict = (m = "Conflict") => new ApiError(409, "conflict", m);

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "validation", message: "Validation failed", details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } },
      { status: 400 }
    );
  }
  const e = err as { code?: number; name?: string; message?: string };
  if (e?.code === 11000) return NextResponse.json({ error: { code: "conflict", message: "Already exists" } }, { status: 409 });
  if (e?.name === "CastError") return NextResponse.json({ error: { code: "bad_request", message: "Invalid id" } }, { status: 400 });
  console.error("[api]", err);
  return NextResponse.json({ error: { code: "internal", message: "Internal server error" } }, { status: 500 });
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json(meta ? { ok: true, data, meta } : { ok: true, data }, { status });
}
