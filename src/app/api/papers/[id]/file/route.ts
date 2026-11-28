import { api, authenticated } from "@/lib/http";
import { uuid } from "@/validators";
import { paperAccess } from "@/services/papers";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return api(request, async () =>
    paperAccess(
      await authenticated(),
      uuid.parse((await context.params).id),
      new URL(request.url).searchParams.get("download") === "true",
    ),
  );
}
