import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { requiredEnv } from "@/config/server";

const globalDb = globalThis as unknown as { repositoryPool?: Pool };
export type Sql = Pick<PoolClient, "query">;

export function getPool(): Pool {
  if (!globalDb.repositoryPool) {
    const connectionString = requiredEnv("DATABASE_URL");
    const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, "\n");
    const url = new URL(connectionString);
    // pg's connection-string SSL options override the supplied CA, so remove them when a CA is explicit.
    if (ca)
      for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
        url.searchParams.delete(key);
    globalDb.repositoryPool = new Pool({
      connectionString: url.toString(),
      ...(ca ? { ssl: { ca, rejectUnauthorized: true } } : {}),
      max: Math.max(
        1,
        Math.min(10, Number(process.env.DATABASE_POOL_SIZE) || 5),
      ),
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 20000,
      statement_timeout: 30000,
    });
    globalDb.repositoryPool.on("error", () =>
      console.error("An idle database connection failed."),
    );
  }
  return globalDb.repositoryPool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  values: unknown[] = [],
  sql?: Sql,
) {
  return (sql ?? getPool()).query<T>(text, values);
}

export async function transaction<T>(
  work: (sql: Sql) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const value = await work(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function closePool() {
  const pool = globalDb.repositoryPool;
  globalDb.repositoryPool = undefined;
  if (pool) await pool.end();
}
