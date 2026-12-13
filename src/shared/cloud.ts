/**
 * ATELIER.OS — Bulut loyihalar klienti
 * =====================================
 * Loyihalar bulutda saqlanadi (API) — Bosh sahifada ko'rinadi
 * va istalgan qurilmadan ochiladi.
 *
 *   GET  /api/v1/projects         → loyihalar ro'yxati
 *   POST /api/v1/projects         → loyihani saqlash
 *   GET  /api/v1/projects/{id}    → to'liq loyiha JSON
 *
 * Backend ulanmagan bo'lsa — lokal (localStorage) rejim.
 */

const SERVER_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
const API_KEY: string = (import.meta.env.VITE_API_KEY as string | undefined) ?? "";

const TIMEOUT_MS = 12000;
const LOKAL_KALIT = "atelier:bulut-loyihalar";

export interface BulutMeta {
  id: string;
  nom: string;
  kiyimTuri: string;
  matoRangNomi: string;
  matoRangHex: string;
  jami: number;
  bo_laklarSoni: number;
  yaratilgan: number;
  designerId?: string;
}

export interface BulutSaqlash {
  meta: Omit<BulutMeta, "id" | "yaratilgan" | "designerId">;
  malumot: unknown; // to'liq loyiha JSON
  designerId?: string;
}

export const bulutUlangan = (): boolean => SERVER_URL.length > 0;

function sarlavhalar(): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (API_KEY) h["X-API-Key"] = API_KEY;
  return h;
}

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal, headers: { ...sarlavhalar(), ...options.headers } });
  } finally {
    clearTimeout(timer);
  }
}

/* ─────────────────── Lokal (fallback) ─────────────────── */

interface LokalYozuv { meta: BulutMeta; malumot: unknown; }

function lokalOqi(): LokalYozuv[] {
  try {
    return JSON.parse(localStorage.getItem(LOKAL_KALIT) ?? "[]") as LokalYozuv[];
  } catch {
    return [];
  }
}

function lokalYoz(yozuvlar: LokalYozuv[]) {
  try {
    localStorage.setItem(LOKAL_KALIT, JSON.stringify(yozuvlar));
  } catch /* hajm to'lsa */ {
    /* jim o'tamiz */
  }
}

/* ─────────────────── API ─────────────────── */

/** Bulutdagi loyihalar ro'yxati (eng so'nggi birinchi) */
export async function bulutLoyihalari(): Promise<BulutMeta[]> {
  if (!SERVER_URL) {
    return lokalOqi().map((y) => y.meta).sort((a, b) => b.yaratilgan - a.yaratilgan);
  }
  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/projects`);
    if (!javob.ok) throw new Error(`API xatosi: ${javob.status}`);
    return (await javob.json()) as BulutMeta[];
  } catch (err) {
    console.warn("[Bulut] Ro'yxat olinmadi, lokal rejim:", err);
    return lokalOqi().map((y) => y.meta).sort((a, b) => b.yaratilgan - a.yaratilgan);
  }
}

/** Loyihani bulutga saqlash */
export async function bulutgaSaqla(kiritish: BulutSaqlash): Promise<{ ok: boolean; id?: string; xabar: string }> {
  const yaratilgan = Date.now();

  if (!SERVER_URL) {
    const id = `loc-${yaratilgan.toString(36)}`;
    const yozuvlar = lokalOqi();
    yozuvlar.push({
      meta: { id, yaratilgan, designerId: kiritish.designerId, ...kiritish.meta },
      malumot: kiritish.malumot,
    });
    lokalYoz(yozuvlar.slice(-50)); // oxirgi 50 ta
    return { ok: true, id, xabar: "Lokal saqlandi (bulut ulanmagan)" };
  }

  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/projects`, {
      method: "POST",
      body: JSON.stringify({ ...kiritish.meta, yaratilgan, malumot: kiritish.malumot }),
      headers: kiritish.designerId ? { "X-Designer-Id": kiritish.designerId } : {},
    });
    if (!javob.ok) throw new Error(`API xatosi: ${javob.status}`);
    const data = await javob.json();
    return { ok: true, id: data.id, xabar: "Bulutga saqlandi" };
  } catch (err) {
    // Yiqilsa — lokalga saqlash
    const id = `loc-${yaratilgan.toString(36)}`;
    const yozuvlar = lokalOqi();
    yozuvlar.push({ meta: { id, yaratilgan, designerId: kiritish.designerId, ...kiritish.meta }, malumot: kiritish.malumot });
    lokalYoz(yozuvlar.slice(-50));
    return { ok: true, id, xabar: `Bulutga saqlanmadi (${(err as Error).message}) — lokalga saqlandi` };
  }
}

/** To'liq loyihani olish */
export async function bulutLoyihasi(id: string): Promise<unknown | null> {
  if (!SERVER_URL) {
    return lokalOqi().find((y) => y.meta.id === id)?.malumot ?? null;
  }
  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/projects/${encodeURIComponent(id)}`);
    if (!javob.ok) throw new Error(`API xatosi: ${javob.status}`);
    const data = await javob.json();
    return data.malumot ?? data;
  } catch (err) {
    console.warn("[Bulut] Loyiha olinmadi:", err);
    return lokalOqi().find((y) => y.meta.id === id)?.malumot ?? null;
  }
}

/** Lokal loyihani o'chirish (faqat lokal rejimda) */
export async function bulutdanOchir(id: string): Promise<void> {
  lokalYoz(lokalOqi().filter((y) => y.meta.id !== id));
}
