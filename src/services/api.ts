/**
 * TexFlow CAD — API Service Layer
 *
 * ───────────────────────────────────────────────────────────────
 * BACKEND TEAM (Python / FastAPI / Django DRF) uchun ko'rsatma:
 *
 * 1. Bu fayl hozircha MOCK (test) ma'lumotlari qaytaradi.
 * 2. Python server tayyor bo'lgandan keyin:
 *    - `BASE_URL` ni real server manziliga o'zgartiring
 *    - har bir funksiya ichidagi `mockXxx()` chaqiruvlarini
 *      `fetch(BASE_URL + endpoint, ...)` ga almashtiring
 *    - Payload/Response tiplar o'zgarmasin — ular aniq belgilangan
 *
 * Python-dan kutilayotgan endpointlar:
 *   POST /api/v1/ml/calculate        → CalcResult
 *   POST /api/v1/academy/evaluate    → SimResult
 *   GET  /api/v1/projects            → CADProject[]
 *   POST /api/v1/projects            → CADProject
 *   PATCH /api/v1/projects/:id       → CADProject
 *
 * Keyingi iteratsiyada (Phase 2):
 *   POST /api/v1/batches
 *   PATCH /api/v1/batches/:id
 *   POST /api/v1/qc/defects
 *   POST /api/v1/warehouse/export
 * ───────────────────────────────────────────────────────────────
 */

import type {
  CalcRequest, CalcResult,
  SimRequest, SimResult,
  GarmentType, SizeKey,
} from "../types";
import { GARMENTS, SIZE_KEYS } from "../types";

/* ─── Config ─── */
// Keyingi iteratsiyada: .env ga o'tkazing
const BASE_URL = import.meta.env.VITE_API_URL ?? "";
const MOCK_DELAY = 350; // ms — real network kechikmasini taqlid qilish

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

/* ─── Size factor (ML model taqlidi) ─── */
const SIZE_FACTOR: Record<SizeKey, number> = {
  XS: 0.9, S: 0.94, M: 0.98, L: 1.0, XL: 1.06, XXL: 1.13,
};

/* ═══════════════════════════════════════════════════════════════
   ML CALCULATE
   POST /api/v1/ml/calculate
   ═══════════════════════════════════════════════════════════════ */
async function mockCalculate(req: CalcRequest): Promise<CalcResult> {
  await delay(MOCK_DELAY);
  const g = GARMENTS[req.garmentType];
  const units = SIZE_KEYS.reduce((s, k) => s + (req.sizes[k] ?? 0), 0);
  const meters = Math.round(
    SIZE_KEYS.reduce((s, k) => s + (req.sizes[k] ?? 0) * g.fabricBase * SIZE_FACTOR[k], 0) * 10,
  ) / 10;
  const activeSizes = SIZE_KEYS.filter(k => (req.sizes[k] ?? 0) > 0).length;
  const wastePct = Math.round(
    (g.wasteBase + (activeSizes >= 5 ? 0.6 : 0) + req.complexity * 2.4) * 10,
  ) / 10;
  const fabricCost = Math.round(meters * g.fabricPrice);
  const laborCost = units * g.laborCost;
  const totalCost = fabricCost + laborCost;
  return {
    units, meters, wastePct, fabricCost, laborCost, totalCost,
    perUnit: units ? Math.round(totalCost / units) : 0,
    isWithinNorm: wastePct < 8,
    trace: `pieces: ${req.pieceCount} · marker: ${activeSizes}/6 · ${meters}m · waste target <8%`,
  };
}

export async function calculate(req: CalcRequest): Promise<CalcResult> {
  if (BASE_URL) {
    // REAL API CALL — backend tayyor bo'lgandan keyin shu ishlaydi
    const res = await fetch(`${BASE_URL}/api/v1/ml/calculate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json() as Promise<CalcResult>;
  }
  return mockCalculate(req);
}

/* ═══════════════════════════════════════════════════════════════
   ACADEMY EVALUATE
   POST /api/v1/academy/evaluate
   ═══════════════════════════════════════════════════════════════ */
async function mockEvaluate(req: SimRequest): Promise<SimResult> {
  await delay(MOCK_DELAY + 150);
  const widthPenalty = Math.max(0, 155 - req.rollWidth) * 0.05;
  const wastePct = Math.round(
    ((1 - req.markerDensity) * 48 + widthPenalty + req.extraTolerance * 0.3) * 10,
  ) / 10;
  const pass = wastePct < 8;
  const advice: SimResult["advice"] = [];
  if (!pass) advice.unshift({ tone: "warn", text: "Chiqindi 8% dan oshdi. AI Agent: quyidagi taktikalarni qo'llang." });
  else advice.unshift({ tone: "ok", text: "Marker norma ichida — optimallashtirish talab etilmaydi." });
  if (req.markerDensity < 0.9) advice.push({ tone: "warn", text: `Lekalo zichligini ${Math.min(0.97, req.markerDensity + 0.06).toFixed(2)} ga oshiring.` });
  if (req.rollWidth < 155) advice.push({ tone: "warn", text: "Rulon enini 155 sm dan yuqori tanlang." });
  if (req.extraTolerance > 2) advice.push({ tone: "warn", text: "Qo'shimcha o'lchamni 2% gacha kamaytiring." });
  return { wastePct, pass, advice, xpEarned: pass ? 60 : 15 };
}

export async function evaluate(req: SimRequest): Promise<SimResult> {
  if (BASE_URL) {
    const res = await fetch(`${BASE_URL}/api/v1/academy/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    return res.json() as Promise<SimResult>;
  }
  return mockEvaluate(req);
}

/* ─── Utils ─── */
export const generateProjectCode = (): string =>
  `TF-${Date.now().toString(36).toUpperCase().slice(-6)}`;

/* ─── Re-export types for convenience ─── */
export type { GarmentType, CalcRequest, CalcResult, SimRequest, SimResult };
