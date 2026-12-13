/**
 * ATELIER.OS — API Xizmat Qatlami
 * =================================
 *
 * ARXITEKTURA:
 *   Frontend (Vercel) ──HTTPS──→ Backend (Railway, Python/FastAPI)
 *
 * Sozlash:
 *   Vercel → Settings → Environment Variables → VITE_API_URL
 *   Qiymat: Railway dagi backend manzili
 *   Misol:  https://atelier-os-api-production.up.railway.app
 *
 * Bo'sh bo'lsa — MOCK rejim ishlaydi (backend shart emas).
 *
 * Zaruriy endpointlar:
 *   POST /api/v1/ml/calculate        → CalcResult
 *   POST /api/v1/academy/evaluate    → SimResult
 *
 * Keyingi iteratsiyada (Phase 2):
 *   POST   /api/v1/projects          → Loyiha saqlash
 *   GET    /api/v1/projects          → Loyihalar ro'yxati
 *   PATCH  /api/v1/projects/:id      → Loyiha yangilash
 */

import type {
  CalcRequest,
  CalcResult,
  SimRequest,
  SimResult,
  GarmentType,
  SizeKey,
} from './types.ts';
import { GARMENTS, SIZE_KEYS } from './types.ts';

/* ─────────────────── Sozlamalar ─────────────────── */

/**
 * Backend server manzili.
 * Vercel da Environment Variables dan o'qiladi.
 * Bo'sh bo'lsa — mock rejim.
 */
const SERVER_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

/** So'rov timeouti (ms) */
const TIMEOUT_MS = 15000;

/** Mock kechiktirish (real tarmoqni taqlid qilish) */
const MOCK_KECHIKISH = 350;

const kechiktir = (ms: number) => new Promise(r => setTimeout(r, ms));

/* ─────────────────── HTTP yordamchi ─────────────────── */

/**
 * Timeout bilan fetch qilish.
 * Railway bepul rejimda "uxlash" mumkin — birinchi so'rov sekin bo'lishi mumkin.
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const javob = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...options.headers,
      },
    });
    return javob;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * API xatosini tushunarli xabarga aylantirish.
 */
async function apiXatolik(javob: Response): Promise<never> {
  let xabar = `API xatosi: ${javob.status}`;
  try {
    const data = await javob.json();
    if (data?.detail) xabar = Array.isArray(data.detail) ? data.detail.map((d: any) => d.msg).join("; ") : String(data.detail);
    else if (data?.message) xabar = String(data.message);
  } catch {
    /* JSON bo'lmasa — standart xabar */
  }
  throw new Error(xabar);
}

/* ─────────────────── O'lcham koeffitsientlari ─────────────────── */

/** Har bir razmerning mato sarfiga ta'siri */
const RAZMER_KOEFFITSIENT: Record<SizeKey, number> = {
  XS: 0.90, S: 0.94, M: 0.98, L: 1.00, XL: 1.06, XXL: 1.13,
};

/* ─────────────────────────────────────────────────
   ML HISOBLASH
   POST /api/v1/ml/calculate
   ───────────────────────────────────────────────── */

/** Mock hisoblash funksiyasi */
async function mockHisoblash(so_rov: CalcRequest): Promise<CalcResult> {
  await kechiktir(MOCK_KECHIKISH);

  const kiyim = GARMENTS[so_rov.garmentType];
  const jami = SIZE_KEYS.reduce((s, k) => s + (so_rov.sizes[k] ?? 0), 0);

  const metrlar = Math.round(
    SIZE_KEYS.reduce((s, k) => s + (so_rov.sizes[k] ?? 0) * kiyim.fabricBase * RAZMER_KOEFFITSIENT[k], 0) * 10
  ) / 10;

  const faolRazmerlar = SIZE_KEYS.filter(k => (so_rov.sizes[k] ?? 0) > 0).length;
  const chiqindiFoiz = Math.round(
    (kiyim.wasteBase + (faolRazmerlar >= 5 ? 0.6 : 0) + so_rov.complexity * 2.4) * 10
  ) / 10;

  const matoXarajat = Math.round(metrlar * kiyim.fabricPrice);
  const mehnatXarajat = jami * kiyim.laborCost;
  const umumiy = matoXarajat + mehnatXarajat;

  return {
    units: jami,
    meters: metrlar,
    wastePct: chiqindiFoiz,
    fabricCost: matoXarajat,
    laborCost: mehnatXarajat,
    totalCost: umumiy,
    perUnit: jami ? Math.round(umumiy / jami) : 0,
    isWithinNorm: chiqindiFoiz < 8,
    trace: `bo'laklar: ${so_rov.pieceCount} · razmerlar: ${faolRazmerlar}/6 · ${metrlar}m · norma <8%`,
  };
}

