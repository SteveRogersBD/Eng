import { afterEach, expect, it, vi } from "vitest";
import config from "../next.config";

afterEach(() => vi.unstubAllEnvs());

async function policy() {
  const headers = await config.headers!();
  return headers[0].headers.find((header) => header.key === "Content-Security-Policy")!.value;
}

it("allows React debugging in development and excludes it from production", async () => {
  vi.stubEnv("NODE_ENV", "development");
  expect(await policy()).toContain("'unsafe-eval'");
  vi.stubEnv("NODE_ENV", "production");
  expect(await policy()).not.toContain("'unsafe-eval'");
  expect(await policy()).not.toContain("ws://localhost");
});

it("permits only configured storage origins, including virtual-host bucket addressing", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("S3_ENDPOINT", "https://s3.example.test");
  vi.stubEnv("S3_BUCKET", "private-papers");
  vi.stubEnv("S3_FORCE_PATH_STYLE", "false");
  const csp = await policy();
  expect(csp).toContain("connect-src 'self' https://s3.example.test https://private-papers.s3.example.test;");
  expect(csp).toContain("frame-src 'self' https://s3.example.test https://private-papers.s3.example.test;");
  expect(csp).not.toContain("connect-src 'self' https:;");
});
