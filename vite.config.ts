import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Vercel uchun — bitta HTML fayl, barcha assetlar inline
    outDir: "dist",
    // DIQQAT: vite-plugin-singlefile baribir barcha assetni HTML ichiga inline qiladi,
    // shuning uchun bu qiymat amalda natija bermaydi. Alohida /assets/* kerak bo'lsa —
    // avval viteSingleFile() ni olib tashlash lozim. HTML hajmi rasmlar sifatiga bog'liq.
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 6000,
    sourcemap: false,
    minify: "esbuild",
    target: "es2020",
  },
  server: {
    host: true,
    port: 5173,
    /* Preview sandbox proksisidan (https://<port>-<id>.e2b.app) ochilganda
       Vite host tekshiruvi 403 qaytarmasligi uchun. */
    allowedHosts: true,
  },
  preview: {
    port: 4173,
  },
});
