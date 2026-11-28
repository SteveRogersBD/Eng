import { api, authenticated, body } from "@/lib/http";
import { paperSchema, uuid } from "@/validators";
import { paperDetails, editPaper, removePaper } from "@/services/papers";
export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

