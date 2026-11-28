import { api, authenticated } from "@/lib/http";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return api(request, async () => authenticated());
}
