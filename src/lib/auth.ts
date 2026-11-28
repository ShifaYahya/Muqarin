import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { can, type Action, type Role } from "./perm";

export type Session = { uid: string; org: string; role: Role; name: string; email: string };
const COOKIE = "mq_session";
// AUTH_SECRET is preferred. Without it, derive a server-only key from DATABASE_URL (itself a secret),
// so a fresh deploy works with a single environment variable.
let cached: Uint8Array | null = null;
async function key() {
  if (cached) return cached;
  if (process.env.AUTH_SECRET) return (cached = new TextEncoder().encode(process.env.AUTH_SECRET));
  const seed = new TextEncoder().encode(`muqarin-session:${process.env.DATABASE_URL ?? "dev-only"}`);
  return (cached = new Uint8Array(await crypto.subtle.digest("SHA-256", seed)));
}

export async function createSession(s: Session) {
  const token = await new SignJWT(s).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("14d").sign(await key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
}
export async function destroySession() {
  (await cookies()).delete(COOKIE);
}
export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await key());
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}
/** Throws for server actions when the role lacks permission. */
export async function requirePermission(action: Action): Promise<Session> {
  const s = await requireSession();
  if (!can(s.role, action)) throw new Error("FORBIDDEN");
  return s;
}
