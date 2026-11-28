import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Readable } from "node:stream";

const sdk = vi.hoisted(() => ({
  send: vi.fn(),
  sign: vi.fn(),
  options: undefined as unknown,
}));
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    constructor(options: unknown) {
      sdk.options = options;
    }
    send = sdk.send;
  },
  GetObjectCommand: class {
    constructor(public input: unknown) {}
  },
  PutObjectCommand: class {
    constructor(public input: unknown) {}
  },
  DeleteObjectCommand: class {
    constructor(public input: unknown) {}
  },
}));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: sdk.sign }));
import * as storage from "@/lib/storage";

beforeEach(() => {
  vi.stubEnv("S3_ENDPOINT", "https://storage.example.test/storage/v1/s3");
  vi.stubEnv("S3_REGION", "us-east-1");
  vi.stubEnv("S3_BUCKET", "private-test-papers");
  vi.stubEnv("S3_ACCESS_KEY_ID", "test-only-access-key");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "test-only-secret");
  sdk.send.mockReset();
  sdk.sign.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("S3 storage adapter contract", () => {
  it("signs uploads for a bounded lifetime and signs size and MIME headers", async () => {
    sdk.sign.mockResolvedValue("https://storage.example.test/signed");
    expect(await storage.signedUpload("staging/demo.pdf", 1500)).toContain(
      "signed",
    );
    expect(sdk.sign.mock.calls[0][1].input).toMatchObject({
      Bucket: "private-test-papers",
      Key: "staging/demo.pdf",
      ContentLength: 1500,
      ContentType: "application/pdf",
    });
    expect(sdk.sign.mock.calls[0][2]).toMatchObject({ expiresIn: 600 });
    expect(
      sdk.sign.mock.calls[0][2].signableHeaders.has("content-length"),
    ).toBe(true);
  });
  it("checks content length and MIME before accepting the object", async () => {
    const stream = Readable.from([Buffer.from("abc")]);
    sdk.send.mockResolvedValue({
      ContentLength: 5000,
      ContentType: "application/pdf",
      Body: stream,
    });
    await expect(storage.readUpload("key", 3)).rejects.toMatchObject({
      code: "INVALID_PDF",
    });
    expect(stream.destroyed).toBe(true);
    sdk.send.mockResolvedValue({
      ContentLength: 3,
      ContentType: "text/html",
      Body: Readable.from([Buffer.from("abc")]),
    });
    await expect(storage.readUpload("key", 3)).rejects.toMatchObject({
      code: "INVALID_PDF",
    });
  });
  it("bounds streamed bytes and rejects incomplete responses", async () => {
    sdk.send.mockResolvedValue({
      ContentLength: 3,
      ContentType: "application/pdf",
      Body: Readable.from([Buffer.from("abcdef")]),
    });
    await expect(storage.readUpload("key", 3)).rejects.toMatchObject({
      code: "INVALID_PDF",
    });
    sdk.send.mockResolvedValue({
      ContentLength: 3,
      ContentType: "application/pdf",
      Body: Readable.from([Buffer.from("ab")]),
    });
    await expect(storage.readUpload("key", 3)).rejects.toMatchObject({
      code: "INVALID_PDF",
    });
  });
  it("reads the exact snapshot and maps missing uploads to a useful error", async () => {
    sdk.send.mockResolvedValue({
      ContentLength: 3,
      ContentType: "application/pdf",
      Body: Readable.from([Buffer.from("abc")]),
    });
    expect(await storage.readUpload("key", 3)).toEqual(Buffer.from("abc"));
    sdk.send.mockRejectedValue(
      Object.assign(new Error("NoSuchKey"), { name: "NoSuchKey" }),
    );
    await expect(storage.readUpload("key", 3)).rejects.toMatchObject({
      status: 400,
      code: "UPLOAD_MISSING",
    });
  });
  it("writes verified bytes to the final key without public access", async () => {
    sdk.send.mockResolvedValue({});
    const bytes = Buffer.from("verified bytes");
    await storage.putVerified("papers/demo.pdf", bytes);
    const input = sdk.send.mock.calls[0][0].input;
    expect(input).toMatchObject({
      Key: "papers/demo.pdf",
      Body: bytes,
      ContentType: "application/pdf",
      CacheControl: "private, no-store",
    });
    expect(input).not.toHaveProperty("ACL");
  });
  it("issues two-minute reader/download links and deletes by stable key", async () => {
    sdk.sign.mockResolvedValue("signed-file");
    await storage.signedDownload("papers/demo.pdf", "demo", false);
    expect(
      sdk.sign.mock.calls[0][1].input.ResponseContentDisposition,
    ).toContain("inline;");
    expect(sdk.sign.mock.calls[0][2].expiresIn).toBe(120);
    await storage.signedDownload("papers/demo.pdf", "demo", true);
    expect(
      sdk.sign.mock.calls[1][1].input.ResponseContentDisposition,
    ).toContain("attachment;");
    await storage.deleteFile("papers/demo.pdf");
    expect(sdk.send.mock.calls[0][0].input).toEqual({
      Bucket: "private-test-papers",
      Key: "papers/demo.pdf",
    });
  });
});
