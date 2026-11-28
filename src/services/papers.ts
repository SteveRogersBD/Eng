import { createHash, randomUUID } from "node:crypto";
import { transaction } from "@/lib/db";
import * as papers from "@/repositories/papers";
import * as users from "@/repositories/users";
import * as storage from "@/lib/storage";
import { requireOwner, requireUser } from "@/middleware/auth";
import { assert } from "@/utils/errors";
import { UPLOAD_SECONDS } from "@/config/server";
import type { Paper, PaperFile, PaperInput, Search, User } from "@/lib/types";

