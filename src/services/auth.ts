import { compare, hash } from "bcryptjs";
import { transaction } from "@/lib/db";
import { privateKey, randomToken, tokenHash } from "@/lib/auth";
import * as users from "@/repositories/users";
import { assert, AppError } from "@/utils/errors";
import { requireAdmin } from "@/middleware/auth";
import type { User } from "@/lib/types";

// A valid cost-12 hash keeps unknown-user checks comparable to password checks.
const dummyHash = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

export async function rateLimitAuth(action: string, email: string, address: string) {
  const allowedAccount = await users.throttle(privateKey(`${action}:account:${email}`), 10);
  const allowedAddress = await users.throttle(privateKey(`${action}:address:${address}`), 100);
  assert(allowedAccount && allowedAddress, 429, "RATE_LIMITED", "Too many attempts. Try again in 15 minutes.");
}

export async function login(input: { email: string; password: string }, address: string) {
  await rateLimitAuth("login", input.email, address);
  const account = await users.findAccount(input.email);
  const valid = await compare(input.password, account?.passwordHash ?? dummyHash);
  assert(account?.active && valid, 401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
  const { passwordHash: _hash, ...user } = account;
  void _hash;
  return user;
}

