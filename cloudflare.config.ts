import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "lofi-rooms",
    entrypoint,
    compatibilityDate: "2026-12-17",
    domains: ["lofirooms.online"],
    workersDev: true, // Listing a domain turns the old workers.dev link off unless this is set
    assets: {
      // Only /api/* runs code. Everything else is a static file, which is free and unlimited.
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
