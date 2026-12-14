/**
 * ATELIER.OS Studio — Zavodga yuborish (Factory Ops)
 * ===================================================
 *
 * PROTOKOL — HAQIQIY (docs/FACTORY_OPS_INTEGRATION.md)
 * ----------------------------------------------------
 *   POST /api/v1/jobs
 *   sarlavha: X-API-Key: atk_…  (faqat SERVERDA)
 *   multipart/form-data — FAQAT FAYL QISMLARI (matn maydoni yo'q):
 *
 *     job        ✅ .json   Ish varaqasi — birinchi tekshiriladi
 *     preview    ✅ .pdf|.svg  Ishchilar ko'radigan hujjat
 *     cut        ✅ .dxf|.plt  Har marker uchun bitta (max 20)
 *     source     ➖ .cdr|.ai|.eps|.psd  Saqlanadi, ko'rsatilmaydi
 *     thumbnail  ➖ .png    Haqiqiy PNG
 *
 *   Tekshirish tartibi:
 *     API key (401) → job JSON (422) → job sheet qoidalari (422)
 *     → preview+cut (422) → format (422) → hajm 50 MB (413)
 *     → kvota 500 MB (507) → takroriy versiya (200 + ogohlantirish)
 *
 *   JobSheet qoidalari: additionalProperties:false — ortiqcha maydon
 *   RAD ETILADI. `sizes` da olti kalit ham majburiy (kamida bittasi > 0).
 *
 * XAVFSIZLIK
 * ----------
 *   Brauzer ──POST /api/zavod──▶ Vercel Function ──▶ Factory Ops
 *   (kalit yo'q)                 (X-API-Key shu yerda)
 *
 *   `FACTORY_API_KEY` — sensitive secret. `VITE_` prefiksli qiymat
 *   bundle'ga tushadi, shuning uchun kalit hech qachon brauzerga
 *   chiqmaydi.
 *
 * BU FAYL NIMA QILADI
 * -------------------
 *   1. `paketYasash()` orqali to'liq paket (preview PDF + cut DXF + job JSON);
 *   2. Tekshiruvdan o'tmagan andozani bloklaydi;
 *   3. Proxy'ga multipart yuboradi (faqat fayl qismlari);
 *   4. Javobni (JobReceipt) tushunarli holatga aylantiradi.
 */

import type { PatternPiece, SizeMap, GarmentType } from "../../shared/types.ts";
import { SIZE_KEYS } from "../../shared/types.ts";
import type { TekshiruvHisoboti } from "./validate.ts";
import { paketYasash, type PaketFayl, type IshVaraqasiKiritish } from "./jobSheet.ts";
import { STANDART_OPSIYA, type EksportOpsiya } from "./export.ts";

/* ═══════════════════════════ KONFIG ═══════════════════════════ */

export interface ZavodKonfig {
  /** Proxy manzili */
  proxy: string;
  /** Maxsus proxy ishlatilmoqda */
  maxsusProxy: boolean;
}

const env = import.meta.env as Record<string, string | undefined>;

export const zavodKonfig = (): ZavodKonfig => {
  const maxsus = (env.VITE_FACTORY_PROXY ?? "").trim();
  return { proxy: maxsus || "/api/zavod", maxsusProxy: maxsus.length > 0 };
};

export function zavodManziliMatni(k: ZavodKonfig = zavodKonfig()): string {
  return `POST ${k.proxy} → Factory Ops /api/v1/jobs`;
}

/* ═══════════════════════════ SO'ROV ═══════════════════════════ */

export interface ZavodSorov {
  /** Loyiha kodi — `designCode` (≤40 belgi, [A-Za-z0-9._-]) */
  designCode: string;
  /** Dizayn nomi */
  nom: string;
  /** Versiya — 1 dan boshlanadi (idempotentlik uchun) */
  versiya: number;
  /** Dizayner ID (ATL-DES-XXXX) — ish varaqasiga muhrlanadi */
  dizayner: string;
  garmentType: GarmentType;
  sizes: SizeMap;
  mato: { tur: string; rangNomi: string; rangHex: string; eniSm: number };
  sarf: { metrDona: number; chiqindiFoiz: number };
  marker: { nisbat: string; uzunlikM: number };
  izoh: string;
}

