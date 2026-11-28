import { z } from "zod";
import { api, authenticated } from "@/lib/http";
import { listUsers } from "@/services/admin";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return api(request, async () =>
    listUsers(
      await authenticated(true),
      z.coerce
        .number()
        .int()
        .min(1)
        .max(10000)
        .parse(new URL(request.url).searchParams.get("page") ?? 1),
    ),
  );
}
