import { api, authenticated, body } from "@/lib/http";
import { inviteSchema } from "@/validators";
import { inviteUser } from "@/services/auth";
import { appOrigin } from "@/config/server";
export const runtime = "nodejs";

