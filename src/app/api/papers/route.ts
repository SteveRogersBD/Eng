import { api, authenticated } from "@/lib/http";
import { searchSchema } from "@/validators";
import { library } from "@/services/papers";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return api(request, async () => {
    const actor = await authenticated();
    return library(
      actor,
      searchSchema.parse(Object.fromEntries(new URL(request.url).searchParams)),
    );
  });
}
