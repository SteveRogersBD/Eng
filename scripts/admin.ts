import { hash } from "bcryptjs";
import { z } from "zod";
import { prompt } from "./prompt";
import { email, password } from "../src/validators";
import { getPool, transaction } from "../src/lib/db";
import { lockAdministrators } from "../src/repositories/users";
import { bootstrapAdmin } from "../src/repositories/operators";

