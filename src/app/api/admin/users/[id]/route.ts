import { api, authenticated, body } from "@/lib/http";
import { userUpdateSchema, uuid } from "@/validators";
import { updateUser } from "@/services/admin";
export const runtime = "nodejs";

