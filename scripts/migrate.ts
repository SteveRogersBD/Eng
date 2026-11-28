import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { getPool, closePool } from "../src/lib/db";

async function migrate() {
  const client = await getPool().connect();
  try {
    await client.query("SELECT pg_advisory_lock(73105)");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const directory = new URL("../db/migrations/", import.meta.url);
    for (const name of (await readdir(directory))
      .filter((file) => file.endsWith(".sql"))
      .sort()) {
      const sql = await readFile(new URL(name, directory), "utf8");
      const checksum = createHash("sha256").update(sql).digest("hex");
      const applied = await client.query<{ sha256: string }>(
        "SELECT sha256 FROM schema_migrations WHERE name=$1",
        [name],
      );
      if (applied.rows.length) {
        if (applied.rows[0].sha256 !== checksum)
          throw new Error(
            `Applied migration ${name} changed. Restore it and add a new migration.`,
          );
        continue;
      }
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations(name,sha256) VALUES($1,$2)",
          [name, checksum],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
      console.log(`Applied ${name}`);
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(73105)");
    client.release();
  }
}

migrate()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Migration failed.");
    process.exitCode = 1;
  })
  .finally(closePool);
