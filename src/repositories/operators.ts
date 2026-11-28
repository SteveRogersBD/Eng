import { query, type Sql } from "@/lib/db";

export async function bootstrapAdmin(
  email: string,
  name: string,
  passwordHash: string,
  sql: Sql,
) {
  const count = await query<{ count: number }>(
    `SELECT count(*)::int AS count FROM users WHERE role='ADMIN' AND active=true`,
    [],
    sql,
  );
  if (count.rows[0].count !== 0)
    throw new Error(
      "An active administrator already exists. Manage roles through Administration.",
    );
  await query(
    `INSERT INTO users(email,name,password_hash,role) VALUES($1,$2,$3,'ADMIN')`,
    [email, name, passwordHash],
    sql,
  );
}
