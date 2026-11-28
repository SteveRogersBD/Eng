import { api, authenticated, body } from "@/lib/http";
import { beginUploadSchema } from "@/validators";
import { beginUpload } from "@/services/papers";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(
    request,
    async () =>
      beginUpload(
        await authenticated(),
        await body(request, beginUploadSchema),
      ),
    201,
  );
}
