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
  void _key;
  void _hash;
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

export async function beginUpload(
  actor: User,
  input: { size: number; sha256: string },
) {
  requireUser(actor);
  const id = randomUUID();
  const upload = {
    id,
    ownerId: actor.id,
    stagingKey: `staging/${actor.id}/${id}.pdf`,
    finalKey: `papers/${actor.id}/${id}.pdf`,
    expectedSize: input.size,
    expectedSha256: input.sha256,
    expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000),
  };
  const url = await storage.signedUpload(upload.stagingKey, input.size);
  await transaction(async (sql) => {
    const owner = await users.lockUser(actor.id, sql);
    requireUser(owner);
    assert(
      (await papers.pendingUploadCount(actor.id, sql)) < 5,
      429,
      "UPLOAD_LIMIT",
      "Finish an existing upload or try again in 10 minutes.",
    );
    await papers.createUpload(upload, sql);
  });
  return { uploadId: id, url, expiresAt: upload.expiresAt.toISOString() };
}

export function validatePdf(bytes: Buffer, expectedHash: string) {
  assert(
    /^%PDF-(1\.[0-7]|2\.0)/.test(bytes.subarray(0, 8).toString("ascii")) &&
      bytes.subarray(-1024).toString("ascii").includes("%%EOF"),
    400,
    "INVALID_PDF",
    "The file does not have a valid PDF signature and ending.",
  );
  assert(
    createHash("sha256").update(bytes).digest("hex") === expectedHash,
    400,
    "CHECKSUM_MISMATCH",
    "The file changed during upload. Select the PDF and try again.",
  );
}

export async function publishPaper(
  actor: User,
  uploadId: string,
  input: PaperInput,
) {
  requireUser(actor);
  return transaction(async (sql) => {
    const owner = await users.lockUser(actor.id, sql);
    requireUser(owner);
    const upload = await papers.lockUpload(uploadId, sql);
    assert(upload, 404, "NOT_FOUND", "Upload not found.");
    assert(
      upload.ownerId === actor.id,
      403,
      "FORBIDDEN",
      "This upload belongs to another user.",
    );
    if (upload.completed) {
      assert(
        upload.paperId,
        409,
        "PAPER_DELETED",
        "This uploaded paper has already been deleted.",
      );
      return { id: upload.paperId };
    }
    assert(
      upload.expiresAt.getTime() > Date.now(),
      410,
      "UPLOAD_EXPIRED",
      "The upload expired. Select the PDF and try again.",
    );
    const bytes = await storage.readUpload(
      upload.stagingKey,
      upload.expectedSize,
    );
    validatePdf(bytes, upload.expectedSha256);
    // Publish an independently written snapshot; a reused staging URL cannot alter the final PDF.
    await storage.putVerified(upload.finalKey, bytes);
    const id = await papers.createPaper(input, upload, sql);
    await papers.completeUpload(upload.id, id, sql);
    return { id };
  });
}

export async function editPaper(actor: User, id: string, input: PaperInput) {
  requireUser(actor);
  return transaction(async (sql) => {
    const currentActor = await users.lockUser(actor.id, sql);
    requireUser(currentActor);
    const paper = await papers.lockPaper(id, sql);
    assert(paper, 404, "NOT_FOUND", "Paper not found.");
    requireOwner(currentActor, paper.ownerId);
    await papers.updatePaper(id, input, sql);
    return publicPaper((await papers.findPaper(id, sql))!);
  });
}

export async function removePaper(actor: User, id: string) {
  requireUser(actor);
  await transaction(async (sql) => {
    const currentActor = await users.lockUser(actor.id, sql);
    requireUser(currentActor);
    const paper = await papers.lockPaper(id, sql);
    assert(paper, 404, "NOT_FOUND", "Paper not found.");
    requireOwner(currentActor, paper.ownerId);
    await papers.queueCleanup(paper.fileKey, sql);
    await papers.deletePaper(id, sql);
  });
}

export async function paperAccess(actor: User, id: string, download: boolean) {
  requireUser(actor);
  const paper = await papers.findPaper(id);
  assert(paper, 404, "NOT_FOUND", "Paper not found.");
  return {
    url: await storage.signedDownload(paper.fileKey, id, download),
    expiresIn: 120,
  };
}

export async function cleanupFiles() {
  await transaction(papers.cleanupExpiredUploads);
  return transaction(async (sql) => {
    const files = await papers.claimCleanup(sql);
    let removed = 0;
    for (const { fileKey } of files) {
      let success = false;
      try {
        await storage.deleteFile(fileKey);
        success = true;
        removed++;
      } catch {
        console.error("File cleanup deferred; retry is queued.");
      }
      await papers.finishCleanup(fileKey, success, sql);
    }
    return { removed, deferred: files.length - removed };
  });
}
