import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Lokal dev: /api/uzat → Factory Ops (server tomonida kalit bilan).
 * Vercel Function (api/uzat.js) bilan bir xil mantiq — kalit .env da.
 */
function factoryProxy(mode: string): Plugin {
  const env = loadEnv(mode, __dirname, "");
  return {
    name: "factory-proxy",
    configureServer(server) {
      server.middlewares.use("/api/uzat", (req, res, next) => {
        if (req.method !== "POST") return next();
        const kalit = env.FACTORY_API_KEY || env.VITE_PRODUCTION_TOKEN || "";
        if (!kalit) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: ".env da FACTORY_API_KEY sozlanmagan" }));
          return;
        }
        const qismlar: Buffer[] = [];
        req.on("data", (q) => qismlar.push(q));
        req.on("end", async () => {
          try {
            const sarlavhalar: Record<string, string> = {
              "X-API-Key": kalit,
              "Content-Type": String(req.headers["content-type"] || "application/octet-stream"),
            };
            for (const h of ["x-designer-id", "x-department"]) {
              if (req.headers[h]) sarlavhalar[h] = String(req.headers[h]);
            }
            const javob = await fetch("https://54-206-19-175.sslip.io/api/v1/jobs", {
              method: "POST",
              body: Buffer.concat(qismlar),
              headers: sarlavhalar,
            });
            const matn = await javob.text();
            res.statusCode = javob.status;
            res.setHeader("Content-Type", javob.headers.get("content-type") || "application/json");
            res.end(matn);
          } catch (e) {
            res.statusCode = 502;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: `Factory Ops ga ulanib bo'lmadi: ${(e as Error).message}` }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), viteSingleFile(), factoryProxy(mode)],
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
    /* Preview sandbox proksisidan (https://<port>-<id>.e2b.app) ochilganda
       Vite host tekshiruvi 403 qaytarmasligi uchun. */
    allowedHosts: true,
  },
  preview: {
    port: 4173,
  },
}));
