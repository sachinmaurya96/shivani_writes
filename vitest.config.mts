import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // the guard only matters inside Next.js; tests import server modules directly
      "server-only": fileURLToPath(new URL("./tests/support/empty.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // never the real credentials: tests must not reach Supabase or Cloudinary
    env: {
      ADMIN_PASSWORD: "test-password-long-enough",
      AUTH_SECRET: "test-secret-that-is-at-least-thirty-two-chars",
      SUPABASE_URL: "https://example.invalid",
      SUPABASE_SECRET_KEY: "sb_secret_test",
      CLOUDINARY_CLOUD_NAME: "test-cloud",
      CLOUDINARY_API_KEY: "123",
      CLOUDINARY_API_SECRET: "abcd",
    },
  },
});
