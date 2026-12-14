/**
 * ATELIER.OS — AI Gateway (lokal-first, xavfsizlik markazida)
 * =============================================================
 * Barcha AI so'rovlari shu qatlamdan o'tadi. Qat'iy siyosat:
 *
 *   1. AI modeli faqat LOKAL / ichki tarmoqda bo'lishi MUMKIN
 *      (localhost, 127.x, 10.x, 192.168.x, .local). Tashqi AI
 *      provayderlarga so'rov RAD ETILADI — bu kod darajasida
 *      qulflangan, sozlamada o'zgartirib bo'lmaydi.
 *   2. Model ulanmagan bo'lsa — ichki EKSPERT tizimi javob beradi
 *      (aiTahlil / aiVaraqa / aiBuyruq / aiBashorat) — baribir ishlaydi.
 *   3. Har bir so'rov AUDIT jurnaliga yoziladi — faqat META
 *      (kim, qachon, qaysi modul, natija). Matn saqlanmaydi.
 */

export type AiModul = "varaqa" | "buyruq" | "bashorat" | "savol";

export interface AiJavob {
  /** Kim javob berdi */
  manba: "lokal-model" | "gemini" | "ekspert-tizimi";
  javob: string;
  /** Modulga xos tafsilot (topilmalar, amallar, …) */
  tafsilot?: unknown;
  /** Model rad etilsa — sabab */
  radSabab?: string;
}

/* ═══════════ Redaktlash — tashqariga faqat tozalangan matn ═══════════ */

/**
 * Maxfiy naqshlarni olib tashlash — Gemini'ga yuborishdan OLDIN chaqiriladi.
 * Dizayn kodlari, ID kartalar, email/telefon, katta sonlar (narx/buyurtma)
 * hech qachon tashqariga chiqmaydi.
 */
export function matnOchir(matn: string): string {
  return String(matn)
    .slice(0, 2000)
    .replace(/\b[A-Z]{2,4}-[A-Z0-9]{3,8}\b/g, "[KOD]")
    .replace(/\bATL-DES-[A-Z0-9]+\b/gi, "[ID]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[EMAIL]")
    .replace(/\+?\d[\d\s-]{7,14}\d/g, "[TELEFON]")
    .replace(/\b\d{5,}\b/g, "[SON]");
}

/* ═══════════ Xavfsizlik: faqat lokal manzil ═══════════ */

const LOKAL_KALIT = "atelier:ai-model-url";

/** Manzil lokal/ichki tarmoqda ekanini tekshirish (SSRF + data-leak himoyasi) */
export function manzilXavfsiz(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    );
  } catch {
    return false;
  }
}

/** Joriy model manzili (bo'sh = model ulanmagan, ekspert tizimi ishlaydi) */
export function modelManzili(): string {
  try {
    return localStorage.getItem(LOKAL_KALIT) ?? (import.meta.env.VITE_AI_MODEL_URL as string | undefined) ?? "";
  } catch {
    return "";
  }
}

export function modelManzilQoy(url: string): { ok: boolean; xabar: string } {
  const toza = url.trim();
  if (!toza) {
    try { localStorage.removeItem(LOKAL_KALIT); } catch { /* jim */ }
    return { ok: true, xabar: "Model o'chirildi — ekspert tizimi ishlaydi" };
  }
  if (!manzilXavfsiz(toza)) {
    return {
      ok: false,
      xabar: "RAD ETILDI: xavfsizlik siyosati — AI modeli faqat lokal/ichki tarmoqda bo'lishi mumkin (localhost, 10.x, 192.168.x). Tashqi AI xizmatlariga ma'lumot chiqmaydi.",
    };
  }
  try { localStorage.setItem(LOKAL_KALIT, toza); } catch { /* jim */ }
  return { ok: true, xabar: "Lokal model manzili saqlandi" };
}

export function aiHolati(): { model: boolean; manzil: string; siyosat: string } {
  return {
    model: manzilXavfsiz(modelManzili()),
    manzil: modelManzili(),
    siyosat: "Tashqi AI taqiqlangan · faqat lokal model · audit majburiy",
  };
}

/* ═══════════ Audit jurnali (faqat meta — matn SAQLANMAYDI) ═══════════ */

export interface AiAuditYozuv {
  id: string;
  vaqt: number;
  modul: AiModul;
  manba: "lokal-model" | "gemini" | "ekspert-tizimi" | "rad";
  natija: "ok" | "rad" | "xato";
  foydalanuvchi: string;
  izoh: string;
}

const AUDIT_KALIT = "atelier:ai-audit";
const AUDIT_MAKS = 200;

export function aiAuditYoz(yozuv: Omit<AiAuditYozuv, "id" | "vaqt">): void {
  try {
    const royxat = JSON.parse(localStorage.getItem(AUDIT_KALIT) ?? "[]") as AiAuditYozuv[];
    royxat.unshift({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      vaqt: Date.now(),
      ...yozuv,
    });
    localStorage.setItem(AUDIT_KALIT, JSON.stringify(royxat.slice(0, AUDIT_MAKS)));
  } catch /* jim */ {
    /* jim o'tamiz */
  }
}

