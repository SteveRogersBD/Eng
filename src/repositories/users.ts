import { query, type Sql } from "@/lib/db";
import type { Account, User, Role } from "@/lib/types";

const publicColumns = `id, email, name, role, active, created_at::text AS "createdAt"`;

