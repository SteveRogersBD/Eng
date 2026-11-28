import { api, authenticated, body } from "@/lib/http";
import { inviteSchema } from "@/validators";
import { inviteUser } from "@/services/auth";
import { appOrigin } from "@/config/server";
export const runtime = "nodejs";

export async function POST(request: Request) {
  return api(
    request,
    async () => {
      const actor = await authenticated(true);
      const invite = await inviteUser(
        actor,
        (await body(request, inviteSchema)).email,
      );
      return {
        email: invite.email,
        expiresInDays: invite.expiresInDays,
        url: `${appOrigin()}/register#invitation=${invite.token}&email=${encodeURIComponent(invite.email)}`,
      };
    },
    201,
  );
}
