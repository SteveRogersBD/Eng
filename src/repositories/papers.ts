import { query, type Sql } from "@/lib/db";
import type { Paper, PaperFile, PaperInput, Search, Upload } from "@/lib/types";
import { PAGE_SIZE } from "@/config/server";

const projection = `p.id,p.owner_id AS "ownerId",u.name AS "ownerName",p.title,p.abstract,
  p.publication_date::text AS "publicationDate",p.file_size AS "fileSize",p.created_at::text AS "createdAt",p.updated_at::text AS "updatedAt",
  ARRAY(SELECT a.name FROM paper_authors a WHERE a.paper_id=p.id ORDER BY a.position) AS authors,
  ARRAY(SELECT k.name FROM keywords k JOIN paper_keywords pk ON pk.keyword_id=k.id WHERE pk.paper_id=p.id ORDER BY k.name) AS keywords`;
const uploadProjection = `id,owner_id AS "ownerId",staging_key AS "stagingKey",final_key AS "finalKey",expected_size AS "expectedSize",expected_sha256 AS "expectedSha256",expires_at AS "expiresAt",completed,paper_id AS "paperId"`;

export async function searchPapers(search: Search, ownerId?: string) {
  const values = [search.q, ownerId ?? null];
  const where = `($1 = '' OR p.search_document @@ websearch_to_tsquery('english',$1)) AND ($2::uuid IS NULL OR p.owner_id=$2)`;
  const orders = {
    newest: "p.publication_date DESC,p.id",
    oldest: "p.publication_date ASC,p.id",
    title: "p.title ASC,p.id",
  };
  const result = await query<Paper>(
    `SELECT ${projection} FROM papers p JOIN users u ON u.id=p.owner_id WHERE ${where} ORDER BY ${orders[search.sort]} LIMIT $3 OFFSET $4`,
    [...values, PAGE_SIZE, (search.page - 1) * PAGE_SIZE],
  );
  const count = await query<{ total: number }>(
    `SELECT count(*)::int AS total FROM papers p WHERE ${where}`,
    values,
  );
  return {
    papers: result.rows,
    total: count.rows[0].total,
    page: search.page,
    pageSize: PAGE_SIZE,
  };
}

export async function findPaper(
  id: string,
  sql?: Sql,
): Promise<PaperFile | undefined> {
  return (
    await query<PaperFile>(
      `SELECT ${projection},p.file_key AS "fileKey",p.file_sha256 AS "fileSha256" FROM papers p JOIN users u ON u.id=p.owner_id WHERE p.id=$1`,
      [id],
      sql,
    )
  ).rows[0];
}

export async function lockPaper(id: string, sql: Sql) {
  await query(`SELECT id FROM papers WHERE id=$1 FOR UPDATE`, [id], sql);
  return findPaper(id, sql);
}

export async function writeRelations(id: string, input: PaperInput, sql: Sql) {
  await query(`DELETE FROM paper_authors WHERE paper_id=$1`, [id], sql);
  await query(
    `INSERT INTO paper_authors(paper_id,position,name) SELECT $1,ordinality-1,name FROM unnest($2::text[]) WITH ORDINALITY AS a(name,ordinality)`,
    [id, input.authors],
    sql,
  );
  await query(`DELETE FROM paper_keywords WHERE paper_id=$1`, [id], sql);
  if (input.keywords.length) {
    await query(
      `INSERT INTO keywords(name) SELECT unnest($1::text[]) ON CONFLICT (name) DO NOTHING`,
      [input.keywords],
      sql,
    );
    await query(
      `INSERT INTO paper_keywords(paper_id,keyword_id) SELECT $1,id FROM keywords WHERE name=ANY($2::text[])`,
      [id, input.keywords],
      sql,
    );
  }
}

