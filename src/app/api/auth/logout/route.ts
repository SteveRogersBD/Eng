import { api, authenticated } from "@/lib/http";
import { endSession } from "@/lib/auth";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(request, async () => {
    await authenticated();
    await endSession();
    return { signedOut: true };
  });
}
