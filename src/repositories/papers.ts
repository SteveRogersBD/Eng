import { query, type Sql } from "@/lib/db";
import type { Paper, PaperFile, PaperInput, Search, Upload } from "@/lib/types";
import { PAGE_SIZE } from "@/config/server";

const projection = `p.id,p.owner_id AS "ownerId",u.name AS "ownerName",p.title,p.abstract,
  p.publication_date::text AS "publicationDate",p.file_size AS "fileSize",p.created_at::text AS "createdAt",p.updated_at::text AS "updatedAt",
  ARRAY(SELECT a.name FROM paper_authors a WHERE a.paper_id=p.id ORDER BY a.position) AS authors,
  ARRAY(SELECT k.name FROM keywords k JOIN paper_keywords pk ON pk.keyword_id=k.id WHERE pk.paper_id=p.id ORDER BY k.name) AS keywords`;
const uploadProjection = `id,owner_id AS "ownerId",staging_key AS "stagingKey",final_key AS "finalKey",expected_size AS "expectedSize",expected_sha256 AS "expectedSha256",expires_at AS "expiresAt",completed,paper_id AS "paperId"`;

