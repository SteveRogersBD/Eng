import { beforeEach, describe, expect, it, vi } from "vitest";

const context = vi.hoisted(() => ({
  user: null as unknown,
  start: vi.fn(),
  end: vi.fn(),
}));
vi.mock("@/lib/auth", async (original) => ({
  ...(await original<typeof import("@/lib/auth")>()),
  currentUser: async () => context.user,
  startSession: context.start,
  endSession: context.end,
}));
vi.mock("@/services/papers", () => ({
  library: vi.fn(),
  editPaper: vi.fn(),
  removePaper: vi.fn(),
  paperDetails: vi.fn(),
  paperAccess: vi.fn(),
  beginUpload: vi.fn(),
  publishPaper: vi.fn(),
}));
vi.mock("@/services/admin", () => ({
  listUsers: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock("@/services/auth", () => ({
  inviteUser: vi.fn(),
  register: vi.fn(),
  login: vi.fn(),
}));

import { GET as library } from "@/app/api/papers/route";
import {
  GET as details,
  PATCH as edit,
  DELETE as remove,
} from "@/app/api/papers/[id]/route";
import { GET as file } from "@/app/api/papers/[id]/file/route";
import { POST as upload } from "@/app/api/uploads/route";
import { POST as publish } from "@/app/api/uploads/complete/route";
import { GET as users } from "@/app/api/admin/users/route";
import { PATCH as updateUser } from "@/app/api/admin/users/[id]/route";
import { POST as invitation } from "@/app/api/admin/invitations/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { GET as me } from "@/app/api/auth/me/route";
import * as papers from "@/services/papers";
import * as auth from "@/services/auth";

const params = {
  params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }),
};

function req(
  method = "GET",
  payload?: unknown,
  origin = "http://localhost:3000",
) {
  return new Request("http://localhost:3000/api/test", {
    method,
    headers: { Origin: origin, "Content-Type": "application/json" },
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
}

beforeEach(() => {
  context.user = null;
  vi.clearAllMocks();
});

describe("protected HTTP endpoints", () => {
  it("returns 401 for every protected operation without a session", async () => {
    const responses = await Promise.all([
      library(req()),
      details(req(), params),
      edit(req("PATCH"), params),
      remove(req("DELETE"), params),
      file(req(), params),
      upload(req("POST")),
      publish(req("POST")),
      users(req()),
      updateUser(req("PATCH"), params),
      invitation(req("POST")),
      logout(req("POST")),
      me(req()),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(12).fill(401));
    expect(papers.library).not.toHaveBeenCalled();
    expect(papers.removePaper).not.toHaveBeenCalled();
  });
  it("rejects all admin endpoints for ordinary users", async () => {
    context.user = { id: "user", role: "USER", active: true };
    expect((await users(req())).status).toBe(403);
    expect((await invitation(req("POST"))).status).toBe(403);
    expect((await updateUser(req("PATCH"), params)).status).toBe(403);
  });
  it("rejects cross-origin login and registration before invoking services", async () => {
    expect((await login(req("POST", {}, "https://evil.example"))).status).toBe(
      403,
    );
    expect(
      (await register(req("POST", {}, "https://evil.example"))).status,
    ).toBe(403);
    expect(auth.login).not.toHaveBeenCalled();
    expect(auth.register).not.toHaveBeenCalled();
  });
  it("validates identifiers and search pagination", async () => {
    context.user = { id: "user", role: "USER", active: true };
    expect(
      (
        await details(req(), {
          params: Promise.resolve({ id: "'; DROP TABLE users;--" }),
        })
      ).status,
    ).toBe(400);
    expect(
      (await library(new Request("http://localhost:3000/api/papers?page=-1")))
        .status,
    ).toBe(400);
  });
  it("returns authenticated data with private no-store headers", async () => {
    context.user = { id: "user", role: "USER", active: true };
    vi.mocked(papers.library).mockResolvedValue({
      papers: [],
      total: 0,
      page: 1,
      pageSize: 12,
    });
    const response = await library(req());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ data: { total: 0 } });
  });
});
