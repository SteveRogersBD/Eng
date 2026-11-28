import { z } from "zod";
import { appOrigin } from "@/config/server";
import { currentUser } from "@/lib/auth";
import { requireUser, requireAdmin } from "@/middleware/auth";
import { AppError, assert } from "@/utils/errors";

export function checkOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  assert(request.headers.get("origin") === appOrigin() && request.headers.get("sec-fetch-site") !== "cross-site", 403, "CSRF_REJECTED", "This request must come from the repository website.");
}

export async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  assert(request.headers.get("content-type")?.split(";")[0].trim() === "application/json", 415, "CONTENT_TYPE", "Send JSON to this endpoint.");
  assert(request.body, 400, "INVALID_INPUT", "A request body is required.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 65536) { await reader.cancel(); throw new AppError(413, "BODY_TOO_LARGE", "The request is too large."); }
      chunks.push(value);
    }
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch (error) {
    if (error instanceof SyntaxError) throw new AppError(400, "INVALID_JSON", "Send valid JSON.");
    throw error;
  } finally { reader.releaseLock(); }
}

export async function authenticated(admin = false) {
  const user = await currentUser();
  if (admin) requireAdmin(user); else requireUser(user);
  return user;
}

export function clientAddress(request: Request): string {
  // Never trust client-supplied forwarding headers on arbitrary deployments.
  if (process.env.TRUST_VERCEL_PROXY === "true" && process.env.VERCEL === "1") return request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "shared";
  return "shared";
}

