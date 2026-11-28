import { z } from "zod";
import { appOrigin } from "@/config/server";
import { currentUser } from "@/lib/auth";
import { requireUser, requireAdmin } from "@/middleware/auth";
import { AppError, assert } from "@/utils/errors";

export function checkOrigin(request: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  assert(
    request.headers.get("origin") === appOrigin() &&
      request.headers.get("sec-fetch-site") !== "cross-site",
    403,
    "CSRF_REJECTED",
    "This request must come from the repository website.",
  );
}

export async function body<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  assert(
    request.headers.get("content-type")?.split(";")[0].trim() ===
      "application/json",
    415,
    "CONTENT_TYPE",
    "Send JSON to this endpoint.",
  );
  assert(request.body, 400, "INVALID_INPUT", "A request body is required.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 65536) {
        await reader.cancel();
        throw new AppError(413, "BODY_TOO_LARGE", "The request is too large.");
      }
      chunks.push(value);
    }
    return schema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new AppError(400, "INVALID_JSON", "Send valid JSON.");
    throw error;
  } finally {
    reader.releaseLock();
  }
}

export async function authenticated(admin = false) {
  const user = await currentUser();
  if (admin) requireAdmin(user);
  else requireUser(user);
  return user;
}

export function clientAddress(request: Request): string {
  // Never trust client-supplied forwarding headers on arbitrary deployments.
  if (process.env.TRUST_VERCEL_PROXY === "true" && process.env.VERCEL === "1")
    return (
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
      "shared"
    );
  return "shared";
}

export async function api(
  request: Request,
  work: () => Promise<unknown>,
  status = 200,
): Promise<Response> {
  const headers = {
    "Cache-Control": "private, no-store",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    checkOrigin(request);
    return Response.json({ data: await work() }, { status, headers });
  } catch (error) {
    if (error instanceof z.ZodError)
      return Response.json(
        {
          error: {
            code: "INVALID_INPUT",
            message: error.issues[0]?.message ?? "Check the form fields.",
            fields: error.issues.map((issue) => ({
              field: issue.path.join("."),
              message: issue.message,
            })),
          },
        },
        { status: 400, headers },
      );
    if (error instanceof AppError)
      return Response.json(
        { error: { code: error.code, message: error.message } },
        {
          status: error.status,
          headers: {
            ...headers,
            ...(error.status === 429 ? { "Retry-After": "900" } : {}),
          },
        },
      );
    const id = crypto.randomUUID();
    // Do not log SQL, bound values, request bodies, tokens, or provider URLs.
    console.error(
      `Repository request ${id} failed (${error instanceof Error ? error.name : "UnknownError"}).`,
    );
    return Response.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message:
            "The repository could not complete this request. Please try again.",
          requestId: id,
        },
      },
      { status: 500, headers },
    );
  }
}
