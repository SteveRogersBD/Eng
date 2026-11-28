import { createHash, randomBytes, createHmac } from "node:crypto";
import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { requiredEnv, SESSION_SECONDS } from "@/config/server";
import * as users from "@/repositories/users";
import type { User } from "@/lib/types";

export const SESSION_COOKIE = "truman_repository";

