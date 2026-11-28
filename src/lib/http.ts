import { z } from "zod";
import { appOrigin } from "@/config/server";
import { currentUser } from "@/lib/auth";
import { requireUser, requireAdmin } from "@/middleware/auth";
import { AppError, assert } from "@/utils/errors";

