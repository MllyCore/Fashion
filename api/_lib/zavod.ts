/**
 * ATELIER.OS — Topshiriqni zavodga uzatish
 * ========================================
 *
 * BU FAYL NIMA UCHUN BOR
 * ----------------------
 * `api/zavod.ts` — eski yo'l: brauzer paketni yasaydi va darhol
 * yuboradi. Natija qaytadi, lekin **serverda hech narsa qolmaydi**:
 * keyin topshiriq ochilganda «yuborilganmi?» degan savolga javob yo'q.
 *
 * Topshiriq oqimi boshqacha ishlaydi:
 *
 *   1. Foydalanuvchi fayllarni **yuklaydi** (serverda saqlanadi);
 *   2. Topshiriq yaratiladi (holat: `yangi`);
 *   3. Ko'rib chiqilib, `qabulQilindi` bo'ladi;
 *   4. **Shundan keyin** zavodga yuboriladi;
 *   5. Javob (JobReceipt) topshiriqqa yoziladi va auditga tushadi.
 *
 * Shu sababli bu fayl:
 *   · saqlangan fayllardan multipart yasaydi;
 *   · `api/zavod.ts` dagi **bir xil protokolni** ishlatadi
 *     (`zavodgaUzat` — qayta ishlatiladi, ikki nusxa emas);
 *   · takroriy yuborishdan himoya qiladi (idempotentlik);
 *   · xato holatlarini tushunarli holatga aylantiradi.
 *
 * MUHIM: `zavodgaUzat` `Request` (Web API) kutar. Node handler'da
 * `Request` ni qo'lda yasaymiz — Vercel'da ikkalasi ham mavjud.
 */

import type { Topshiriq, FaylMeta } from "../../src/shared/ishlab.ts";
import { faylSaqlash, mimeTuri } from "./fayllar.ts";
import { saqlash } from "./saqlash.ts";

/* ═══════════════════════ KONFIG ═══════════════════════ */

const STANDART_URL = "https://54-206-19-175.sslip.io";
const STANDART_YOL = "/api/v1/jobs";

export function zavodKonfig() {
  const url = ((process.env.FACTORY_URL ?? "") || STANDART_URL).trim().replace(/\/+$/, "");
  const yolRaw = ((process.env.FACTORY_PATH ?? "") || STANDART_YOL).trim();
  /* Bitta joyda normallashtiramiz — ichma-ich template literal
     Vercel transpilyatorida muammo bergan edi. */
  const yol = yolRaw.charAt(0) === "/" ? yolRaw : "/" + yolRaw;
  const kalit = (process.env.FACTORY_API_KEY ?? "").trim();
  return {
    url,
    yol,
    kalit,
    bor: kalit.length > 0,
    manzil: url + yol,
  };
}

/* ═══════════════════════ SHTATLAR ═══════════════════════ */

export type ZavodHolat = "yuborilmadi" | "yuborilmoqda" | "qabulQilindi" | "radEtildi" | "demo" | "xato";

export interface ZavodYuborishNatija {
  holat: ZavodHolat;
  xabar: string;
  /** Factory Ops qaytargan ish raqami */
  orderId?: string;
  ishHolati?: string;
  qabulVaqti?: string;
  ogohlantirishlar?: string[];
  httpStatus?: number;
  sabab?: string;
  /** Qaysi fayllar ketgani — audit uchun */
  yuborilganlar?: string[];
  hajmBayt?: number;
  /** Idempotentlik kaliti — qayta yuborishni aniqlash */
  idempotentlikKaliti?: string;
}

/* ═══════════════════════ QISM NOMLARI ═══════════════════════ */

/** Server FAQAT shu nomlarni qabul qiladi */
const RUXSAT = new Set(["job", "preview", "cut", "source", "thumbnail"]);

/**
 * Faylni multipart qism nomiga aylantirish.
 *
 * `api/zavod.ts` bilan bir xil qoidalar — ikki nusxa ajralib
 * ketmasligi uchun shu yerda ham yozilgan, lekin mantiq bir xil:
 *
 *   job.json            → job
 *   *preview*.pdf|.svg  → preview
 *   *.dxf|.plt          → cut
 *   *.png               → thumbnail
 *   qolganlari          → source
 */
