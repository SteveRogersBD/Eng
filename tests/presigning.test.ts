import { afterEach, expect, it, vi } from "vitest";
import { signedUpload, signedDownload } from "@/lib/storage";

afterEach(() => vi.unstubAllEnvs());

it("creates actual AWS SigV4 URLs with bound upload headers and short download lifetimes", async () => {
  vi.stubEnv("S3_ENDPOINT", "https://s3.example.test");
  vi.stubEnv("S3_REGION", "us-east-1");
  vi.stubEnv("S3_BUCKET", "private-papers");
  vi.stubEnv("S3_ACCESS_KEY_ID", "test-key");
  vi.stubEnv("S3_SECRET_ACCESS_KEY", "test-secret");
  const upload = new URL(await signedUpload("staging/test.pdf", 500));
  expect(upload.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
  expect(upload.searchParams.get("X-Amz-SignedHeaders")).toContain(
    "content-length",
  );
  expect(upload.searchParams.get("X-Amz-SignedHeaders")).toContain(
    "content-type",
  );
  expect(upload.searchParams.get("X-Amz-Expires")).toBe("600");
  expect(upload.pathname).toBe("/private-papers/staging/test.pdf");
  const download = new URL(
    await signedDownload("papers/test.pdf", "test", true),
  );
  expect(download.searchParams.get("X-Amz-Expires")).toBe("120");
  expect(download.searchParams.get("response-content-disposition")).toBe(
    'attachment; filename="paper-test.pdf"',
  );
  expect(download.searchParams.get("X-Amz-Signature")).toMatch(
    /^[0-9a-f]{64}$/,
  );
});
