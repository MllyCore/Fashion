/**
 * Vercel Function'ni mahalliy Node serverda ishga tushirish — API sinovi uchun
 *
 * Vercel `req.body` ni o'zi parse qilib beradi, lekin lokal Node
 * server'da biz o'zimiz qilamiz. FARQ muhim:
 *
 *   · `application/json`  → body ob'ektga aylanadi
 *   · `multipart/*`       → TEGILMAYDI (oqim handler'ga qoladi),
 *                            `req.body` = null
 *   · boshqa              → xom matn
 *
 * Avval barcha POST'ni JSON deb o'qish qilinardi — fayl yuklashda
 * baytlar yo'qolib, «file qismi yo'q» xatosi chiqardi.
 */
import http from "node:http";
import handler from "../api/ish.ts";

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  const query = {};
  for (const [k, v] of u.searchParams) query[k] = v;
  req.query = query;

  const ct = (req.headers["content-type"] ?? "").toLowerCase();
  const multipart = ct.startsWith("multipart/");

  if (!multipart && (req.method === "POST" || req.method === "PATCH" || req.method === "PUT")) {
    const bolaklar = [];
    for await (const b of req) bolaklar.push(b);
    const matn = Buffer.concat(bolaklar).toString("utf8");
    if (ct.includes("application/json")) {
      try { req.body = matn ? JSON.parse(matn) : {}; } catch { req.body = {}; }
    } else {
      req.body = matn || undefined;
    }
  } else if (multipart) {
    /* Oqim handler'ga qoladi — `api/ish.ts` o'zi o'qiydi */
    req.body = null;
  }

  res.setHeader = res.setHeader.bind(res);
  try {
    await handler(req, res);
  } catch (e) {
    console.error("SERVER XATO:", e);
    if (!res.headersSent) { res.statusCode = 500; res.end(JSON.stringify({ ok:false, xato: String(e) })); }
  }
});

const PORT = Number(process.env.PORT ?? 3999);
server.listen(PORT, "0.0.0.0", () => console.log(`ATELIER API: http://0.0.0.0:${PORT}/api/ish`));
