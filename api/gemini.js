/**
 * ATELIER.OS — Gemini proxy (server-side, Vercel Function)
 * ========================================================
 * POST /api/gemini  →  Google Gemini (faqat matn yordamchisi)
 *
 * XAVFSIZLIK (qat'iy — audit.md ga mos):
 *   · API kaliti (GEMINI_API_KEY) faqat SERVERDA — bundle'da yo'q
 *   · Faqat MATN qabul qilinadi — fayl/rasm/geometriya YUBORILMAYDI
 *   · YUBORISHDAN OLDIN REDAKTLASH: dizayn kodlari, ID kartalar,
 *     email/telefonlar olib tashlanadi (matnOchir bir xil mantiq)
 *   · Faqat ruxsat etilgan domenlar (Origin allowlist)
 *   · Har bir so'rov audit jurnaliga tushadi (frontend tomonida)
 */

/* GEMINI_BASE_URL — ixtiyoriy: hackathon/gateway bo'lsa shu yerga yoziladi.
   Bo'sh bo'lsa — Google'ning rasmiy endpointi. */
const GEMINI_API = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const IZIN_MANBALAR = new Set([
  "https://osatelier.vercel.app",
  "https://atelier-os.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
]);

/** Redaktlash — tashqariga chiqishi mumkin bo'lgan maxfiy naqshlar olib tashlanadi */
function ochir(matn) {
  return String(matn)
    .slice(0, 2000)
    .replace(/\b[A-Z]{2,4}-[A-Z0-9]{3,8}\b/g, "[KOD]")        // dizayn kodlari
    .replace(/\bATL-DES-[A-Z0-9]+\b/gi, "[ID]")               // ID karta
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[EMAIL]")           // email
    .replace(/\+?\d[\d\s-]{7,14}\d/g, "[TELEFON]")            // telefon
    .replace(/\b\d{5,}\b/g, "[SON]");                          // katta sonlar (narx, buyurtma)
}

const TIZIM =
  "Sen ATELIER.OS yordamchisan — quyida tizim haqida bilimlar berilgan. "
  + "Javoblaring o'zbek tilida, qisqa va aniq bo'lsin. Foydalanuvchi ma'lumotlari "
  + "(kodlar, ismlar, fayllar) yashirilgan — ular haqida so'ralsa, umumiy javob ber.\n\n"
  + "ATELIER.OS — kiyim lekalo dizayni va ishlab chiqarishga topshirish platformasi. Oqim: Studio (lekalo CAD) → ish paketi (preview PDF + cut DXF + ish varaqasi JSON) → Factory Ops (tasdiq → plotter). Tushunchalar: chok paylayi (seam allowance, mm), notch (tikuv nishoni), marker (mato rulosidagi joylashuv, nisbat 1:2:3:1:1), chiqindi normasi 8%. Fayllar: preview PDF (majburiy), cut DXF R12 (majburiy, CUT/SEAM/NOTCH/TEXT qatlamlari), job.json (designCode/name/version/designer/garmentType/sizes/fabric/consumption/marker/notes/files). ID karta: dizaynerlar ATL-DES-XXXX bilan yuborishlarini muhrlaydi. AI: sifat tahlili (ball 0-100), ML sarf/tannarx bashorati, buyruq yordamchisi (lokal). Xavfsizlik: kalitlar serverda, maxfiy ma'lumot AI orqali chiqmaydi. Platforma: Bosh sahifa (bulut loyihalar), Workspace (qabul), Akademiya, Profil, PWA.";;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Faqat POST ruxsat etilgan" });
    return;
  }
  const origin = req.headers.origin;
  if (origin && !IZIN_MANBALAR.has(origin)) {
    res.status(403).json({ error: "Ruxsat etilmagan manba" });
    return;
  }
  const kalit = process.env.GEMINI_API_KEY;
  if (!kalit) {
    res.status(503).json({ error: "Gemini ulanmagan (serverda GEMINI_API_KEY sozlanmagan)" });
    return;
  }

  let matn = "";
  try {
    const tana = [];
    for await (const q of req) tana.push(q);
    const data = JSON.parse(Buffer.concat(tana).toString("utf8") || "{}");
    matn = ochir(data.matn || "");
  } catch {
    res.status(422).json({ error: "So'rov JSON emas" });
    return;
  }
  if (!matn.trim()) {
    res.status(422).json({ error: "Bo'sh matn" });
    return;
  }

  try {
    const javob = await fetch(
      `${GEMINI_API}/${MODEL}:generateContent?key=${encodeURIComponent(kalit)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: TIZIM }] },
          contents: [{ role: "user", parts: [{ text: matn }] }],
          generationConfig: { maxOutputTokens: 400, temperature: 0.4 },
        }),
      },
    );
    if (!javob.ok) {
      const t = await javob.text();
      res.status(502).json({ error: `Gemini xatosi: ${javob.status}`, tafsilot: t.slice(0, 200) });
      return;
    }
    const data = await javob.json();
    const javobMatni = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("")?.trim() ?? "";
    res.status(200).json({ javob: javobMatni || "Javob bo'sh keldi", manba: "gemini" });
  } catch (e) {
    res.status(502).json({ error: `Gemini ga ulanib bo'lmadi: ${e.message}` });
  }
}