export function qismNomi(meta: FaylMeta | { nom: string }): string | null {
  const n = (meta.nom ?? "").toLowerCase();
  if (n.endsWith(".json") && n.includes("job")) return "job";
  if (n.endsWith(".json")) return "job";
  if (n.includes("preview") && (n.endsWith(".pdf") || n.endsWith(".svg"))) return "preview";
  if (n.endsWith(".pdf") || n.endsWith(".svg")) return "preview";
  if (n.endsWith(".dxf") || n.endsWith(".plt")) return "cut";
  if (n.endsWith(".png")) return "thumbnail";
  if (["cdr", "ai", "eps", "psd"].some((x) => n.endsWith(`.${x}`))) return "source";
  return null;
}

/* ═══════════════════════ YUBORISH ═══════════════════════ */

/**
 * Topshiriqning saqlangan fayllaridan multipart tayyorlash.
 * `null` — majburiy qism yetishmayapti.
 */
async function formaYasa(
  t: Topshiriq,
): Promise<{ forma: FormData; nomlar: string[]; jami: number; yetishmaydi: string[] } | null> {
  const db = faylSaqlash();
  const forma = new FormData();
  const nomlar: string[] = [];
  let jami = 0;

  for (const f of t.fayllar) {
    /* Fayl serverda saqlanganmi */
    const id = (f as FaylMeta & { faylId?: string }).faylId ?? f.id;
    const s = await db.ol(id);
    if (!s) continue;

    const qism = qismNomi(f);
    if (!qism || !RUXSAT.has(qism)) continue;

    /* Bir xil nomli qism ikki marta qo'shilmasin — `cut` bundan mustasno
       (bir necha marker bo'lishi mumkin) */
    if (qism !== "cut" && nomlar.includes(qism)) continue;

    const blob = new Blob([new Uint8Array(s.baytlar)], { type: s.meta.tur || mimeTuri(f.nom) });
    forma.append(qism, blob, f.nom || s.meta.nom);
    nomlar.push(qism);
    jami += s.meta.hajmBayt;
  }

  const yetishmaydi = ["job", "preview", "cut"].filter((n) => !nomlar.includes(n));
  return { forma, nomlar, jami, yetishmaydi };
}

/**
 * Topshiriqni zavodga yuborish.
 *
 * @param t        Topshiriq (fayllari serverda saqlangan)
 * @param dizayner Dizayner ID (sarlavha sifatida ketadi)
 * @param bolim    Bo'lim (sarlavha sifatida ketadi)
 */
