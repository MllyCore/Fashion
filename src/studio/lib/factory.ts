/**
 * ATELIER.OS Studio — Zavodga yuborish
 * =====================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Andoza tayyor bo'lgach, uni **zavodga** yuborish kerak: DXF fayl +
 * o'lchov jadvali + chok grafi + tekshiruv hisoboti. Zavod bularni
 * olib, kesish va tikishni boshlaydi.
 *
 * MUHIM ARXITEKTURA QARORI
 * ------------------------
 * Zavod manzili **env dan** olinadi — kodga yozilmaydi. Sabablari:
 *   1. Turli fabrikalar — turli API;
 *   2. Test/prod muhiti ajratiladi;
 *   3. Mahfiy kalit kodda bo'lmasligi kerak.
 *
 * ENV O'ZGARUVCHILAR
 * ------------------
 *   FACTORY_URL       — zavod API manzili (serverda, bo'sh = demo)
 *   FACTORY_API_KEY   — maxfiy kalit (serverda, brauzerga chiqmaydi)
 *   FACTORY_PATH      — qo'shimcha yo'l (default: /patterns/submit)
 *
 * BO'SH BO'LSA
 * ------------
 * Demo rejim: tarmoqqa chiqmaydi, natija simulyatsiya qilinadi.
 * UI buni ANIQ ko'rsatadi — foydalanuvchi "yuborildi" deb
 * adashmasligi kerak.
 *
 * SO'ROV FORMATI
 * --------------
 * `multipart/form-data`:
 *   - `dxf`      — ASTM D6673 fayl (ilova)
 *   - `meta`     — JSON (razmer, bo'laklar, chok, POM)
 *   - `report`   — tekshiruv hisoboti (JSON)
 *
 * Javob:
 *   { orderId: string, status: "accepted", message?: string }
 *
 * Agar zavod boshqa format kutsa — `FactoryOynasi` dagi
 * `sozlama` bo'limida o'zgartirish mumkin (keyingi iteratsiya).
 */

import type { PatternPiece, SizeKey, SeamGraph, GarmentType } from "../../shared/types.ts";
import type { TekshiruvHisoboti } from "./validate.ts";
import { RAZMER_JADVALI } from "../../shared/types.ts";
import { dxfYasash, dxfStatistikasi } from "./dxf.ts";
import { andozaChokUzunligi } from "./seam.ts";

/* ═══════════════════════════ ENV ═══════════════════════════ */

/**
 * Zavod konfiguratsiyasi — env dan o'qiladi.
 *
 * MUHIM ARXITEKTURA QARORI: brauzer zavodga TO'G'RIDAN-TO'G'RI
 * murojaat qilmaydi. Sabab — xavfsizlik:
 *
 *   FACTORY_API_KEY — maxfiy kalit. Uni brauzerga yuborib bo'lmaydi,
 *   chunki `VITE_` prefiksli qiymat build vaqtida JS bundle ichiga
 *   yoziladi va har kim ko'ra oladi.
 *
 * Shuning uchun zanjir:
 *
 *   brauzer ──/api/zavod──▶ Vercel Function ──▶ zavod API
 *                            (kalit shu yerda)
 *
 * `api/zavod.ts` — proxy. Kalit faqat serverda.
 */
export interface ZavodKonfig {
  /** Proxy manzili — doim shu (nisbiy yo'l) */
  proxy: string;
  /** Foydalanuvchi boshqa proxy ishlatsinmi (VITE_FACTORY_PROXY) */
  maxsusProxy: boolean;
}

const env = import.meta.env as Record<string, string | undefined>;

export const zavodKonfig = (): ZavodKonfig => {
  const maxsus = (env.VITE_FACTORY_PROXY ?? "").trim();
  return {
    proxy: maxsus || "/api/zavod",
    maxsusProxy: maxsus.length > 0,
  };
};

/**
 * Manzilni ko'rsatish uchun matn.
 *
 * Biz `FACTORY_URL` ni bilmaymiz (u serverda), shuning uchun UI
 * «proxy orqali» deb ko'rsatadi. Demo/ulangan holat esa **javobdan**
 * aniqlanadi — birinchi yuborishda.
 */
export function zavodManziliMatni(k: ZavodKonfig = zavodKonfig()): string {
  return `POST ${k.proxy} → zavod (Vercel Function orqali)`;
}

/* ═══════════════════════════ SO'ROV ═══════════════════════════ */

export interface ZavodMeta {
  loyihaKodi: string;
  kiyimTuri: GarmentType;
  razmer: SizeKey;
  razmerJadvali: (typeof RAZMER_JADVALI)[SizeKey];
  bo_laklar: {
    id: string;
    nom: string;
    razmer?: string;
    kesishSoni?: number;
    mato?: string;
    chokPayi: number;
    nuqtalar: number;
    yuzaMm2: number;
  }[];
  chokUzunligiMm: number;
  notclar: number;
  yaratilgan: string;
  platforma: string;
  versiya: number;
}

export interface ZavodNatija {
  holat: "accepted" | "rejected" | "demo" | "xato";
  xabar: string;
  /** Zavod bergan buyurtma raqami */
  orderId?: string;
  /** Qaytarilgan HTTP status */
  httpStatus?: number;
  /** Demo rejimda yaratilgan fayl nomi */
  demoFayl?: string;
  /** Xato bo'lsa — sabab */
  sabab?: string;
  /** Tekshiruvdan o'tmagan bo'lsa — kodlar */
  xatolar?: string[];
}

