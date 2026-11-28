import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 15000,
    hookTimeout: 60000,
    env: {
      APP_URL: "http://localhost:3000",
      SESSION_SECRET: "test-only-secret-at-least-thirty-two-characters-long",
    },
  },
});
