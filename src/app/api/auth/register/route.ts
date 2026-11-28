import { api, body, clientAddress } from "@/lib/http";
import { registerSchema } from "@/validators";
import { register } from "@/services/auth";
import { startSession } from "@/lib/auth";
export const runtime = "nodejs";

