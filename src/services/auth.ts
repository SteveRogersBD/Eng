import { compare, hash } from "bcryptjs";
import { transaction } from "@/lib/db";
import { privateKey, randomToken, tokenHash } from "@/lib/auth";
import * as users from "@/repositories/users";
import { assert, AppError } from "@/utils/errors";
import { requireAdmin } from "@/middleware/auth";
import type { User } from "@/lib/types";

// A valid cost-12 hash keeps unknown-user checks comparable to password checks.
const dummyHash = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