/** Mato sarfi va tannarxni hisoblash */
export async function calculate(so_rov: CalcRequest): Promise<CalcResult> {
  if (!SERVER_URL) return mockHisoblash(so_rov);

  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/ml/calculate`, {
      method: "POST",
      body: JSON.stringify(so_rov),
    });
    if (!javob.ok) await apiXatolik(javob);
    return (await javob.json()) as CalcResult;
  } catch (err) {
    // Backend ishlamasa — mock ga qaytish (UX uzilmasligi uchun)
    console.warn("[API] Backend ga ulanib bo'lmadi, mock ishlatilmoqda:", err);
    return mockHisoblash(so_rov);
  }
}

/* ─────────────────────────────────────────────────
   AKADEMIYA BAHOLASH
   POST /api/v1/academy/evaluate
   ───────────────────────────────────────────────── */

/** Mock AI Agent baholash funksiyasi */
async function mockBaholash(so_rov: SimRequest): Promise<SimResult> {
  await kechiktir(MOCK_KECHIKISH + 150);

  const eniJarima = Math.max(0, 155 - so_rov.rollWidth) * 0.05;
  const chiqindiFoiz = Math.round(
    ((1 - so_rov.markerDensity) * 48 + eniJarima + so_rov.extraTolerance * 0.3) * 10
  ) / 10;
  const oTdi = chiqindiFoiz < 8;

  const maslahatlar: SimResult["advice"] = [];

  if (!oTdi) {
    maslahatlar.push({ tone: "warn", text: "Chiqindi 8% dan oshdi. AI Agent: quyidagi taktikalarni qo'llang." });
  } else {
    maslahatlar.push({ tone: "ok", text: "Marker norma ichida — qo'shimcha optimallashtirish talab etilmaydi." });
  }
  if (so_rov.markerDensity < 0.9) {
    maslahatlar.push({ tone: "warn", text: `Lekalo zichligini ${Math.min(0.97, so_rov.markerDensity + 0.06).toFixed(2)} ga oshiring — tejam 0.6%.` });
  }
  if (so_rov.rollWidth < 155) {
    maslahatlar.push({ tone: "warn", text: "Rulon enini 155 sm dan yuqori tanlang: qirra kamayadi." });
  }
  if (so_rov.extraTolerance > 2) {
    maslahatlar.push({ tone: "warn", text: "Qo'shimcha o'lchamni 2% gacha kamaytiring (tolerans yetarli)." });
  }

  return { wastePct: chiqindiFoiz, pass: oTdi, advice: maslahatlar, xpEarned: oTdi ? 60 : 15 };
}

/** Simulyator natijasini AI Agent orqali baholash */
export async function evaluate(so_rov: SimRequest): Promise<SimResult> {
  if (!SERVER_URL) return mockBaholash(so_rov);

  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/academy/evaluate`, {
      method: "POST",
      body: JSON.stringify(so_rov),
    });
    if (!javob.ok) await apiXatolik(javob);
    return (await javob.json()) as SimResult;
  } catch (err) {
    console.warn("[API] Backend ga ulanib bo'lmadi, mock ishlatilmoqda:", err);
    return mockBaholash(so_rov);
  }
}

/* ─────────────────── Yordamchi funksiyalar ─────────────────── */

/** Yangi loyiha kodi generatsiya qilish */
export const generateProjectCode = (): string =>
  `TF-${Date.now().toString(36).toUpperCase().slice(-6)}`;

/** Backend ulanganmi tekshirish */
export const isBackendConnected = (): boolean => SERVER_URL.length > 0;

/** Tipi qayta eksport qilish */
export type { GarmentType, CalcRequest, CalcResult, SimRequest, SimResult };
