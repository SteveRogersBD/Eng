import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { requiredEnv } from "@/config/server";

const globalDb = globalThis as unknown as { repositoryPool?: Pool };
export type Sql = Pick<PoolClient, "query">;

