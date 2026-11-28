import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { MAX_PDF_BYTES, requiredEnv, UPLOAD_SECONDS } from "@/config/server";
import { AppError, assert } from "@/utils/errors";

let client: S3Client | undefined;

export function storageClient(): S3Client {
  return (client ??= new S3Client({
    endpoint: requiredEnv("S3_ENDPOINT"),
    region: requiredEnv("S3_REGION"),
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
    credentials: {
      accessKeyId: requiredEnv("S3_ACCESS_KEY_ID"),
      secretAccessKey: requiredEnv("S3_SECRET_ACCESS_KEY"),
    },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    requestHandler: { requestTimeout: 15000 },
    maxAttempts: 2,
  }));
}

export async function signedUpload(key: string, size: number): Promise<string> {
  return getSignedUrl(
    storageClient(),
    new PutObjectCommand({
      Bucket: requiredEnv("S3_BUCKET"),
      Key: key,
      ContentType: "application/pdf",
      ContentLength: size,
    }),
    {
      expiresIn: UPLOAD_SECONDS,
      signableHeaders: new Set(["content-type", "content-length"]),
    },
  );
}

export async function readUpload(
  key: string,
  expectedSize: number,
): Promise<Buffer> {
  let stream:
    (AsyncIterable<Uint8Array> & { destroy?: () => void }) | undefined;
  try {
    const object = await storageClient().send(
      new GetObjectCommand({ Bucket: requiredEnv("S3_BUCKET"), Key: key }),
    );
    stream = object.Body as typeof stream;
    assert(
      object.ContentLength === expectedSize && expectedSize <= MAX_PDF_BYTES,
      400,
      "INVALID_PDF",
      "The uploaded file size does not match.",
    );
    assert(
      object.ContentType?.split(";")[0] === "application/pdf",
      400,
      "INVALID_PDF",
      "Upload a PDF file.",
    );
    assert(object.Body, 400, "INVALID_PDF", "The upload is empty.");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of stream!) {
      size += chunk.length;
      assert(
        size <= expectedSize && size <= MAX_PDF_BYTES,
        400,
        "INVALID_PDF",
        "The uploaded file is too large.",
      );
      chunks.push(Buffer.from(chunk));
    }
    assert(
      size === expectedSize,
      400,
      "INVALID_PDF",
      "The upload is incomplete.",
    );
    return Buffer.concat(chunks);
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey")
      throw new AppError(
        400,
        "UPLOAD_MISSING",
        "Upload the PDF before publishing.",
      );
    throw error;
  } finally {
    stream?.destroy?.();
  }
}

export async function putVerified(key: string, bytes: Buffer) {
  await storageClient().send(
    new PutObjectCommand({
      Bucket: requiredEnv("S3_BUCKET"),
      Key: key,
      Body: bytes,
      ContentLength: bytes.length,
      ContentType: "application/pdf",
      CacheControl: "private, no-store",
      ContentDisposition: 'attachment; filename="research-paper.pdf"',
    }),
  );
}

export async function deleteFile(key: string) {
  await storageClient().send(
    new DeleteObjectCommand({ Bucket: requiredEnv("S3_BUCKET"), Key: key }),
  );
}

export async function signedDownload(
  key: string,
  id: string,
  download: boolean,
): Promise<string> {
  return getSignedUrl(
    storageClient(),
    new GetObjectCommand({
      Bucket: requiredEnv("S3_BUCKET"),
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseCacheControl: "private, no-store",
      ResponseContentDisposition: `${download ? "attachment" : "inline"}; filename="paper-${id}.pdf"`,
    }),
    { expiresIn: 120 },
  );
}
