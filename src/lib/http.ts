import { z } from "zod";
import { appOrigin } from "@/config/server";
import { currentUser } from "@/lib/auth";
import { requireUser, requireAdmin } from "@/middleware/auth";
import { AppError, assert } from "@/utils/errors";

export function checkOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  assert(request.headers.get("origin") === appOrigin() && request.headers.get("sec-fetch-site") !== "cross-site", 403, "CSRF_REJECTED", "This request must come from the repository website.");
}