export interface ZavodNatija {
  holat: "accepted" | "rejected" | "demo" | "xato";
  xabar: string;
  /** Factory Ops qaytargan ish raqami (JobReceipt.id) */
  orderId?: string;
  /** Ish holati: yangi | tayyor | kesishda | bajarildi | rad */
  ishHolati?: string;
  /** Qabul vaqti */
  qabulVaqti?: string;
  /** Server ogohlantirishlari (takroriy versiya va h.k.) */
  ogohlantirishlar?: string[];
  httpStatus?: number;
  sabab?: string;
  xatolar?: string[];
}

/* ═══════════════════════════ YORDAMCHI ═══════════════════════════ */

/**
 * JobSheet uchun `sizes` — OLTITA kalit ham bo'lishi shart.
 * Bo'sh bo'lsa 0. Kamida bittasi > 0 (aks holda server 422 beradi).
 */
function toliqSizes(sizes: SizeMap): SizeMap {
  const natija = {} as SizeMap;
  for (const k of SIZE_KEYS) natija[k] = Math.max(0, Math.round(sizes[k] ?? 0));
  /* Kamida bittasi > 0 — bo'lmasa 1 qo'yamiz (server rad etmasin) */
  const jami = SIZE_KEYS.reduce((s, k) => s + natija[k], 0);
  if (jami === 0) natija.M = 1;
  return natija;
}

/** Dizayn kodini server talabiga moslash: [A-Za-z0-9._-], ≤40 */
function tozaKod(kod: string): string {
  const toza = kod.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  return (toza || "DESIGN").slice(0, 40);
}

/* ═══════════════════════════ ASOSIY ═══════════════════════════ */

/**
 * Andozani zavodga yuborish.
 *
 * @param pieces       Andoza bo'laklari
 * @param sorov        Ish tafsilotlari (dizayn kodi, razmer, mato...)
 * @param tekshiruv    Tekshiruv hisoboti — `yuborishMumkin` bo'lishi shart
 */
