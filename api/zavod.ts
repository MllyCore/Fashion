/**
 * ATELIER.OS — Zavod proxy (Vercel Function)
 * ==========================================
 *
 * MANZIL: `https://54-206-19-175.sslip.io/api/v1/jobs`
 * ------------------------------------------------
 * Factory Ops intake endpoint. `FACTORY_URL` env bilan almashtirish
 * mumkin, lekin **sozlanmasa ham ishlaydi** — quyidagi standart manzil.
 *
 * NEGA PROXY KERAK
 * ----------------
 * `FACTORY_API_KEY` (`atk_…`) — maxfiy. `VITE_` prefiksli qiymat build
 * vaqtida JS bundle ichiga yoziladi va har kim ko'ra oladi. Shuning uchun:
 *
 *   Brauzer ──POST /api/zavod──▶ Vercel Function ──X-API-Key──▶ Factory Ops
 *   (kalit yo'q)                 (kalit shu yerda)
 *
 * Brauzer kalitni hech qachon ko'rmaydi. Zavodda CORS ham yo'q —
 * shuning uchun brauzer to'g'ridan-to'g'ri yubora olmaydi.
 *
 * ⚠️ AUTENTIFIKATSIYA MAJBURIY
 * ---------------------------
 * Bu endpoint serverdagi kalit bilan **tashqi tizimga yozadi**.
 * `Authorization: Bearer <token>` bo'lmasa → 401.
 * `topshiriq.qabul` ruxsati bo'lmasa → 403.
 * Himoyasiz qolsa, istalgan odam zavodga soxta ish yuboradi.
 *
 * PROTOKOL (docs/FACTORY_OPS_INTEGRATION.md)
 * ------------------------------------------
 *   multipart/form-data — FAQAT fayl qismlari:
 *     job · preview · cut · source · thumbnail
 *   Tekshirish: API key (401) → job JSON (422) → job qoidalari (422)
 *   → preview+cut (422) → format (422) → hajm 50 MB (413)
 *   → kvota 500 MB (507) → takroriy versiya (200 + ogohlantirish)
 *
 * ENV
 * ---
 *   FACTORY_API_KEY   — majburiy (atk_…), faqat serverda
 *   FACTORY_URL       — ixtiyoriy, default https://54-206-19-175.sslip.io
 *   FACTORY_PATH      — ixtiyoriy, default /api/v1/jobs
 */

import { tokenTekshir } from "./_lib/auth.ts";
import { ruxsatBormi } from "../src/shared/ishlab.ts";

/* ─────────────────── Konfiguratsiya ─────────────────── */

const STANDART_URL = "https://54-206-19-175.sslip.io";
const STANDART_YOL = "/api/v1/jobs";

/** Server FAQAT shu qism nomlarini qabul qiladi */
const RUXSAT_ETILGAN = new Set(["job", "preview", "cut", "source", "thumbnail"]);

interface Konfig {
  url: string;
  yol: string;
  kalit: string;
  bor: boolean;
}

function konfiguratsiya(): Konfig {
  const url = ((process.env.FACTORY_URL ?? "") || STANDART_URL).trim().replace(/\/+$/, "");
  const yolRaw = ((process.env.FACTORY_PATH ?? "") || STANDART_YOL).trim();
  const kalit = (process.env.FACTORY_API_KEY ?? "").trim();
  return {
    url,
    yol: yolRaw.startsWith("/") ? yolRaw : `/${yolRaw}`,
    kalit,
    bor: kalit.length > 0,
  };
}

