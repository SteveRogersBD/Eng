import { transaction } from "@/lib/db";
import * as users from "@/repositories/users";
import { requireAdmin } from "@/middleware/auth";
import { assert } from "@/utils/errors";
import type { Role, User } from "@/lib/types";

export async function listUsers(actor: User, page: number) {
  requireAdmin(actor);
  return users.listUsers(page);
}

export async function updateUser(
  actor: User,
  id: string,
  input: { role: Role; active: boolean },
) {
  requireAdmin(actor);
  return transaction(async (sql) => {
    await users.lockAdministrators(sql);
    const currentActor = await users.lockUser(actor.id, sql);
    requireAdmin(currentActor);
    const target =
      id === actor.id ? currentActor : await users.lockUser(id, sql);
    assert(target, 404, "NOT_FOUND", "User not found.");
    if (
      target.role === "ADMIN" &&
      target.active &&
      (input.role !== "ADMIN" || !input.active)
    ) {
      assert(
        (await users.activeAdminCount(sql)) > 1,
        409,
        "LAST_ADMIN",
        "Keep at least one active administrator.",
      );
    }
    return users.updateUser(id, input.role, input.active, sql);
  });
}
