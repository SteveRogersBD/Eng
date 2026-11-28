import { api, authenticated, body } from "@/lib/http";
import { finishUploadSchema } from "@/validators";
import { publishPaper } from "@/services/papers";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(
    request,
    async () => {
      const actor = await authenticated();
      const input = await body(request, finishUploadSchema);
      return publishPaper(actor, input.uploadId, input.paper);
    },
    201,
  );
}
