import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), cloudflare()],
  // The About and Privacy pages are plain HTML, so search engines and AI tools can read them without running the app.
  environments: { client: { build: { rolldownOptions: { input: ["index.html", "about.html", "privacy.html"] } } } },
});
