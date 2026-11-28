import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { MAX_PDF_BYTES, requiredEnv, UPLOAD_SECONDS } from "@/config/server";
import { AppError, assert } from "@/utils/errors";

let client: S3Client | undefined;

export function storageClient(): S3Client {
  return client ??= new S3Client({ endpoint: requiredEnv("S3_ENDPOINT"), region: requiredEnv("S3_REGION"),
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: { accessKeyId: requiredEnv("S3_ACCESS_KEY_ID"), secretAccessKey: requiredEnv("S3_SECRET_ACCESS_KEY") },
    requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED",
    requestHandler: { requestTimeout: 15000 }, maxAttempts: 2,
  });
}

