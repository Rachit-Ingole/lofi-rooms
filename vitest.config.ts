import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "rules", include: ["test/rules/**/*.test.ts"] } },
      // Runs in Cloudflare's own runtime, with real Durable Objects and WebSockets.
      { plugins: [cloudflareTest({ config: true })], test: { name: "room", include: ["test/room/**/*.test.ts"] } },
    ],
  },
});
