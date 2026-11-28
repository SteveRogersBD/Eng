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
  const orders = { newest: "p.publication_date DESC,p.id", oldest: "p.publication_date ASC,p.id", title: "p.title ASC,p.id" };
  const result = await query<Paper>(`SELECT ${projection} FROM papers p JOIN users u ON u.id=p.owner_id WHERE ${where} ORDER BY ${orders[search.sort]} LIMIT $3 OFFSET $4`, [...values, PAGE_SIZE, (search.page - 1) * PAGE_SIZE]);
  const count = await query<{ total: number }>(`SELECT count(*)::int AS total FROM papers p WHERE ${where}`, values);
  return { papers: result.rows, total: count.rows[0].total, page: search.page, pageSize: PAGE_SIZE };
}

export async function findPaper(id: string, sql?: Sql): Promise<PaperFile | undefined> {
  return (await query<PaperFile>(`SELECT ${projection},p.file_key AS "fileKey",p.file_sha256 AS "fileSha256" FROM papers p JOIN users u ON u.id=p.owner_id WHERE p.id=$1`, [id], sql)).rows[0];
}

export async function lockPaper(id: string, sql: Sql) {
  await query(`SELECT id FROM papers WHERE id=$1 FOR UPDATE`, [id], sql);
  return findPaper(id, sql);
}

