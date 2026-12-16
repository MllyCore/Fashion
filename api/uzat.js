/**
 * ATELIER.OS — Factory Ops proxy (server-side, Vercel Function)
 * =============================================================
 * POST /api/uzat  →  Factory Ops POST /api/v1/jobs
 *
 * API kaliti (FACTORY_API_KEY) faqat SERVERDA saqlanadi:
 *   · Vercel → Settings → Environment Variables (bundle'da ko'rinmaydi)
 *   · Lokal ishlab chiqishda .env (gitga kirmaydi)
 *
 * Xavfsizlik:
 *   · Faqat POST
 *   · Faqat ruxsat etilgan domenlardan (Origin tekshiruvi)
 *   · Maqsad qat'iy — foydalanuvchi URL kiritolmaydi (SSRF yo'q)
 *   · Kalit hech qachon brauzerga qaytmaydi
 */

const FACTORY = "https://osatelier-backend.vercel.app/api/v1/jobs";

const IZIN_MANBALAR = new Set([
  "https://osatelier.vercel.app",
  "https://atelier-os.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
]);

export default async function handler(req, res) {
  /* 1. Faqat POST */
  if (req.method !== "POST") {
    res.status(405).json({ error: "Faqat POST ruxsat etilgan" });
    return;
  }

  /* 2. Origin — faqat bizning ilovalarimizdan */
  const origin = req.headers.origin;
  if (origin && !IZIN_MANBALAR.has(origin)) {
    res.status(403).json({ error: "Ruxsat etilmagan manba" });
    return;
  }

  /* 3. Server kaliti */
  const kalit = process.env.FACTORY_API_KEY;
  if (!kalit) {
    res.status(500).json({ error: "Serverda FACTORY_API_KEY sozlanmagan (Vercel → Environment Variables)" });
    return;
  }

  /* 4. Tana (multipart) ni qabul qilish */
  const qismlar = [];
  for await (const qism of req) qismlar.push(qism);
  const tana = Buffer.concat(qismlar);
  if (!tana.length) {
    res.status(422).json({ error: "Bo'sh so'rov — fayllar yuborilmagan" });
    return;
  }

  /* 5. Factory Ops ga uzatish — kalit serverda qoladi */
  const sarlavhalar = {
    "X-API-Key": kalit,
    "Content-Type": req.headers["content-type"] || "application/octet-stream",
  };
  for (const h of ["x-designer-id", "x-department"]) {
    if (req.headers[h]) sarlavhalar[h] = req.headers[h];
  }

  try {
    const javob = await fetch(FACTORY, { method: "POST", body: tana, headers: sarlavhalar });
    const matn = await javob.text();
    res.status(javob.status);
    res.setHeader("Content-Type", javob.headers.get("content-type") || "application/json");
    res.send(matn);
  } catch (e) {
    res.status(502).json({ error: `Factory Ops ga ulanib bo'lmadi: ${e.message}` });
  }
}
