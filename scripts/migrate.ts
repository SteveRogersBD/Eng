import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { getPool } from "../src/lib/db";

