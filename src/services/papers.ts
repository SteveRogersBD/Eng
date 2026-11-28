import { createHash, randomUUID } from "node:crypto";
import { transaction } from "@/lib/db";
import * as papers from "@/repositories/papers";
import * as users from "@/repositories/users";
import * as storage from "@/lib/storage";
import { requireOwner, requireUser } from "@/middleware/auth";
import { assert } from "@/utils/errors";
import { UPLOAD_SECONDS } from "@/config/server";
import type { Paper, PaperFile, PaperInput, Search, User } from "@/lib/types";

export function publicPaper(paper: PaperFile): Paper {
  const { fileKey: _key, fileSha256: _hash, ...metadata } = paper;
  void _key; void _hash;
  return metadata;
}

export async function library(actor: User, search: Search) {
  requireUser(actor);
  return papers.searchPapers(search, search.mine ? actor.id : undefined);
}

export async function paperDetails(actor: User, id: string): Promise<Paper> {
  requireUser(actor);
  const paper = await papers.findPaper(id);
  assert(paper, 404, "NOT_FOUND", "Paper not found.");
  return publicPaper(paper);
}

export async function beginUpload(actor: User, input: { size: number; sha256: string }) {
  requireUser(actor);
  const id = randomUUID();
  const upload = { id, ownerId: actor.id, stagingKey: `staging/${actor.id}/${id}.pdf`, finalKey: `papers/${actor.id}/${id}.pdf`, expectedSize: input.size, expectedSha256: input.sha256, expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000) };
  const url = await storage.signedUpload(upload.stagingKey, input.size);
  await transaction(async (sql) => {
    const owner = await users.lockUser(actor.id, sql);
    requireUser(owner);
    assert(await papers.pendingUploadCount(actor.id, sql) < 5, 429, "UPLOAD_LIMIT", "Finish an existing upload or try again in 10 minutes.");
    await papers.createUpload(upload, sql);
  });
  return { uploadId: id, url, expiresAt: upload.expiresAt.toISOString() };
}