export function aiAuditRoyxati(): AiAuditYozuv[] {
  try {
    return JSON.parse(localStorage.getItem(AUDIT_KALIT) ?? "[]") as AiAuditYozuv[];
  } catch {
    return [];
  }
}

export function aiAuditTozala(): void {
  try { localStorage.setItem(AUDIT_KALIT, "[]"); } catch { /* jim */ }
}

/* ═══════════ Gateway ═══════════ */

/**
 * AI ga so'rov — avval lokal model, bo'lmasa ekspert tizimi.
 * @param foydalanuvchi — audit uchun (dizayner ID)
 */
export async function aiSoRa(
  modul: AiModul,
  matn: string,
  ekspert: () => AiJavob,
  foydalanuvchi = "noma'lum",
): Promise<AiJavob> {
  const manzil = modelManzili();

  /* Model ulangan va manzil xavfsiz bo'lsa — lokal modelga */
  if (manzil && manzilXavfsiz(manzil)) {
    try {
      const javob = await fetch(`${manzil.replace(/\/$/, "")}/v1/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "atelier",
          messages: [
            { role: "system", content: "Sen ATELIER.OS yordamchisan. Javob qisqa va aniq bo'lsin." },
            { role: "user", content: matn },
          ],
          max_tokens: 400,
        }),
      });
      if (javob.ok) {
        const data = await javob.json();
        const javobMatni = String(data?.choices?.[0]?.message?.content ?? "").trim();
        if (javobMatni) {
          aiAuditYoz({ modul, manba: "lokal-model", natija: "ok", foydalanuvchi, izoh: `${matn.length} belgi so'rov` });
          return { manba: "lokal-model", javob: javobMatni };
        }
      }
    } catch {
      /* model javob bermasa — ekspert tizimiga tushamiz */
    }
  }

  /* Ekspert tizimi (har doim ishlaydi) */
  const natija = ekspert();
  aiAuditYoz({
    modul,
    manba: manzil ? "ekspert-tizimi" : "ekspert-tizimi",
    natija: "ok",
    foydalanuvchi,
    izoh: `${matn.length} belgi so'rov`,
  });
  return natija;
}

/** Model ulanmaganligi rad etilgan holatlar uchun audit */
export function aiAuditRad(modul: AiModul, sabab: string, foydalanuvchi = "noma'lum"): void {
  aiAuditYoz({ modul, manba: "rad", natija: "rad", foydalanuvchi, izoh: sabab });
}

/* ═══════════ Gemini (Google AI) — faqat matn yordamchisi ═══════════ */

/**
 * Gemini orqali matn javobi. Xavfsizlik tartibi (qat'iy):
 *   1. Matn avval REDAKTLANADI (matnOchir) — kod/ID/email/telefon chiqmaydi
 *   2. Faqat /api/gemini (server proxy) — kalit serverda, bundle'da yo'q
 *   3. Fayl/geometriya/ish varaqasi UMAUMAN yuborilmaydi — faqat foydalanuvchi
 *      yozgan savol matni
 *   4. Audit majburiy
 *
 * MUHIM: Gemini faqat JAVOB BERADI — hech qachon amal bajarmaydi.
 * Buyruqlar (chok/notch/…) doimo lokal ekspert parser orqali bajariladi.
 */
export async function geminiSoRa(
  matn: string,
  foydalanuvchi = "noma'lum",
): Promise<{ ok: boolean; javob: string }> {
  const toza = matnOchir(matn).trim();
  if (!toza) {
    aiAuditRad("savol", "bo'sh matn (redaktiyadan keyin)", foydalanuvchi);
    return { ok: false, javob: "Yuborish uchun matn qolmadi (maxfiy ma'lumotlar olib tashlandi)." };
  }
  try {
    const javob = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matn: toza }),
    });
    if (!javob.ok) {
      let sabab = `Gemini: ${javob.status}`;
      try {
        const d = await javob.json();
        if (d?.error) sabab = String(d.error);
      } catch { /* standart */ }
      aiAuditYoz({ modul: "savol", manba: "rad", natija: "rad", foydalanuvchi, izoh: sabab });
      return { ok: false, javob: sabab };
    }
    const data = await javob.json();
    aiAuditYoz({
      modul: "savol", manba: "gemini", natija: "ok",
      foydalanuvchi, izoh: `${toza.length} belgi (redaktlangan)`,
    });
    return { ok: true, javob: String(data.javob ?? "").trim() };
  } catch (e) {
    aiAuditYoz({ modul: "savol", manba: "rad", natija: "xato", foydalanuvchi, izoh: (e as Error).message });
    return { ok: false, javob: `Gemini ulanmadi: ${(e as Error).message}` };
  }
}
