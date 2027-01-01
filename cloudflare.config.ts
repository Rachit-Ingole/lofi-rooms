import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "lofi-rooms",
    entrypoint,
    compatibilityDate: "2026-12-17",
    domains: ["lofirooms.online"],
    workersDev: false, // Only the domain, which has its own limit on repeated requests
    // Keeps errors, grouped into a list of issues, but no record of each visit.
    observability: { logs: { enabled: true, invocationLogs: false }, issues: { enabled: true } },
    assets: {
      // Only /api/* runs code. Everything else is a static file, which is free and unlimited.
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*"],
    },
    // How often one visitor can do these in a minute, so nobody can use up the free daily limit for everyone.
    env: {
      NEW_ROOMS: bindings.rateLimit({ namespace: "1001", simple: { limit: 10, period: 60 } }),
      CONNECTIONS: bindings.rateLimit({ namespace: "1002", simple: { limit: 120, period: 60 } }),
    },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
