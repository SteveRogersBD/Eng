import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import type { User } from "@/lib/types";
import { assert } from "@/utils/errors";

