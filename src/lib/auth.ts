import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "./db";
import { User } from "./models";
import { jwtSecret } from "./env";
import { unauthorized } from "./errors";

export const COOKIE = "tw_session";

export async function hashPassword(pw: string) { return bcrypt.hash(pw, 12); }
export async function verifyPassword(pw: string, hash: string) { return bcrypt.compare(pw, hash); }

export async function signToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(new TextEncoder().encode(jwtSecret()));
}

export async function setSessionCookie(userId: string) {
  const token = await signToken(userId);
  const c = await cookies();
  c.set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE === "1" });
  return token;
}

export async function clearSessionCookie() {
  const c = await cookies();
  c.delete(COOKIE);
}

export type SessionUser = { id: string; email: string; name: string; username: string };

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const c = await cookies();
    const token = c.get(COOKIE)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, new TextEncoder().encode(jwtSecret()));
    const sub = typeof payload.sub === "string" ? payload.sub : null;
    if (!sub) return null;
    await connectDB();
    const u = await User.findById(sub).select("email name username").lean();
    if (!u) return null;
    return { id: String(u._id), email: u.email, name: u.name, username: u.username };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getSessionUser();
  if (!u) throw unauthorized();
  return u;
}
