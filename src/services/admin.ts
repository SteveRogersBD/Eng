import { transaction } from "@/lib/db";
import * as users from "@/repositories/users";
import { requireAdmin } from "@/middleware/auth";
import { assert } from "@/utils/errors";
import type { Role, User } from "@/lib/types";

export async function listUsers(actor: User, page: number) {
  requireAdmin(actor);
  return users.listUsers(page);
}

