import { query, type Sql } from "@/lib/db";
import type { Account, User, Role } from "@/lib/types";

const publicColumns = `id, email, name, role, active, created_at::text AS "createdAt"`;

export async function findAccount(email: string, sql?: Sql): Promise<Account | undefined> {
  return (await query<Account>(`SELECT ${publicColumns}, password_hash AS "passwordHash" FROM users WHERE email = $1`, [email], sql)).rows[0];
}

export async function createUser(email: string, name: string, hash: string, sql: Sql): Promise<User> {
  return (await query<User>(`INSERT INTO users (email, name, password_hash) VALUES ($1,$2,$3) RETURNING ${publicColumns}`, [email, name, hash], sql)).rows[0];
}

export async function redeemInvite(email: string, tokenHash: string, sql: Sql): Promise<boolean> {
  const result = await query(`UPDATE invitations SET used_at = now() WHERE email = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > now() RETURNING id`, [email, tokenHash], sql);
  return result.rows.length === 1;
}

export async function createInvite(email: string, tokenHash: string, sql?: Sql) {
  await query(`INSERT INTO invitations (email,token_hash,expires_at) VALUES ($1,$2,now() + interval '7 days')`, [email, tokenHash], sql);
}

export async function createSession(userId: string, tokenHash: string, expiresAt: Date) {
  await query(`INSERT INTO sessions (user_id,token_hash,expires_at) VALUES ($1,$2,$3)`, [userId, tokenHash, expiresAt]);
}

export async function sessionUser(tokenHash: string): Promise<User | undefined> {
  return (await query<User>(`SELECT u.id,u.email,u.name,u.role,u.active,u.created_at::text AS "createdAt" FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at > now() AND u.active=true`, [tokenHash])).rows[0];
}

export async function deleteSession(tokenHash: string) {
  await query(`DELETE FROM sessions WHERE token_hash=$1`, [tokenHash]);
}