export async function createPaper(
  input: PaperInput,
  upload: Upload,
  sql: Sql,
): Promise<string> {
  const result = await query<{ id: string }>(
    `INSERT INTO papers(owner_id,title,abstract,publication_date,file_key,file_size,file_sha256,search_terms) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [
      upload.ownerId,
      input.title,
      input.abstract,
      input.publicationDate,
      upload.finalKey,
      upload.expectedSize,
      upload.expectedSha256,
      [...input.authors, ...input.keywords].join(" "),
    ],
    sql,
  );
  await writeRelations(result.rows[0].id, input, sql);
  return result.rows[0].id;
}

export async function updatePaper(id: string, input: PaperInput, sql: Sql) {
  await query(
    `UPDATE papers SET title=$2,abstract=$3,publication_date=$4,search_terms=$5,updated_at=now() WHERE id=$1`,
    [
      id,
      input.title,
      input.abstract,
      input.publicationDate,
      [...input.authors, ...input.keywords].join(" "),
    ],
    sql,
  );
  await writeRelations(id, input, sql);
}

export async function deletePaper(id: string, sql: Sql) {
  await query(`DELETE FROM papers WHERE id=$1`, [id], sql);
}

export async function createUpload(
  upload: Omit<Upload, "completed" | "paperId">,
  sql: Sql,
) {
  await query(
    `INSERT INTO uploads(id,owner_id,staging_key,final_key,expected_size,expected_sha256,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [
      upload.id,
      upload.ownerId,
      upload.stagingKey,
      upload.finalKey,
      upload.expectedSize,
      upload.expectedSha256,
      upload.expiresAt,
    ],
    sql,
  );
}

export async function pendingUploadCount(
  ownerId: string,
  sql: Sql,
): Promise<number> {
  return (
    await query<{ count: number }>(
      `SELECT count(*)::int AS count FROM uploads WHERE owner_id=$1 AND completed=false AND expires_at>now()`,
      [ownerId],
      sql,
    )
  ).rows[0].count;
}

export async function lockUpload(
  id: string,
  sql: Sql,
): Promise<Upload | undefined> {
  return (
    await query<Upload>(
      `SELECT ${uploadProjection} FROM uploads WHERE id=$1 FOR UPDATE`,
      [id],
      sql,
    )
  ).rows[0];
}

export async function completeUpload(id: string, paperId: string, sql: Sql) {
  await query(
    `UPDATE uploads SET completed=true,paper_id=$2 WHERE id=$1`,
    [id, paperId],
    sql,
  );
}

export async function queueCleanup(
  key: string,
  sql: Sql,
  availableAt = new Date(),
) {
  await query(
    `INSERT INTO file_cleanup(file_key,available_at) VALUES($1,$2) ON CONFLICT(file_key) DO UPDATE SET available_at=GREATEST(file_cleanup.available_at,excluded.available_at)`,
    [key, availableAt],
    sql,
  );
}

export async function cleanupExpiredUploads(sql: Sql) {
  const result = await query<Upload>(
    `DELETE FROM uploads WHERE id IN (SELECT id FROM uploads WHERE expires_at < now()-interval '1 hour' ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING ${uploadProjection}`,
    [],
    sql,
  );
  for (const upload of result.rows) {
    await queueCleanup(upload.stagingKey, sql);
    if (!upload.completed) await queueCleanup(upload.finalKey, sql);
  }
  await query(`DELETE FROM sessions WHERE expires_at < now()`, [], sql);
  await query(`DELETE FROM auth_attempts WHERE reset_at < now()`, [], sql);
  await query(
    `DELETE FROM invitations WHERE expires_at < now() - interval '30 days'`,
    [],
    sql,
  );
}

export async function claimCleanup(sql: Sql) {
  return (
    await query<{ fileKey: string }>(
      `SELECT file_key AS "fileKey" FROM file_cleanup WHERE available_at <= now() ORDER BY available_at LIMIT 50 FOR UPDATE SKIP LOCKED`,
      [],
      sql,
    )
  ).rows;
}

export async function finishCleanup(key: string, succeeded: boolean, sql: Sql) {
  if (succeeded)
    await query(`DELETE FROM file_cleanup WHERE file_key=$1`, [key], sql);
  else
    await query(
      `UPDATE file_cleanup SET attempts=attempts+1,available_at=now()+interval '15 minutes' WHERE file_key=$1`,
      [key],
      sql,
    );
}
