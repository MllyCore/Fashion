/**
 * ATELIER.OS — Zavod proxy (Vercel Serverless)
 * =============================================
 *
 * NEGA PROXY KERAK
 * ----------------
 * Zavod API kaliti (`FACTORY_API_KEY`) — **maxfiy**. Uni brauzerga
 * yuborib bo'lmaydi: `VITE_` prefiksli har qanday qiymat build vaqtida
 * JS bundle ichiga yoziladi va har kim ko'ra oladi.
 *
 * Shuning uchun zanjir shunday:
 *
 *   Brauzer ──POST /api/zavod──▶ Vercel Function ──▶ Zavod API
 *   (token yo'q)                 (kalit shu yerda)   (kalit bilan)
 *
 * Brauzer hech qachon kalitni ko'rmaydi.
 *
 * ENV (Vercel Dashboard → Environment Variables)
 * ----------------------------------------------
 *   FACTORY_URL        — zavod API manzili (majburiy)
 *   FACTORY_API_KEY    — maxfiy kalit (ixtiyoriy, Bearer sifatida)
 *   FACTORY_PATH       — qo'shimcha yo'l (default: /patterns/submit)
 *
 * Agar `FACTORY_URL` bo'sh bo'lsa — funksiya `{ demo: true }` qaytaradi
 * va UI demo rejimni ko'rsatadi. Ya'ni noto'g'ri konfiguratsiya
 * foydalanuvchini chalg'itmaydi.
 */

/* ─────────────────── Turlar ─────────────────── */

interface ZavodJavob {
  ok: boolean;
  demo?: boolean;
  sabab?: string;
  orderId?: string;
  message?: string;
  httpStatus?: number;
  detail?: string;
}

/* ─────────────────── Yordamchi ─────────────────── */

/** Env dan konfiguratsiya */
function konfiguratsiya() {
  const url = (process.env.FACTORY_URL ?? "").trim().replace(/\/+$/, "");
  const kalit = (process.env.FACTORY_API_KEY ?? "").trim();
  const yol = (process.env.FACTORY_PATH ?? "/patterns/submit").trim();
  return {
    url,
    kalit,
    yol: yol.startsWith("/") ? yol : `/${yol}`,
    bor: url.length > 0,
  };
}

/** JSON javob */
function javob(data: ZavodJavob, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/* ─────────────────── Handler ─────────────────── */

export default async function handler(request: Request): Promise<Response> {
  /* Faqat POST */
  if (request.method !== "POST") {
    return javob({ ok: false, sabab: "Faqat POST ruxsat etilgan" }, 405);
  }

  const k = konfiguratsiya();

  /* ── Env yo'q — demo ── */
  if (!k.bor) {
    return javob({
      ok: false,
      demo: true,
      sabab:
        "FACTORY_URL sozlanmagan. Vercel → Settings → Environment Variables ga qo'shing. " +
        "DXF fayl lokal yuklab olinadi — zavodga yuborilmadi.",
    });
  }

  /* ── FormData ni o'qish ── */
  let forma: FormData;
  try {
    forma = await request.formData();
  } catch {
    return javob({ ok: false, sabab: "So'rov form-data emas" }, 400);
  }

  const dxf = forma.get("dxf");
  if (!dxf) {
    return javob({ ok: false, sabab: "`dxf` fayl yo'q" }, 400);
  }

  /* ── Zavodga yuborish ── */
  const nazorat = new AbortController();
  const taymer = setTimeout(() => nazorat.abort(), 25000);

  try {
    const sarlavhalar: Record<string, string> = {};
    if (k.kalit) sarlavhalar.Authorization = `Bearer ${k.kalit}`;

    const javobZavod = await fetch(`${k.url}${k.yol}`, {
      method: "POST",
      body: forma,
      headers: sarlavhalar,
      signal: nazorat.signal,
    });

    if (!javobZavod.ok) {
      const matn = await javobZavod.text().catch(() => "");
      return javob({
        ok: false,
        sabab: `Zavod HTTP ${javobZavod.status}`,
        httpStatus: javobZavod.status,
        detail: matn.slice(0, 800),
      }, 502);
    }

    /* Zavod javobi — matn yoki JSON bo'lishi mumkin */
    const matn = await javobZavod.text().catch(() => "");
    let malumot: { orderId?: string; status?: string; message?: string } = {};
    try {
      malumot = JSON.parse(matn);
    } catch {
      malumot = { message: matn.slice(0, 300) };
    }

    return javob({
      ok: true,
      orderId: malumot.orderId,
      message: malumot.message ?? "Zavod qabul qildi",
      httpStatus: javobZavod.status,
    });
  } catch (xato) {
    const sabab = xato instanceof Error ? xato.message : String(xato);
    const timeout = sabab.toLowerCase().includes("abort");
    return javob({
      ok: false,
      sabab: timeout
        ? "Zavod 25 sekundda javob bermadi"
        : "Zavodga ulanib bo'lmadi",
      detail: sabab.slice(0, 300),
    }, 504);
  } finally {
    clearTimeout(taymer);
  }
}

/** Vercel Edge/Node runtime uchun konfiguratsiya */
export const config = { runtime: "edge" };
