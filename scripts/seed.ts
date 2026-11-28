import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { getPool } from "../src/lib/db";
import { findAccount } from "../src/repositories/users";
import { beginUpload, publishPaper } from "../src/services/papers";
import { paperSchema, email } from "../src/validators";
import { demoPdf } from "../src/utils/demo-pdf";