function javob(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

/* ─────────────────── Handler ─────────────────── */

/**
 * Zavodga yuborish — **qayta ishlatiladigan yadro**.
 *
 * `api/zavod.ts` ning o'z handleri shu funksiyani chaqiradi, va
 * `api/ish.ts` (topshiriq oqimi) ham shuni ishlatadi. Shu bilan
 * protokol mantiqi **bitta joyda** qoladi — ikki nusxa ajralib
 * ketmaydi.
 */
export async function zavodgaUzat(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return javob({ ok: false, error: "Faqat POST ruxsat etilgan" }, 405);
  }

  /* ── AUTENTIFIKATSIYA ──
     Bu endpoint serverdagi FACTORY_API_KEY bilan zavodga yozadi.
     Himoyasiz qolsa, istalgan tashqi odam zavodga soxta ish yuboradi:
     zavod buni HAQIQIY buyurtma deb qabul qiladi, kvota tugaydi,
     kuzatuvda barcha soxta ishlar bizning hisobimizda qoladi.

     Shuning uchun: imzolangan token + `topshiriq.qabul` ruxsati
     (ya'ni faqat topshiriqni qabul qiladigan rollar). */
  const auth = request.headers.get("authorization");
  const m = auth ? /^Bearer\s+(.+)$/i.exec(auth.trim()) : null;
  const s = m ? tokenTekshir(m[1]) : null;
  if (!s) {
    return javob(
      { ok: false, error: "Avtorizatsiya kerak — tizimga kiring", kod: "AUTH" },
      401,
    );
  }
  if (!ruxsatBormi(s.rol, "topshiriq.qabul")) {
    return javob(
      { ok: false, error: `Ruxsat yo'q (rol: ${s.rol})`, kod: "FORBIDDEN" },
      403,
    );
  }

  const k = konfiguratsiya();

  /* ── Kalit yo'q — demo ── */
  if (!k.bor) {
    return javob({
      ok: false,
      demo: true,
      sabab:
        "FACTORY_API_KEY sozlanmagan. Vercel → Settings → Environment Variables ga qo'shing. " +
        "Paket lokal yuklab olinadi — zavodga yuborilmadi.",
      manzil: `${k.url}${k.yol}`,
    });
  }

  /* ── FormData ni o'qish ── */
  let forma: FormData;
  try {
    forma = await request.formData();
  } catch {
    return javob({ ok: false, error: "So'rov form-data emas" }, 400);
  }

  /* ── Qismlarni filtrlash: faqat ruxsat etilgan fayllar ──
     Bu SSRF/noto'g'ri maydon yuborishning oldini oladi va
     server tomonidagi `additionalProperties:false` ni buzmaydi. */
  const yuboriladi = new FormData();
  let jami = 0;
  const nomlar: string[] = [];

  for (const [nom, qiymat] of forma.entries()) {
    if (typeof qiymat === "string") continue; // matn maydoni YO'Q
    if (!RUXSAT_ETILGAN.has(nom)) continue;
    yuboriladi.append(nom, qiymat, (qiymat as File).name || nom);
    jami += qiymat.size;
    nomlar.push(nom);
  }

  if (nomlar.length === 0) {
    return javob(
      { ok: false, error: "Fayl qismlari yo'q. Kerak: job, preview, cut" },
      400,
    );
  }

  /* Majburiy uchtasi */
  const yetishmaydi = ["job", "preview", "cut"].filter((n) => !nomlar.includes(n));
  if (yetishmaydi.length) {
    return javob(
      { ok: false, error: `Majburiy qismlar yetishmaydi: ${yetishmaydi.join(", ")}` },
      400,
    );
  }

  /* ── Zavodga yuborish ── */
  const nazorat = new AbortController();
  const taymer = setTimeout(() => nazorat.abort(), 45000);

  try {
    const sarlavhalar: Record<string, string> = {
      "X-API-Key": k.kalit,
      Accept: "application/json",
    };

    /* Dizayner va bo'lim — brauzerdan (ixtiyoriy) */
    const dizayner = request.headers.get("x-designer-id");
    const bolim = request.headers.get("x-department");
    if (dizayner) sarlavhalar["X-Designer-Id"] = dizayner.slice(0, 80);
    if (bolim) sarlavhalar["X-Department"] = bolim.slice(0, 60);

    const javobZavod = await fetch(`${k.url}${k.yol}`, {
      method: "POST",
      body: yuboriladi,
      headers: sarlavhalar,
      signal: nazorat.signal,
    });

    const matn = await javobZavod.text().catch(() => "");

    /* ── Xato ── */
    if (!javobZavod.ok) {
      return javob(
        {
          ok: false,
          error: `Factory Ops HTTP ${javobZavod.status}`,
          httpStatus: javobZavod.status,
          detail: matn.slice(0, 800),
          manzil: `${k.url}${k.yol}`,
        },
        javobZavod.status === 413 ? 413 : 502,
      );
    }

    /* ── Muvaffaqiyat — JobReceipt ── */
    let malumot: Record<string, unknown> = {};
    try {
      malumot = JSON.parse(matn);
    } catch {
      malumot = { xabar: matn.slice(0, 300) };
    }

    return javob({
      ok: true,
      id: malumot.id ?? null,
      holat: malumot.holat ?? "yangi",
      qabul: malumot.qabul ?? null,
      fayllar: malumot.files ?? [],
      ogohlantirish: malumot.ogohlantirish ?? [],
      httpStatus: javobZavod.status,
      manzil: `${k.url}${k.yol}`,
      yuborilganQismlar: nomlar,
      hajmBayt: jami,
    });
  } catch (xato) {
    const sabab = xato instanceof Error ? xato.message : String(xato);
    const timeout = sabab.toLowerCase().includes("abort");
    return javob(
      {
        ok: false,
        error: timeout
          ? "Factory Ops 45 sekundda javob bermadi"
          : "Factory Ops ga ulanib bo'lmadi",
        detail: sabab.slice(0, 300),
        manzil: `${k.url}${k.yol}`,
      },
      504,
    );
  } finally {
    clearTimeout(taymer);
  }
}

/** Node.js runtime — FormData va fetch to'liq qo'llab-quvvatlanadi */
export const config = { runtime: "nodejs" };

/** Vercel entry — `POST /api/zavod` (eski yo'l saqlanadi) */
export default async function handler(request: Request): Promise<Response> {
  return zavodgaUzat(request);
}
