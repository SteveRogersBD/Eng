import { query, type Sql } from "@/lib/db";
import type { Account, User, Role } from "@/lib/types";

const publicColumns = `id, email, name, role, active, created_at::text AS "createdAt"`;

export async function findAccount(email: string, sql?: Sql): Promise<Account | undefined> {
  return (await query<Account>(`SELECT ${publicColumns}, password_hash AS "passwordHash" FROM users WHERE email = $1`, [email], sql)).rows[0];
}

