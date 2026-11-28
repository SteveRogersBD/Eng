import { query, type Sql } from "@/lib/db";
import type { Account, User, Role } from "@/lib/types";

const publicColumns = `id, email, name, role, active, created_at::text AS "createdAt"`;

export async function findAccount(
  email: string,
  sql?: Sql,
): Promise<Account | undefined> {
  return (
    await query<Account>(
      `SELECT ${publicColumns}, password_hash AS "passwordHash" FROM users WHERE email = $1`,
      [email],
      sql,
    )
  ).rows[0];
}

export async function createUser(
  email: string,
  name: string,
  hash: string,
  sql: Sql,
): Promise<User> {
  return (
    await query<User>(
      `INSERT INTO users (email, name, password_hash) VALUES ($1,$2,$3) RETURNING ${publicColumns}`,
      [email, name, hash],
      sql,
    )
  ).rows[0];
}

export async function redeemInvite(
  email: string,
  tokenHash: string,
  sql: Sql,
): Promise<boolean> {
  const result = await query(
    `UPDATE invitations SET used_at = now() WHERE email = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > now() RETURNING id`,
    [email, tokenHash],
    sql,
  );
  return result.rows.length === 1;
}

export async function createInvite(
  email: string,
  tokenHash: string,
  sql?: Sql,
) {
  await query(
    `INSERT INTO invitations (email,token_hash,expires_at) VALUES ($1,$2,now() + interval '7 days')`,
    [email, tokenHash],
    sql,
  );
}

export async function createSession(
  userId: string,
  tokenHash: string,
  expiresAt: Date,
) {
  await query(
    `INSERT INTO sessions (user_id,token_hash,expires_at) VALUES ($1,$2,$3)`,
    [userId, tokenHash, expiresAt],
  );
}

export async function sessionUser(
  tokenHash: string,
): Promise<User | undefined> {
  return (
    await query<User>(
      `SELECT u.id,u.email,u.name,u.role,u.active,u.created_at::text AS "createdAt" FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > now() AND u.active=true`,
      [tokenHash],
    )
  ).rows[0];
}

export async function deleteSession(tokenHash: string) {
  await query(`DELETE FROM sessions WHERE token_hash=$1`, [tokenHash]);
}

export async function throttle(
  keyHash: string,
  limit: number,
): Promise<boolean> {
  const result = await query<{ attempts: number }>(
    `INSERT INTO auth_attempts (key_hash,attempts,reset_at) VALUES ($1,1,now()+interval '15 minutes')
    ON CONFLICT (key_hash) DO UPDATE SET attempts = CASE WHEN auth_attempts.reset_at <= now() THEN 1 ELSE auth_attempts.attempts + 1 END,
    reset_at = CASE WHEN auth_attempts.reset_at <= now() THEN now()+interval '15 minutes' ELSE auth_attempts.reset_at END RETURNING attempts`,
    [keyHash],
  );
  return result.rows[0].attempts <= limit;
}

export async function listUsers(page: number) {
  const users = await query<User>(
    `SELECT ${publicColumns} FROM users ORDER BY created_at DESC,id LIMIT 20 OFFSET $1`,
    [(page - 1) * 20],
  );
  const total = await query<{ total: number }>(
    `SELECT count(*)::int AS total FROM users`,
  );
  return { users: users.rows, total: total.rows[0].total, page, pageSize: 20 };
}

export async function lockAdministrators(sql: Sql) {
  // All admin mutations share this transaction-scoped lock, including on multiple instances.
  await query(`SELECT pg_advisory_xact_lock(73104)`, [], sql);
}

export async function lockUser(
  id: string,
  sql: Sql,
): Promise<User | undefined> {
  return (
    await query<User>(
      `SELECT ${publicColumns} FROM users WHERE id=$1 FOR UPDATE`,
      [id],
      sql,
    )
  ).rows[0];
}

export async function activeAdminCount(sql: Sql): Promise<number> {
  return (
    await query<{ count: number }>(
      `SELECT count(*)::int AS count FROM users WHERE role='ADMIN' AND active=true`,
      [],
      sql,
    )
  ).rows[0].count;
}

export async function updateUser(
  id: string,
  role: Role,
  active: boolean,
  sql: Sql,
): Promise<User> {
  const result = await query<User>(
    `UPDATE users SET role=$2,active=$3 WHERE id=$1 RETURNING ${publicColumns}`,
    [id, role, active],
    sql,
  );
  await query(`DELETE FROM sessions WHERE user_id=$1`, [id], sql);
  return result.rows[0];
}
