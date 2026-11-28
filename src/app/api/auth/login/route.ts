import { api, body, clientAddress } from "@/lib/http";
import { loginSchema } from "@/validators";
import { login } from "@/services/auth";
import { startSession } from "@/lib/auth";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(request, async () => {
    const user = await login(
      await body(request, loginSchema),
      clientAddress(request),
    );
    await startSession(user.id);
    return user;
  });
}