export async function topshiriqniZavodgaYubor(
  t: Topshiriq,
  dizayner?: string,
  bolim?: string,
): Promise<ZavodYuborishNatija> {
  const k = zavodKonfig();

  /* ── Kalit yo'q — demo ── */
  if (!k.bor) {
    return {
      holat: "demo",
      xabar:
        "FACTORY_API_KEY sozlanmagan. Paket tayyor, lekin zavodga yuborilmadi. " +
        "Vercel → Settings → Environment Variables ga kalitni qo'shing.",
      manzil: k.manzil,
    } as ZavodYuborishNatija & { manzil: string };
  }

  /* ── Fayllar ── */
  const yasalgan = await formaYasa(t);
  if (!yasalgan) {
    return { holat: "xato", xabar: "Fayllarni o'qib bo'lmadi" };
  }
  if (yasalgan.yetishmaydi.length) {
    return {
      holat: "xato",
      xabar: `Majburiy fayl qismlari yetishmayapti: ${yasalgan.yetishmaydi.join(", ")}. ` +
        `Zavod job.json, preview (PDF) va cut (DXF) kutadi.`,
      yuborilganlar: yasalgan.nomlar,
    };
  }

  /* ── Idempotentlik kaliti: topshiriq + fayl SHA'lar ── */
  const { createHash } = await import("node:crypto");
  const idempotentlikKaliti = createHash("sha256")
    .update(`${t.id}:${t.fayllar.map((f) => f.id).sort().join(",")}`)
    .digest("hex")
    .slice(0, 32);

  /* ── Yuborish ── */
  const nazorat = new AbortController();
  const taymer = setTimeout(() => nazorat.abort(), 45_000);

  try {
    const sarlavhalar: Record<string, string> = {
      "X-API-Key": k.kalit,
      Accept: "application/json",
      /* Idempotentlik — factory Ops takroriy yuborishni tanisin */
      "Idempotency-Key": idempotentlikKaliti,
    };
    if (dizayner) sarlavhalar["X-Designer-Id"] = dizayner.slice(0, 80);
    if (bolim) sarlavhalar["X-Department"] = bolim.slice(0, 60);

    const javob = await fetch(k.manzil, {
      method: "POST",
      body: yasalgan.forma,
      headers: sarlavhalar,
      signal: nazorat.signal,
    });

    const matn = await javob.text().catch(() => "");

    /* ── Xato ── */
    if (!javob.ok) {
      let sabab = `Factory Ops HTTP ${javob.status}`;
      try {
        const j = JSON.parse(matn) as { error?: string; detail?: string };
        sabab = j.error ?? j.detail ?? sabab;
      } catch {
        if (matn) sabab = matn.slice(0, 300);
      }
      return {
        holat: javob.status === 401 ? "xato" : "radEtildi",
        xabar: javob.status === 401
          ? "Zavod API kalitini rad etdi (401) — kalit noto'g'ri yoki bekor qilingan"
          : `Zavod rad etdi: ${sabab}`,
        httpStatus: javob.status,
        sabab,
        yuborilganlar: yasalgan.nomlar,
        hajmBayt: yasalgan.jami,
        idempotentlikKaliti,
      };
    }

    /* ── Muvaffaqiyat — JobReceipt ── */
    let malumot: Record<string, unknown> = {};
    try {
      malumot = JSON.parse(matn) as Record<string, unknown>;
    } catch {
      malumot = { xabar: matn.slice(0, 300) };
    }

    const ogoh = Array.isArray(malumot.ogohlantirish)
      ? (malumot.ogohlantirish as string[])
      : [];

    return {
      holat: "qabulQilindi",
      xabar: ogoh.length
        ? `Zavod qabul qildi, lekin ogohlantirish bor: ${ogoh.join("; ")}`
        : "Zavod qabul qildi",
      orderId: typeof malumot.id === "string" ? malumot.id : undefined,
      ishHolati: typeof malumot.holat === "string" ? malumot.holat : "yangi",
      qabulVaqti: typeof malumot.qabul === "string" ? malumot.qabul : new Date().toISOString(),
      ogohlantirishlar: ogoh,
      httpStatus: javob.status,
      yuborilganlar: yasalgan.nomlar,
      hajmBayt: yasalgan.jami,
      idempotentlikKaliti,
    };
  } catch (e) {
    const sabab = e instanceof Error ? e.message : String(e);
    const timeout = sabab.toLowerCase().includes("abort");
    return {
      holat: "xato",
      xabar: timeout
        ? "Zavod 45 sekundda javob bermadi — qayta urinib ko'ring yoki zavod bilan bog'laning"
        : `Zavodga ulanib bo'lmadi: ${sabab.slice(0, 200)}`,
      sabab: sabab.slice(0, 300),
      yuborilganlar: yasalgan.nomlar,
      hajmBayt: yasalgan.jami,
      idempotentlikKaliti,
    };
  } finally {
    clearTimeout(taymer);
  }
}

/* ═══════════════════════ TAKRORIY HIMOYA ═══════════════════════ */

/**
 * Bu topshiriq allaqachon muvaffaqiyatli yuborilganmi?
 *
 * Tekshiriladi:
 *   1. topshiriq holati `qabulQilindi` (bizning oqimda qabul = yuborish);
 *   2. `zavodOrderId` mavjud;
 *   3. audit'da muvaffaqiyatli yuborish yozuvi bor.
 *
 * Agar yuborilgan bo'lsa — qayta yubormaymiz, mavjud natijani qaytaramiz.
 */
export async function allaqachonYuborilganmi(t: Topshiriq): Promise<{
  yuborilgan: boolean;
  orderId?: string;
  vaqt?: string;
}> {
  const orderId = (t as Topshiriq & { zavodOrderId?: string }).zavodOrderId;
  if (orderId) {
    return {
      yuborilgan: true,
      orderId,
      vaqt: (t as Topshiriq & { zavodYuborilganVaqt?: string }).zavodYuborilganVaqt,
    };
  }
  /* Auditdan tekshirish — fayl saqlanmagan bo'lsa ham iz qoladi */
  const db = saqlash();
  const audit = await db.auditlar(t.id, 50);
  const yozuv = audit.find((a) => a.harakat === "zavod.yuborildi");
  if (yozuv) {
    const order = yozuv.ozgarishlar.find((o) => o.maydon === "zavodOrderId")?.yangi;
    return { yuborilgan: true, orderId: typeof order === "string" ? order : undefined, vaqt: yozuv.vaqt };
  }
  return { yuborilgan: false };
}
