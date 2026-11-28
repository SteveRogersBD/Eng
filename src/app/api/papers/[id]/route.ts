import { api, authenticated, body } from "@/lib/http";
import { paperSchema, uuid } from "@/validators";
import { paperDetails, editPaper, removePaper } from "@/services/papers";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  return api(request, async () =>
    paperDetails(await authenticated(), uuid.parse((await context.params).id)),
  );
}

export async function PATCH(request: Request, context: Context) {
  return api(request, async () =>
    editPaper(
      await authenticated(),
      uuid.parse((await context.params).id),
      await body(request, paperSchema),
    ),
  );
}

export async function DELETE(request: Request, context: Context) {
  return api(request, async () => {
    await removePaper(
      await authenticated(),
      uuid.parse((await context.params).id),
    );
    return { deleted: true };
  });
}
