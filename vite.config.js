import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, so the site also works from a folder such as GitHub Pages.
  base: "./",
  build: {
    rolldownOptions: { input: ["index.html", "about.html"] },
    chunkSizeWarningLimit: 700,
  },
});
