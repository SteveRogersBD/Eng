import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { hash, compare } from "bcryptjs";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import type { PaperInput, User } from "@/lib/types";

const state = vi.hoisted(() => ({
  db: undefined as unknown as {
    query: (
      text: string,
      values?: unknown[],
    ) => Promise<{ rows: Record<string, unknown>[] }>;
  },
  files: new Map<string, Buffer>(),
  failDelete: false,
  failPut: false,
}));
vi.mock("@/lib/db", () => ({
  query: (text: string, values: unknown[] = []) => state.db.query(text, values),
  transaction: async (work: (sql: unknown) => Promise<unknown>) => {
    await state.db.query("BEGIN");
    try {
      const result = await work(state.db);
      await state.db.query("COMMIT");
      return result;
    } catch (error) {
      await state.db.query("ROLLBACK");
      throw error;
    }
  },
}));
vi.mock("@/lib/storage", () => ({
  signedUpload: async (key: string) => `https://storage.example.test/${key}`,
  readUpload: async (key: string) => {
    const file = state.files.get(key);
    if (!file) throw new Error("Missing test upload");
    return file;
  },
  putVerified: async (key: string, bytes: Buffer) => {
    if (state.failPut) throw new Error("Storage unavailable");
    state.files.set(key, Buffer.from(bytes));
  },
  deleteFile: async (key: string) => {
    if (state.failDelete) throw new Error("Storage unavailable");
    state.files.delete(key);
  },
  signedDownload: async (key: string) =>
    `https://storage.example.test/${key}?signed=1`,
}));

import * as auth from "@/services/auth";
import * as admin from "@/services/admin";
import * as papers from "@/services/papers";
import * as userRepo from "@/repositories/users";
import * as paperRepo from "@/repositories/papers";
import { tokenHash } from "@/lib/auth";
import { demoPdf } from "@/utils/demo-pdf";

const owner: User = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "owner@example.org",
  name: "Demo Owner",
  role: "USER",
  active: true,
  createdAt: "2025-01-01",
};
const other: User = {
  ...owner,
  id: "22222222-2222-4222-8222-222222222222",
  email: "other@example.org",
  name: "Demo Reader",
};
const administrator: User = {
  ...owner,
  id: "33333333-3333-4333-8333-333333333333",
  email: "admin@example.org",
  role: "ADMIN",
};
const input: PaperInput = {
  title: "Memory and landscape in literature",
  abstract:
    "A synthetic study of landscape, memory, and narrative in literature for repository tests.",
  authors: ["Demo Author", "Demo Collaborator"],
  keywords: ["literature", "landscape"],
  publicationDate: "2025-04-15",
};
let closeDatabase: () => Promise<void>;
let passwordHash: string;