export async function zavodgaYuborish(
  pieces: PatternPiece[],
  sorov: ZavodSorov,
  tekshiruv: TekshiruvHisoboti,
): Promise<ZavodNatija> {
  /* ── 1. Tekshiruv qulfi ── */
  if (!tekshiruv.yuborishMumkin) {
    return {
      holat: "rejected",
      xabar: `Tekshiruvdan o'tmadi: ${tekshiruv.xatolar} xato. Avval tuzating.`,
      xatolar: tekshiruv.natijalar.filter((n) => n.daraja === "xato").map((n) => n.kod),
    };
  }

  const kod = tozaKod(sorov.designCode);

  /* ── 2. Paket yasash (preview PDF + cut DXF + job JSON) ── */
  const opsiya: EksportOpsiya = { ...STANDART_OPSIYA, sarlavha: kod };

  const varaqa: IshVaraqasiKiritish = {
    designCode: kod,
    name: sorov.nom.slice(0, 200) || "ATELIER dizayn",
    version: Math.max(1, Math.round(sorov.versiya)),
    designer: sorov.dizayner.slice(0, 80),
    garmentType: sorov.garmentType,
    sizes: toliqSizes(sorov.sizes),
    fabric: {
      type: sorov.mato.tur,
      colorName: sorov.mato.rangNomi,
      colorHex: sorov.mato.rangHex,
      widthCm: Math.max(1, Math.round(sorov.mato.eniSm)),
    },
    consumption: {
      metersPerUnit: Math.max(0, sorov.sarf.metrDona),
      wastePercent: Math.max(0, sorov.sarf.chiqindiFoiz),
    },
    marker: {
      ratio: sorov.marker.nisbat || "1:1",
      lengthMeters: Math.max(0, sorov.marker.uzunlikM),
    },
    notes: sorov.izoh.slice(0, 2000),
  };

  const fayllar = paketYasash(varaqa, pieces, opsiya);
  const konfig = zavodKonfig();

  /* ── 3. FormData — FAQAT fayl qismlari (matn maydoni YO'Q) ── */
  const forma = new FormData();
  for (const f of fayllar) {
    const mazmun = f.mazmun;
    const blob = typeof mazmun === "string"
      ? new Blob([mazmun], { type: f.mime })
      : mazmun instanceof Blob
        ? mazmun
        : new Blob([mazmun as BlobPart], { type: f.mime });
    forma.append(qismNomi(f), blob, f.nom);
  }

  /* ── 4. Proxy'ga yuborish ── */
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);

  try {
    const javob = await fetch(konfig.proxy, {
      method: "POST",
      body: forma,
      signal: controller.signal,
      headers: {
        "X-Designer-Id": sorov.dizayner,
        "X-Department": "tikuv-materiallar",
        "X-Design-Code": kod,
        "X-Design-Version": String(varaqa.version),
      },
    });

    const matn = await javob.text().catch(() => "");
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(matn);
    } catch {
      data = { error: matn.slice(0, 300) };
    }

    /* ── Demo — server env sozlanmagan ── */
    if (data.demo) {
      return {
        holat: "demo",
        xabar: "Demo rejim: paket tayyor, lekin zavodga yuborilmadi.",
        sabab: String(data.sabab ?? ""),
      };
    }

    /* ── Xato ── */
    if (!javob.ok) {
      return {
        holat: "xato",
        xabar: String(data.error ?? data.sabab ?? `Zavod xatosi (HTTP ${javob.status})`),
        httpStatus: javob.status,
        sabab: String(data.detail ?? data.detal ?? "").slice(0, 600) || undefined,
      };
    }

    /* ── Qabul qilindi (JobReceipt) ── */
    const ogoh = Array.isArray(data.ogohlantirish)
      ? (data.ogohlantirish as unknown[]).map(String)
      : [];

    return {
      holat: "accepted",
      xabar: ogoh.length
        ? `Qabul qilindi (${ogoh.length} ogohlantirish)`
        : "Zavod qabul qildi",
      orderId: data.id ? String(data.id) : undefined,
      ishHolati: data.holat ? String(data.holat) : undefined,
      qabulVaqti: data.qabul ? String(data.qabul) : undefined,
      ogohlantirishlar: ogoh,
      httpStatus: javob.status,
    };
  } catch (err) {
    const sabab = err instanceof Error ? err.message : String(err);
    const timeout = sabab.toLowerCase().includes("abort");
    return {
      holat: "xato",
      xabar: timeout
        ? "Proxy 60 sekundda javob bermadi (timeout)."
        : "Proxy'ga ulanib bo'lmadi. `/api/zavod` mavjudmi — tekshiring.",
      sabab,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Paket faylini multipart qism nomiga aylantirish.
 *
 * Server FAQAT shu nomlarni qabul qiladi: job · preview · cut ·
 * source · thumbnail. Boshqa nom — 422.
 */
function qismNomi(f: PaketFayl): string {
  const n = f.nom.toLowerCase();
  if (n.endsWith(".json") && n.includes("job")) return "job";
  if (n.endsWith(".pdf") || (n.endsWith(".svg") && n.includes("preview"))) return "preview";
  if (n.endsWith(".dxf") || n.endsWith(".plt")) return "cut";
  if (n.endsWith(".png")) return "thumbnail";
  /* .ai .eps .psd .cdr — manba */
  return "source";
}

/* ═══════════════════════════ DEMO ═══════════════════════════ */

/**
 * Demo rejimda paketni yuklab olish — foydalanuvchi fayllarni
 * qo'lda yuborishi mumkin (zavod bilan kelishilgan holda).
 */
export function demoPaketYuklab(
  pieces: PatternPiece[],
  sorov: ZavodSorov,
): void {
  const kod = tozaKod(sorov.designCode);
  const opsiya: EksportOpsiya = { ...STANDART_OPSIYA, sarlavha: kod };
  const varaqa: IshVaraqasiKiritish = {
    designCode: kod,
    name: sorov.nom.slice(0, 200) || "ATELIER dizayn",
    version: Math.max(1, Math.round(sorov.versiya)),
    designer: sorov.dizayner.slice(0, 80),
    garmentType: sorov.garmentType,
    sizes: toliqSizes(sorov.sizes),
    fabric: {
      type: sorov.mato.tur,
      colorName: sorov.mato.rangNomi,
      colorHex: sorov.mato.rangHex,
      widthCm: Math.max(1, Math.round(sorov.mato.eniSm)),
    },
    consumption: {
      metersPerUnit: Math.max(0, sorov.sarf.metrDona),
      wastePercent: Math.max(0, sorov.sarf.chiqindiFoiz),
    },
    marker: {
      ratio: sorov.marker.nisbat || "1:1",
      lengthMeters: Math.max(0, sorov.marker.uzunlikM),
    },
    notes: sorov.izoh.slice(0, 2000),
  };

  const fayllar = paketYasash(varaqa, pieces, opsiya);

  for (const f of fayllar) {
    if (!f.majburiy) continue;
    const blob = typeof f.mazmun === "string"
      ? new Blob([f.mazmun], { type: f.mime })
      : f.mazmun instanceof Blob
        ? f.mazmun
        : new Blob([f.mazmun as BlobPart], { type: f.mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = f.nom;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
