import { S3Client, GetObjectCommand, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { MAX_PDF_BYTES, requiredEnv, UPLOAD_SECONDS } from "@/config/server";
import { AppError, assert } from "@/utils/errors";

let client: S3Client | undefined;

