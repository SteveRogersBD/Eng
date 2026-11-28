import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  writes: [] as {
    name: string;
    value: string;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: string;
    maxAge?: number;
  }[],
  create: vi.fn(),
  remove: vi.fn(),
  find: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      state.cookies.has(name)
        ? { name, value: state.cookies.get(name) }
        : undefined,
    has: (name: string) => state.cookies.has(name),
    set: (name: string, value: string, options: object) => {
      state.cookies.set(name, value);
      state.writes.push({ name, value, ...options });
    },
  }),
}));
vi.mock("@/repositories/users", () => ({
  createSession: state.create,
  deleteSession: state.remove,
  sessionUser: state.find,
}));

import {
  currentUser,
  startSession,
  endSession,
  tokenHash,
  SESSION_COOKIE,
} from "@/lib/auth";

beforeEach(() => {
  state.cookies.clear();
  state.writes.length = 0;
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe("iron-session cookies and database revocation", () => {
  it("seals the random token and uses secure production cookie attributes", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await startSession("test-user");
    const [, hash, expiry] = state.create.mock.calls[0];
    const cookie = state.writes[0];
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(expiry.getTime()).toBeGreaterThan(Date.now());
    expect(cookie).toMatchObject({
      name: SESSION_COOKIE,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 604800,
    });
    expect(cookie.value).not.toContain("test-user");
    expect(cookie.value).not.toContain(hash);
    state.find.mockResolvedValue({ id: "test-user", role: "USER" });
    expect(await currentUser()).toEqual({ id: "test-user", role: "USER" });
    expect(state.find).toHaveBeenCalledWith(hash);
  });
  it("revokes the previous token when signing in again and on logout", async () => {
    await startSession("one");
    const firstHash = state.create.mock.calls[0][1];
    await startSession("two");
    expect(state.remove).toHaveBeenCalledWith(firstHash);
    const secondHash = state.create.mock.calls[1][1];
    await endSession();
    expect(state.remove).toHaveBeenCalledWith(secondHash);
    expect(state.writes.at(-1)?.maxAge).toBe(0);
  });
  it("rejects tampered cookies and sessions absent from the database", async () => {
    state.cookies.set(SESSION_COOKIE, "tampered");
    expect(await currentUser()).toBeNull();
    expect(state.find).not.toHaveBeenCalled();
    state.cookies.clear();
    await startSession("one");
    state.find.mockResolvedValue(undefined);
    expect(await currentUser()).toBeNull();
    expect(tokenHash("token")).not.toBe("token");
  });
});
