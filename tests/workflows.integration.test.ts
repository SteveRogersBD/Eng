import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { hash, compare } from "bcryptjs";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import type { PaperInput, User } from "@/lib/types";

const state = vi.hoisted(() => ({
  db: undefined as unknown as { query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }> },
  files: new Map<string, Buffer>(), failDelete: false, failPut: false,
}));
vi.mock("@/lib/db", () => ({
  query: (text: string, values: unknown[] = []) => state.db.query(text, values),
  transaction: async (work: (sql: unknown) => Promise<unknown>) => {
    await state.db.query("BEGIN");
    try { const result = await work(state.db); await state.db.query("COMMIT"); return result; }
    catch (error) { await state.db.query("ROLLBACK"); throw error; }
  },
}));
vi.mock("@/lib/storage", () => ({
  signedUpload: async (key: string) => `https://storage.example.test/${key}`,
  readUpload: async (key: string) => { const file = state.files.get(key); if (!file) throw new Error("Missing test upload"); return file; },
  putVerified: async (key: string, bytes: Buffer) => { if (state.failPut) throw new Error("Storage unavailable"); state.files.set(key, Buffer.from(bytes)); },
  deleteFile: async (key: string) => { if (state.failDelete) throw new Error("Storage unavailable"); state.files.delete(key); },
  signedDownload: async (key: string) => `https://storage.example.test/${key}?signed=1`,
}));

import * as auth from "@/services/auth";
import * as admin from "@/services/admin";
import * as papers from "@/services/papers";
import * as userRepo from "@/repositories/users";
import * as paperRepo from "@/repositories/papers";
import { tokenHash } from "@/lib/auth";
import { demoPdf } from "@/utils/demo-pdf";

const owner: User = { id: "11111111-1111-4111-8111-111111111111", email: "owner@example.org", name: "Demo Owner", role: "USER", active: true, createdAt: "2025-01-01" };
const other: User = { ...owner, id: "22222222-2222-4222-8222-222222222222", email: "other@example.org", name: "Demo Reader" };
const administrator: User = { ...owner, id: "33333333-3333-4333-8333-333333333333", email: "admin@example.org", role: "ADMIN" };
const input: PaperInput = { title: "Memory and landscape in literature", abstract: "A synthetic study of landscape, memory, and narrative in literature for repository tests.", authors: ["Demo Author", "Demo Collaborator"], keywords: ["literature", "landscape"], publicationDate: "2025-04-15" };
let closeDatabase: () => Promise<void>;
let passwordHash: string;

beforeAll(async () => {
  const migration = await readFile(new URL("../db/migrations/001_initial.sql", import.meta.url), "utf8");
  if (process.env.DATABASE_TEST_URL) {
    const pool = new Pool({ connectionString: process.env.DATABASE_TEST_URL });
    const client = await pool.connect();
    const schema = `repository_test_${randomUUID().replaceAll("-", "")}`;
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema},public`);
    await client.query(migration);
    state.db = { query: async (text, values) => client.query(text, values) };
    closeDatabase = async () => { await client.query(`DROP SCHEMA ${schema} CASCADE`); client.release(); await pool.end(); };
    console.log("Integration backend: PostgreSQL via pg (isolated test schema).");
  } else {
    const db = new PGlite();
    await db.exec(migration);
    state.db = { query: async (text, values) => db.query(text, values) };
    closeDatabase = () => db.close();
    console.log("Integration backend: embedded PostgreSQL (PGlite). CI additionally uses PostgreSQL via pg.");
  }
  passwordHash = await hash("test-password-123", 4);
});

beforeEach(async () => {
  await state.db.query("TRUNCATE users,invitations,sessions,auth_attempts,papers,paper_authors,paper_keywords,keywords,uploads,file_cleanup RESTART IDENTITY CASCADE");
  for (const user of [owner, other, administrator]) await state.db.query("INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5)", [user.id,user.email,user.name,passwordHash,user.role]);
  state.files.clear(); state.failDelete = false; state.failPut = false;
});
afterAll(async () => { if (closeDatabase) await closeDatabase(); });