/** Meta JSON yasash */
export function metaYasash(
  pieces: PatternPiece[],
  kiyimTuri: GarmentType,
  razmer: SizeKey,
  loyihaKodi: string,
): ZavodMeta {
  const korinadigan = pieces.filter((p) => !p.hidden);
  const stat = dxfStatistikasi(pieces);

  return {
    loyihaKodi,
    kiyimTuri,
    razmer,
    razmerJadvali: RAZMER_JADVALI[razmer],
    bo_laklar: korinadigan.map((p) => ({
      id: p.id,
      nom: p.label,
      razmer: p.size,
      kesishSoni: p.quantity,
      mato: p.fabric,
      chokPayi: p.seamAllowance,
      nuqtalar: p.anchors.length,
      yuzaMm2: Math.round(
        Math.abs(
          p.anchors.reduce((s, a, i) => {
            const b = p.anchors[(i + 1) % p.anchors.length];
            return s + (a.x * b.y - b.x * a.y);
          }, 0) / 2,
        ),
      ),
    })),
    chokUzunligiMm: Math.round(andozaChokUzunligi(pieces)),
    notclar: stat.notclar,
    yaratilgan: new Date().toISOString(),
    platforma: "ATELIER.OS Studio",
    versiya: 1,
  };
}

/* ═══════════════════════════ ZAVOD ═══════════════════════════ */

/**
 * Andozani zavodga yuborish.
 *
 * @param pieces      Bo'laklar (barcha, `hidden` ham — filtr ichkarida)
 * @param kiyimTuri   Kiyim turi
 * @param razmer      Razmer yorlig'i
 * @param loyihaKodi  Loyiha kodi (masalan `TF-ABC123`)
 * @param tekshiruv   Tekshiruv hisoboti (yuborishMumkin bo'lishi shart)
 * @param graf        Chok grafi (ixtiyoriy)
 */
export async function zavodgaYuborish(
  pieces: PatternPiece[],
  kiyimTuri: GarmentType,
  razmer: SizeKey,
  loyihaKodi: string,
  tekshiruv: TekshiruvHisoboti,
  graf?: SeamGraph,
): Promise<ZavodNatija> {
  /* ── 1. Tekshiruvdan o'tganini tekshirish ── */
  if (!tekshiruv.yuborishMumkin) {
    return {
      holat: "rejected",
      xabar: `Tekshiruvdan o'tmadi: ${tekshiruv.xatolar} xato. Avval tuzating.`,
      xatolar: tekshiruv.natijalar.filter((n) => n.daraja === "xato").map((n) => n.kod),
    };
  }

  const konfig = zavodKonfig();
  const meta = metaYasash(pieces, kiyimTuri, razmer, loyihaKodi);
  const dxf = dxfYasash(pieces, { graf });

  /* ── 2. Proxy orqali yuborish ──
     Brauzer hech qachon zavod kalitini ko'rmaydi — kalit Vercel
     Functions ichida (`api/zavod.ts`) qoladi. */
  const forma = new FormData();
  forma.append("dxf", new Blob([dxf], { type: "application/dxf" }), `${loyihaKodi}.dxf`);
  forma.append("meta", new Blob([JSON.stringify(meta, null, 2)], { type: "application/json" }), `${loyihaKodi}.json`);
  forma.append("report", new Blob([JSON.stringify(tekshiruv, null, 2)], { type: "application/json" }), `${loyihaKodi}-report.json`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);

  try {
    const javob = await fetch(konfig.proxy, {
      method: "POST",
      body: forma,
      signal: controller.signal,
    });

    const data = (await javob.json().catch(() => ({
      ok: false,
      sabab: `Proxy javobi o'qilmadi (HTTP ${javob.status})`,
    }))) as {
      ok?: boolean;
      demo?: boolean;
      sabab?: string;
      detail?: string;
      orderId?: string;
      message?: string;
      httpStatus?: number;
    };

    /* ── Demo — server env sozlanmagan ── */
    if (data.demo) {
      return {
        holat: "demo",
        xabar: "Demo rejim: DXF tayyor, lekin zavodga yuborilmadi.",
        sabab: data.sabab,
        demoFayl: `${loyihaKodi}.dxf`,
      };
    }

    /* ── Xato ── */
    if (!javob.ok || data.ok === false) {
      return {
        holat: "xato",
        xabar: data.sabab ?? `Zavod xatosi (HTTP ${javob.status})`,
        httpStatus: data.httpStatus ?? javob.status,
        sabab: data.detail,
      };
    }

    /* ── Qabul qilindi ── */
    return {
      holat: "accepted",
      xabar: data.message ?? "Zavod qabul qildi",
      orderId: data.orderId,
      httpStatus: data.httpStatus ?? javob.status,
    };
  } catch (err) {
    const sabab = err instanceof Error ? err.message : String(err);
    const timeout = sabab.toLowerCase().includes("abort");
    return {
      holat: "xato",
      xabar: timeout
        ? "Proxy 40 sekundda javob bermadi (timeout)."
        : "Proxy'ga ulanib bo'lmadi. `/api/zavod` mavjudmi — tekshiring.",
      sabab,
    };
  } finally {
    clearTimeout(timer);
  }
}

/* ═══════════════════════════ DEMO FAYL ═══════════════════════════ */

/**
 * Demo rejimda DXF faylni yuklab olish uchun.
 * (Foydalanuvchi hech bo'lmasa faylni qo'lda yuborishi mumkin.)
 */
export function demoDxfYuklab(
  pieces: PatternPiece[],
  loyihaKodi: string,
  graf?: SeamGraph,
): void {
  const dxf = dxfYasash(pieces, { graf });
  const blob = new Blob([dxf], { type: "application/dxf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${loyihaKodi}.dxf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
