import { AppError } from "@/utils/errors";

export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const PAGE_SIZE = 12;
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const UPLOAD_SECONDS = 10 * 60;

export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.startsWith("replace-"))
    throw new AppError(
      503,
      "CONFIGURATION_REQUIRED",
      "The repository needs server configuration. Contact the administrator.",
    );
  return value;
}

export function appOrigin(): string {
  return new URL(requiredEnv("APP_URL")).origin;
}
