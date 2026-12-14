import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Lokal dev: /api/uzat → Factory Ops, /api/gemini → Gemini.
 * Vercel Functionlar (api/uzat.js, api/gemini.js) bilan bir xil mantiq —
 * kalitlar .env da (gitga kirmaydi).
 */
function aiProxy(mode: string): Plugin {
  const env = loadEnv(mode, __dirname, "");

  const tananiOqi = (req: import("http").IncomingMessage): Promise<Buffer> =>
    new Promise((resolve) => {
      const qismlar: Buffer[] = [];
      req.on("data", (q) => qismlar.push(q));
      req.on("end", () => resolve(Buffer.concat(qismlar)));
    });

  return {
    name: "ai-proxy",
    configureServer(server) {
      /* ── Factory Ops uzatish ── */
      server.middlewares.use("/api/uzat", (req, res, next) => {
        if (req.method !== "POST") return next();
        const kalit = env.FACTORY_API_KEY || "";
        if (!kalit) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: ".env da FACTORY_API_KEY sozlanmagan" }));
          return;
        }
        tananiOqi(req).then(async (tana) => {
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
              body: new Uint8Array(tana),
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

      /* ── Gemini (faqat matn + redaktlash) ── */
      server.middlewares.use("/api/gemini", (req, res, next) => {
        if (req.method !== "POST") return next();
        const kalit = env.GEMINI_API_KEY || "";
        if (!kalit) {
          res.statusCode = 503;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Gemini ulanmagan (.env: GEMINI_API_KEY)" }));
          return;
        }
        tananiOqi(req).then(async (tana) => {
          try {
            const data = JSON.parse(tana.toString("utf8") || "{}");
            /* Redaktlash — bir xil mantiq (api/gemini.js bilan) */
            const ochir = (m: unknown) => String(m ?? "")
              .slice(0, 2000)
              .replace(/\b[A-Z]{2,4}-[A-Z0-9]{3,8}\b/g, "[KOD]")
              .replace(/\bATL-DES-[A-Z0-9]+\b/gi, "[ID]")
              .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[EMAIL]")
              .replace(/\+?\d[\d\s-]{7,14}\d/g, "[TELEFON]")
              .replace(/\b\d{5,}\b/g, "[SON]");
            const matn = ochir(data.matn).trim();
            if (!matn) {
              res.statusCode = 422;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: "Bo'sh matn" }));
              return;
            }
            const model = env.GEMINI_MODEL || "gemini-2.5-flash";
            const base = env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/models";
            const javob = await fetch(
              `${base}/${model}:generateContent?key=${encodeURIComponent(kalit)}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  systemInstruction: {
                    parts: [{ text: "Sen ATELIER.OS yordamchisan — quyida tizim bilimlari. Javoblar o'zbek tilida, qisqa va aniq.\n\nATELIER.OS — kiyim lekalo dizayni va ishlab chiqarishga topshirish platformasi. Oqim: Studio (lekalo CAD) → ish paketi (preview PDF + cut DXF + ish varaqasi JSON) → Factory Ops (tasdiq → plotter). Tushunchalar: chok paylayi (seam allowance, mm), notch (tikuv nishoni), marker (mato rulosidagi joylashuv, nisbat 1:2:3:1:1), chiqindi normasi 8%. Fayllar: preview PDF (majburiy), cut DXF R12 (majburiy, CUT/SEAM/NOTCH/TEXT qatlamlari), job.json (designCode/name/version/designer/garmentType/sizes/fabric/consumption/marker/notes/files). ID karta: dizaynerlar ATL-DES-XXXX bilan yuborishlarini muhrlaydi. AI: sifat tahlili (ball 0-100), ML sarf/tannarx bashorati, buyruq yordamchisi (lokal). Xavfsizlik: kalitlar serverda, maxfiy ma'lumot AI orqali chiqmaydi. Platforma: Bosh sahifa (bulut loyihalar), Workspace (qabul), Akademiya, Profil, PWA." }],
                  },
                  contents: [{ role: "user", parts: [{ text: matn }] }],
                  generationConfig: { maxOutputTokens: 400, temperature: 0.4 },
                }),
              },
            );
            const javobMatn = await javob.text();
            res.statusCode = javob.status;
            res.setHeader("Content-Type", "application/json");
            if (javob.ok) {
              const j = JSON.parse(javobMatn);
              const matn2 = j?.candidates?.[0]?.content?.parts?.map((p: { text: string }) => p.text).join("")?.trim() ?? "";
              res.end(JSON.stringify({ javob: matn2 || "Javob bo'sh keldi", manba: "gemini" }));
            } else {
              res.end(javobMatn);
            }
          } catch (e) {
            res.statusCode = 502;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: `Gemini ga ulanib bo'lmadi: ${(e as Error).message}` }));
          }
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), viteSingleFile(), aiProxy(mode)],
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
