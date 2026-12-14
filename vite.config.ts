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
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 6000,
    sourcemap: false,
    minify: "esbuild",
    target: "es2020",
  },
  server: {
    host: true,
    port: 5173,
    /* Arena sandbox preview domeni: {port}-{sandboxId}.e2b.app.
       Usiz Vite HTTP 403 "Blocked request" qaytaradi va preview ochilmaydi. */
    allowedHosts: [".e2b.app", ".vercel.app", "localhost"],
    /* Lokal ishlab chiqishda `/api/ish` ni Vercel Function'ga uzatamiz.
       Vercel'da bu qator ishlamaydi — u yerda `/api/ish.ts` o'zi
       Function bo'lib xizmat qiladi. Lokalda esa shu proxy orqali
       bir xil yo'l ishlatiladi, ya'ni kod ikki muhitda bir xil. */
    proxy: {
      "/api/ish": {
        target: process.env.ATELIER_API ?? "http://127.0.0.1:3999",
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
  },
});
