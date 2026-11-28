import { z } from "zod";
import { MAX_PDF_BYTES } from "@/config/server";

export const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase().trim());
export const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Use at most 72 UTF-8 bytes.",
  );
export const loginSchema = z
  .object({ email, password: z.string().min(1).max(200) })
  .strict();
export const registerSchema = z
  .object({
    email,
    password,
    name: z.string().trim().min(1).max(100),
    invitation: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export const inviteSchema = z.object({ email }).strict();
export const uuid = z.uuid();
export const paperSchema = z
  .object({
    title: z.string().trim().min(3).max(240),
    abstract: z.string().trim().min(20).max(10000),
    authors: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
    keywords: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(60)
          .transform((s) => s.toLowerCase()),
      )
      .max(15)
      .transform((items) => [...new Set(items)]),
    publicationDate: z.iso.date().refine((value) => {
      const date = new Date(value + "T00:00:00Z");
      return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        value <= new Date().toISOString().slice(0, 10)
      );
    }, "Use a valid publication date that is not in the future."),
  })
  .strict();
export const beginUploadSchema = z
  .object({
    size: z.number().int().min(1).max(MAX_PDF_BYTES),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    contentType: z.literal("application/pdf"),
  })
  .strict();
export const finishUploadSchema = z
  .object({ uploadId: uuid, paper: paperSchema })
  .strict();
export const userUpdateSchema = z
  .object({ role: z.enum(["USER", "ADMIN"]), active: z.boolean() })
  .strict();
export const searchSchema = z.object({
  q: z.string().trim().max(200).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  sort: z.enum(["newest", "oldest", "title"]).default("newest"),
  mine: z
    .enum(["true", "false"])
    .default("false")
    .transform((s) => s === "true"),
});
