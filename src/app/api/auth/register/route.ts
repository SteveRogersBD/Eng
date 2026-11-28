import { api, body, clientAddress } from "@/lib/http";
import { registerSchema } from "@/validators";
import { register } from "@/services/auth";
import { startSession } from "@/lib/auth";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(
    request,
    async () => {
      const user = await register(
        await body(request, registerSchema),
        clientAddress(request),
      );
      await startSession(user.id);
      return user;
    },
    201,
  );
}
