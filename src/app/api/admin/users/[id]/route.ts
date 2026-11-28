import { api, authenticated, body } from "@/lib/http";
import { userUpdateSchema, uuid } from "@/validators";
import { updateUser } from "@/services/admin";
export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return api(request, async () =>
    updateUser(
      await authenticated(true),
      uuid.parse((await context.params).id),
      await body(request, userUpdateSchema),
    ),
  );
}
