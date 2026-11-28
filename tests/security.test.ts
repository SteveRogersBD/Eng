import { describe, expect, it, vi } from "vitest";
import { requireAdmin, requireOwner, requireUser } from "@/middleware/auth";
import { checkOrigin, api, body } from "@/lib/http";
import { registerSchema, paperSchema, beginUploadSchema } from "@/validators";
import type { User } from "@/lib/types";
import { validatePdf } from "@/services/papers";
import { createHash } from "node:crypto";
import { demoPdf } from "@/utils/demo-pdf";

const user: User = {
  id: "a",
  name: "Test",
  email: "test@example.org",
  role: "USER",
  active: true,
  createdAt: new Date().toISOString(),
};

describe("authorization boundaries", () => {
  it("rejects unauthenticated and inactive users with 401", () => {
    expect(() => requireUser(null)).toThrow(
      expect.objectContaining({ status: 401 }),
    );
    expect(() => requireUser({ ...user, active: false })).toThrow(
      expect.objectContaining({ status: 401 }),
    );
  });
  it("requires an administrator and enforces paper ownership", () => {
    expect(() => requireAdmin(user)).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(() => requireOwner(user, "another-owner")).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(() => requireOwner(user, "a")).not.toThrow();
    expect(() =>
      requireOwner({ ...user, role: "ADMIN" }, "another-owner"),
    ).not.toThrow();
  });
});

describe("request protection", () => {
  it("rejects missing, cross-origin, and cross-site origins for writes", () => {
    const cases: Record<string, string>[] = [
      {},
      { origin: "https://evil.example" },
      { origin: "http://localhost:3000", "sec-fetch-site": "cross-site" },
    ];
    for (const headers of cases) {
      expect(() =>
        checkOrigin(
          new Request("http://localhost:3000/api/test", {
            method: "POST",
            headers,
          }),
        ),
      ).toThrow(expect.objectContaining({ status: 403 }));
    }
    expect(() =>
      checkOrigin(
        new Request("http://localhost:3000/api/test", {
          method: "POST",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).not.toThrow();
  });
  it("caps request bodies before parsing and validates JSON content type", async () => {
    await expect(
      body(
        new Request("http://localhost", { method: "POST", body: "x" }),
        registerSchema,
      ),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      body(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "x".repeat(65537),
        }),
        registerSchema,
      ),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      body(
        new Request("http://localhost", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{",
        }),
        registerSchema,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it("never returns internal exception details", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await api(new Request("http://localhost"), async () => {
      throw new Error("postgresql://credential:secret@host");
    });
    expect(result.status).toBe(500);
    expect(await result.text()).not.toContain("secret");
    expect(JSON.stringify(log.mock.calls)).not.toContain("credential");
    log.mockRestore();
  });
});

describe("validation", () => {
  it("rejects registration privilege escalation and bcrypt-truncated passwords", () => {
    const valid = {
      email: "demo@example.org",
      name: "Demo",
      password: "correct-horse-battery-staple",
      invitation: "a".repeat(64),
    };
    expect(registerSchema.safeParse(valid).success).toBe(true);
    expect(
      registerSchema.safeParse({ ...valid, password: "demo1234" }).success,
    ).toBe(true);
    expect(
      registerSchema.safeParse({ ...valid, password: "demo123" }).success,
    ).toBe(false);
    expect(registerSchema.safeParse({ ...valid, role: "ADMIN" }).success).toBe(
      false,
    );
    expect(
      registerSchema.safeParse({ ...valid, password: "é".repeat(37) }).success,
    ).toBe(false);
  });
  it("requires valid dates, authors, and bounded PDFs", () => {
    const paper = {
      title: "A sample paper",
      abstract: "An abstract with enough detail for the test.",
      authors: ["Demo"],
      keywords: ["Literature", "literature"],
      publicationDate: "2025-01-01",
    };
    expect(paperSchema.parse(paper).keywords).toEqual(["literature"]);
    expect(
      paperSchema.safeParse({ ...paper, publicationDate: "2025-02-30" })
        .success,
    ).toBe(false);
    expect(paperSchema.safeParse({ ...paper, authors: [] }).success).toBe(
      false,
    );
    expect(
      beginUploadSchema.safeParse({
        size: 20971521,
        sha256: "a".repeat(64),
        contentType: "application/pdf",
      }).success,
    ).toBe(false);
  });
  it("checks PDF bytes and SHA-256, not only the filename or MIME type", () => {
    const bytes = demoPdf("Sample");
    expect(() =>
      validatePdf(bytes, createHash("sha256").update(bytes).digest("hex")),
    ).not.toThrow();
    expect(() => validatePdf(bytes, "0".repeat(64))).toThrow(
      expect.objectContaining({ code: "CHECKSUM_MISMATCH" }),
    );
    expect(() =>
      validatePdf(Buffer.from("<html>fake.pdf</html>"), "0".repeat(64)),
    ).toThrow(expect.objectContaining({ code: "INVALID_PDF" }));
  });
});
