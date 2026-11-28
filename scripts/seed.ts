import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { closePool } from "../src/lib/db";
import { findAccount } from "../src/repositories/users";
import { beginUpload, publishPaper } from "../src/services/papers";
import { paperSchema, email } from "../src/validators";
import { demoPdf } from "../src/utils/demo-pdf";

async function main() {
  if (process.env.SEED_DEMO !== "true")
    throw new Error(
      "Set SEED_DEMO=true to explicitly seed synthetic demo material.",
    );
  const address = email.parse(process.env.SEED_OWNER_EMAIL);
  const owner = await findAccount(address);
  if (!owner?.active)
    throw new Error(
      "SEED_OWNER_EMAIL must identify an existing active account.",
    );
  const papers = z
    .array(paperSchema)
    .parse(
      JSON.parse(
        await readFile(new URL("../db/seed.json", import.meta.url), "utf8"),
      ),
    );
  for (const paper of papers) {
    const bytes = demoPdf(paper.title);
    const ticket = await beginUpload(owner, {
      size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    const upload = await fetch(ticket.url, {
      method: "PUT",
      body: new Uint8Array(bytes),
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(bytes.length),
      },
    });
    if (!upload.ok)
      throw new Error(
        "Demo PDF upload failed. Check private bucket configuration.",
      );
    await publishPaper(owner, ticket.uploadId, paper);
    console.log(`Seeded: ${paper.title}`);
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Seeding failed.");
    process.exitCode = 1;
  })
  .finally(closePool);
