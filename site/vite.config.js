import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // relative base so the built site works at any URL depth
  // (root domain, GitHub Pages project path, etc.)
  base: "./",
  plugins: [react()],
});
