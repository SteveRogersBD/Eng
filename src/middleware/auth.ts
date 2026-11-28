import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import type { User } from "@/lib/types";
import { assert } from "@/utils/errors";

export function requireUser(
  user: User | null | undefined,
): asserts user is User {
  assert(
    user?.active,
    401,
    "UNAUTHENTICATED",
    "Sign in to access the repository.",
  );
}

export function requireAdmin(
  user: User | null | undefined,
): asserts user is User {
  requireUser(user);
  assert(
    user.role === "ADMIN",
    403,
    "FORBIDDEN",
    "Administrator access is required.",
  );
}

export function requireOwner(user: User, ownerId: string) {
  requireUser(user);
  assert(
    user.id === ownerId || user.role === "ADMIN",
    403,
    "FORBIDDEN",
    "You do not have permission to manage this paper.",
  );
}

export async function pageUser(): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
