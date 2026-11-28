import { createHash, randomBytes, createHmac } from "node:crypto";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { requiredEnv, SESSION_SECONDS } from "@/config/server";
import * as users from "@/repositories/users";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "truman_repository";

export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function randomToken(): string {
  return randomBytes(32).toString("hex");
}

export function privateKey(value: string): string {
  return createHmac("sha256", requiredEnv("SESSION_SECRET"))
    .update(value)
    .digest("hex");
}

export async function cookieSession() {
  return getIronSession<{ token?: string }>(await cookies(), {
    cookieName: SESSION_COOKIE,
    password: requiredEnv("SESSION_SECRET"),
    ttl: SESSION_SECONDS,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_SECONDS,
    },
  });
}

export async function currentUser(): Promise<User | null> {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  const session = await cookieSession();
  if (!session.token) return null;
  return (await users.sessionUser(tokenHash(session.token))) ?? null;
}

export async function startSession(userId: string) {
  const session = await cookieSession();
  if (session.token) await users.deleteSession(tokenHash(session.token));
  const token = randomToken();
  await users.createSession(
    userId,
    tokenHash(token),
    new Date(Date.now() + SESSION_SECONDS * 1000),
  );
  session.token = token;
  await session.save();
}

export async function endSession() {
  const session = await cookieSession();
  if (session.token) await users.deleteSession(tokenHash(session.token));
  session.destroy();
}
