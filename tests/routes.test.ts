import { beforeEach, describe, expect, it, vi } from "vitest";

const context = vi.hoisted(() => ({ user: null as unknown, start: vi.fn(), end: vi.fn() }));
vi.mock("@/lib/auth", async (original) => ({ ...await original<typeof import("@/lib/auth")>(), currentUser: async () => context.user, startSession: context.start, endSession: context.end }));
vi.mock("@/services/papers", () => ({ library: vi.fn(), editPaper: vi.fn(), removePaper: vi.fn(), paperDetails: vi.fn(), paperAccess: vi.fn(), beginUpload: vi.fn(), publishPaper: vi.fn() }));
vi.mock("@/services/admin", () => ({ listUsers: vi.fn(), updateUser: vi.fn() }));
vi.mock("@/services/auth", () => ({ inviteUser: vi.fn(), register: vi.fn(), login: vi.fn() }));

import { GET as library } from "@/app/api/papers/route";
import { GET as details, PATCH as edit, DELETE as remove } from "@/app/api/papers/[id]/route";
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

const params = { params: Promise.resolve({ id: "11111111-1111-4111-8111-111111111111" }) };

