import { defineConfig } from "vite";
export default defineConfig({
  root: "apps/mobile",
  base: "./",
  build: { outDir: "../../dist", emptyOutDir: true, target: "es2022" },
  worker: { format: "es" },
});