beforeAll(async () => {
  const migration = await readFile(
    new URL("../db/migrations/001_initial.sql", import.meta.url),
    "utf8",
  );
  if (process.env.DATABASE_TEST_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_TEST_URL });
    const client = await pool.connect();
    const schema = `repository_test_${randomUUID().replaceAll("-", "")}`;
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema},public`);
    await client.query(migration);
    state.db = { query: async (text, values) => client.query(text, values) };
    closeDatabase = async () => {
      await client.query(`DROP SCHEMA ${schema} CASCADE`);
      client.release();
      await pool.end();
    };
    console.log(
      "Integration backend: PostgreSQL via pg (isolated test schema).",
    );
  } else {
    const db = new PGlite();
    await db.exec(migration);
    state.db = { query: async (text, values) => db.query(text, values) };
    closeDatabase = () => db.close();
    console.log(
      "Integration backend: embedded PostgreSQL (PGlite). CI additionally uses PostgreSQL via pg.",
    );
  }
  passwordHash = await hash("test-password-123", 4);
});

beforeEach(async () => {
  await state.db.query(
    "TRUNCATE users,invitations,sessions,auth_attempts,papers,paper_authors,paper_keywords,keywords,uploads,file_cleanup RESTART IDENTITY CASCADE",
  );
  for (const user of [owner, other, administrator])
    await state.db.query(
      "INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5)",
      [user.id, user.email, user.name, passwordHash, user.role],
    );
  state.files.clear();
  state.failDelete = false;
  state.failPut = false;
});
afterAll(async () => {
  if (closeDatabase) await closeDatabase();
});

async function upload(actor: User = owner, paper: PaperInput = input) {
  const bytes = demoPdf(paper.title);
  const ticket = await papers.beginUpload(actor, {
    size: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
  const stagingKey = new URL(ticket.url).pathname.slice(1);
  state.files.set(stagingKey, bytes);
  return {
    ticket,
    bytes,
    stagingKey,
    result: await papers.publishPaper(actor, ticket.uploadId, paper),
  };
}

describe("invited password authentication and sessions", () => {
  it("redeems an invite once, hashes the password, and defaults to USER", async () => {
    const invite = await auth.inviteUser(administrator, "invitee@example.org");
    const data = {
      email: invite.email,
      name: "Demo Invitee",
      invitation: invite.token,
      password: "a-unique-long-password",
    };
    const user = await auth.register(data, "test-address");
    expect(user.role).toBe("USER");
    expect(user).not.toHaveProperty("passwordHash");
    const account = await userRepo.findAccount(data.email);
    expect(account?.passwordHash).not.toBe(data.password);
    expect(await compare(data.password, account!.passwordHash)).toBe(true);
    await expect(
      auth.register({ ...data, email: "wrong@example.org" }, "test-address"),
    ).rejects.toMatchObject({ code: "INVALID_INVITATION" });
    await expect(auth.register(data, "test-address")).rejects.toMatchObject({
      code: "INVALID_INVITATION",
    });
  });
  it("rejects expired and email-mismatched invitations", async () => {
    const invite = await auth.inviteUser(administrator, "invitee@example.org");
    await state.db.query(
      "UPDATE invitations SET expires_at=now()-interval '1 day'",
    );
    await expect(
      auth.register(
        {
          email: invite.email,
          name: "Demo",
          invitation: invite.token,
          password: "a-unique-long-password",
        },
        "test-address",
      ),
    ).rejects.toMatchObject({ code: "INVALID_INVITATION" });
  });
  it("does not consume an invitation when user creation rolls back", async () => {
    const invite = await auth.inviteUser(administrator, owner.email);
    await expect(
      auth.register(
        {
          email: owner.email,
          name: owner.name,
          invitation: invite.token,
          password: "a-unique-long-password",
        },
        "test-address",
      ),
    ).rejects.toMatchObject({ code: "ACCOUNT_EXISTS" });
    expect(
      (await state.db.query("SELECT used_at FROM invitations")).rows[0].used_at,
    ).toBeNull();
  });
  it("rejects incorrect credentials and limits repeated login attempts", async () => {
    await expect(
      auth.login({ email: owner.email, password: "wrong" }, "one-address"),
    ).rejects.toMatchObject({ status: 401 });
    const user = await auth.login(
      { email: owner.email, password: "test-password-123" },
      "one-address",
    );
    expect(user.id).toBe(owner.id);
    expect(user).not.toHaveProperty("passwordHash");
    for (let index = 0; index < 8; index++)
      await expect(
        auth.login({ email: owner.email, password: "wrong" }, "one-address"),
      ).rejects.toMatchObject({ status: 401 });
    await expect(
      auth.login(
        { email: owner.email, password: "test-password-123" },
        "another-address",
      ),
    ).rejects.toMatchObject({ status: 429 });
  });
  it("expires rate-limit windows and sessions", async () => {
    for (let count = 0; count < 10; count++)
      expect(await userRepo.throttle("key", 10)).toBe(true);
    expect(await userRepo.throttle("key", 10)).toBe(false);
    await state.db.query(
      "UPDATE auth_attempts SET reset_at=now()-interval '1 minute'",
    );
    expect(await userRepo.throttle("key", 10)).toBe(true);
    await userRepo.createSession(
      owner.id,
      tokenHash("opaque-token"),
      new Date(Date.now() + 60000),
    );
    expect((await userRepo.sessionUser(tokenHash("opaque-token")))?.id).toBe(
      owner.id,
    );
    await state.db.query(
      "UPDATE sessions SET expires_at=now()-interval '1 second'",
    );
    expect(
      await userRepo.sessionUser(tokenHash("opaque-token")),
    ).toBeUndefined();
  });
  it("reads fresh roles, hides inactive accounts, and revokes sessions", async () => {
    await userRepo.createSession(
      owner.id,
      tokenHash("opaque-token"),
      new Date(Date.now() + 60000),
    );
    await admin.updateUser(administrator, owner.id, {
      role: "ADMIN",
      active: true,
    });
    expect(
      await userRepo.sessionUser(tokenHash("opaque-token")),
    ).toBeUndefined();
    await userRepo.createSession(
      owner.id,
      tokenHash("new-token"),
      new Date(Date.now() + 60000),
    );
    expect((await userRepo.sessionUser(tokenHash("new-token")))?.role).toBe(
      "ADMIN",
    );
    await state.db.query("UPDATE users SET active=false WHERE id=$1", [
      owner.id,
    ]);
    expect(await userRepo.sessionUser(tokenHash("new-token"))).toBeUndefined();
  });
});

describe("verified paper lifecycle and search", () => {
  it("publishes normalized metadata and freezes verified PDF bytes", async () => {
    const { result, ticket, stagingKey, bytes } = await upload();
    const paper = await papers.paperDetails(other, result.id);
    expect(paper.authors).toEqual(input.authors);
    expect(paper.keywords).toEqual(["landscape", "literature"]);
    expect(paper).not.toHaveProperty("fileKey");
    expect(paper).not.toHaveProperty("fileSha256");
    state.files.set(stagingKey, Buffer.from("a rewritten staging object"));
    const record = await paperRepo.findPaper(result.id);
    expect(state.files.get(record!.fileKey)).toEqual(bytes);
    expect(await papers.publishPaper(owner, ticket.uploadId, input)).toEqual(
      result,
    );
    const access = await papers.paperAccess(other, result.id, false);
    expect(access.url).toContain("signed=1");
    expect(access.expiresIn).toBe(120);
  });
  it("searches title, author, abstract, and keywords with bound SQL", async () => {
    await upload();
    const search = { page: 1, sort: "newest" as const, mine: false };
    for (const q of ["memory", '"Demo Collaborator"', "narrative", "landscape"])
      expect((await papers.library(other, { ...search, q })).total).toBe(1);
    expect(
      (await papers.library(other, { ...search, q: "'; DROP TABLE papers;--" }))
        .total,
    ).toBe(0);
    expect(
      (await papers.library(other, { ...search, q: "", mine: true })).total,
    ).toBe(0);
    expect(
      (await papers.library(owner, { ...search, q: "", mine: true })).total,
    ).toBe(1);
  });
  it("paginates results with stable sorting", async () => {
    for (let index = 0; index < 14; index++)
      await upload(owner, {
        ...input,
        title: `Research paper ${String(index).padStart(2, "0")}`,
      });
    const first = await papers.library(other, {
      q: "",
      page: 1,
      sort: "title",
      mine: false,
    });
    const second = await papers.library(other, {
      q: "",
      page: 2,
      sort: "title",
      mine: false,
    });
    expect(first.total).toBe(14);
    expect(first.papers).toHaveLength(12);
    expect(second.papers).toHaveLength(2);
    expect(first.papers[0].title).toBe("Research paper 00");
    expect(
      new Set([...first.papers, ...second.papers].map((paper) => paper.id))
        .size,
    ).toBe(14);
  });
  it("enforces ownership for edits and deletion; allows administrators", async () => {
    const { result } = await upload();
    await expect(
      papers.editPaper(other, result.id, input),
    ).rejects.toMatchObject({ status: 403 });
    await expect(papers.removePaper(other, result.id)).rejects.toMatchObject({
      status: 403,
    });
    await papers.editPaper(owner, result.id, {
      ...input,
      title: "An updated title",
      authors: ["New Demo Author"],
      keywords: ["rhetoric"],
    });
    const changed = await papers.paperDetails(other, result.id);
    expect(changed.title).toBe("An updated title");
    expect(changed.authors).toEqual(["New Demo Author"]);
    expect(changed.keywords).toEqual(["rhetoric"]);
    await papers.removePaper(administrator, result.id);
    await expect(papers.paperDetails(owner, result.id)).rejects.toMatchObject({
      status: 404,
    });
  });
  it("prevents users from finalizing another user's upload", async () => {
    const bytes = demoPdf("Test");
    const ticket = await papers.beginUpload(owner, {
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    await expect(
      papers.publishPaper(other, ticket.uploadId, input),
    ).rejects.toMatchObject({ status: 403 });
    expect(
      (await state.db.query("SELECT count(*)::int AS count FROM papers"))
        .rows[0].count,
    ).toBe(0);
  });
  it("does not publish corrupt, altered, or expired uploads", async () => {
    const bytes = demoPdf("Test");
    const ticket = await papers.beginUpload(owner, {
      size: bytes.length,
      sha256: "0".repeat(64),
    });
    const key = new URL(ticket.url).pathname.slice(1);
    state.files.set(key, Buffer.from("not a PDF"));
    await expect(
      papers.publishPaper(owner, ticket.uploadId, input),
    ).rejects.toMatchObject({ code: "INVALID_PDF" });
    state.files.set(key, bytes);
    await expect(
      papers.publishPaper(owner, ticket.uploadId, input),
    ).rejects.toMatchObject({ code: "CHECKSUM_MISMATCH" });
    await state.db.query(
      "UPDATE uploads SET expires_at=now()-interval '1 second'",
    );
    await expect(
      papers.publishPaper(owner, ticket.uploadId, input),
    ).rejects.toMatchObject({ status: 410 });
    expect(
      (await state.db.query("SELECT count(*)::int AS count FROM papers"))
        .rows[0].count,
    ).toBe(0);
  });
  it("bounds pending uploads and isolates disabled users", async () => {
    for (let index = 0; index < 5; index++)
      await papers.beginUpload(owner, { size: 100, sha256: "0".repeat(64) });
    await expect(
      papers.beginUpload(owner, { size: 100, sha256: "0".repeat(64) }),
    ).rejects.toMatchObject({ status: 429 });
    await state.db.query("UPDATE users SET active=false WHERE id=$1", [
      owner.id,
    ]);
    await expect(
      papers.beginUpload(owner, { size: 100, sha256: "0".repeat(64) }),
    ).rejects.toMatchObject({ status: 401 });
  });
});

describe("cross-provider cleanup consistency", () => {
  it("queues deletions transactionally and retries failed file removal", async () => {
    const { result } = await upload();
    const record = await paperRepo.findPaper(result.id);
    await papers.removePaper(owner, result.id);
    state.failDelete = true;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await papers.cleanupFiles()).deferred).toBe(1);
    expect(state.files.has(record!.fileKey)).toBe(true);
    state.failDelete = false;
    await state.db.query(
      "UPDATE file_cleanup SET available_at=now()-interval '1 second'",
    );
    expect((await papers.cleanupFiles()).removed).toBe(1);
    expect(state.files.has(record!.fileKey)).toBe(false);
    log.mockRestore();
  });
  it("cleans orphan files after a failed metadata transaction", async () => {
    const bytes = demoPdf("Test");
    const ticket = await papers.beginUpload(owner, {
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    state.files.set(new URL(ticket.url).pathname.slice(1), bytes);
    await expect(
      papers.publishPaper(owner, ticket.uploadId, { ...input, title: "x" }),
    ).rejects.toBeDefined();
    expect(state.files.size).toBe(2);
    await state.db.query(
      "UPDATE uploads SET expires_at=now()-interval '2 hours'",
    );
    expect((await papers.cleanupFiles()).removed).toBe(2);
    expect(state.files.size).toBe(0);
  });
  it("removes expired staging files while keeping published PDFs", async () => {
    const { result } = await upload();
    await state.db.query(
      "UPDATE uploads SET expires_at=now()-interval '2 hours'",
    );
    expect((await papers.cleanupFiles()).removed).toBe(1);
    expect(state.files.size).toBe(1);
    expect((await papers.paperDetails(other, result.id)).title).toBe(
      input.title,
    );
  });
});

describe("administrator invariants", () => {
  it("protects the last active administrator", async () => {
    await expect(
      admin.updateUser(administrator, administrator.id, {
        role: "USER",
        active: true,
      }),
    ).rejects.toMatchObject({ code: "LAST_ADMIN" });
    await expect(
      admin.updateUser(administrator, administrator.id, {
        role: "ADMIN",
        active: false,
      }),
    ).rejects.toMatchObject({ code: "LAST_ADMIN" });
    await admin.updateUser(administrator, owner.id, {
      role: "ADMIN",
      active: true,
    });
    await admin.updateUser(administrator, administrator.id, {
      role: "USER",
      active: true,
    });
    expect((await userRepo.findAccount(administrator.email))?.role).toBe(
      "USER",
    );
  });
  it("revalidates the administrator's current role during mutations", async () => {
    await state.db.query("UPDATE users SET role='USER' WHERE id=$1", [
      administrator.id,
    ]);
    await expect(
      admin.updateUser(administrator, owner.id, {
        role: "ADMIN",
        active: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
});
