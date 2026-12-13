/**
 * ATELIER.OS — Workspace (ish maydoni) API klienti
 * =================================================
 * Dizayn tizimi yuboragan ishlar (job sheet + fayllar) shu yerda ko'rinadi.
 *
 * Backend: POST /api/v1/jobs (qabul) · GET /api/v1/jobs (ro'yxat)
 * Agar VITE_API_URL bo'sh bo'lsa — MOCK rejim (namunaviy ish ko'rsatiladi).
 */

/* ─────────────────── Turlar ─────────────────── */

export type IshFaylTuri = "job" | "preview" | "cut" | "source" | "thumbnail";

export interface IshFayl {
  nom: string;
  tur: IshFaylTuri;
  hajm: number;
}

export interface IshVaraqasi {
  designCode: string;
  name: string;
  version: number;
  designer: string;
  garmentType: string;
  sizes: Record<string, number>;
  fabric: { type: string; colorName: string; colorHex: string; widthCm: number };
  consumption: { metersPerUnit: number; wastePercent: number };
  marker: { ratio: string; lengthMeters: number };
  notes: string;
}

export interface Ish extends IshVaraqasi {
  id: string;
  files: IshFayl[];
  qabul: string;
  holat: "yangi" | "korildi" | "qabul" | "rad";
  ogohlantirish: string[];
}

/* ─────────────────── Sozlamalar ─────────────────── */

const SERVER_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "";
const API_KEY: string = (import.meta.env.VITE_API_KEY as string | undefined) ?? "";
const TIMEOUT_MS = 15000;

const sarlavhalar = (): Record<string, string> =>
  API_KEY ? { "X-API-Key": API_KEY, Accept: "application/json" } : { Accept: "application/json" };

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal, headers: { ...sarlavhalar(), ...options.headers } });
  } finally {
    clearTimeout(timer);
  }
}

/* ─────────────────── Mock (backend bo'lmasa) ─────────────────── */

const MOCK_ISHLAR: Ish[] = [
  {
    id: "demo-tx2501",
    designCode: "TX-2501",
    name: "Oxford shirt",
    version: 3,
    designer: "Dilnoza",
    garmentType: "shirt",
    sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
    fabric: { type: "Oxford cotton", colorName: "White", colorHex: "#f1f5f9", widthCm: 150 },
    consumption: { metersPerUnit: 1.85, wastePercent: 7.4 },
    marker: { ratio: "1:2:3:1:1", lengthMeters: 12.4 },
    notes: "Seam allowance 10 mm; notches on armhole.",
    files: [
      { nom: "job.json", tur: "job", hajm: 612 },
      { nom: "design.pdf", tur: "preview", hajm: 284_120 },
      { nom: "marker.dxf", tur: "cut", hajm: 96_400 },
      { nom: "design.cdr", tur: "source", hajm: 1_842_300 },
    ],
    qabul: new Date().toISOString(),
    holat: "yangi",
    ogohlantirish: [],
  },
];

const kechiktir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ─────────────────── API ─────────────────── */

/** Barcha ishlar ro'yxati (Workspace) */
export async function ishlarRoyxati(): Promise<Ish[]> {
  if (!SERVER_URL) {
    await kechiktir(250);
    return MOCK_ISHLAR.map((i) => ({ ...i }));
  }
  try {
    const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/jobs`);
    if (!javob.ok) throw new Error(`API xatosi: ${javob.status}`);
    return (await javob.json()) as Ish[];
  } catch (err) {
    console.warn("[Workspace] Backend ulanmadi, mock ko'rsatilmoqda:", err);
    return MOCK_ISHLAR.map((i) => ({ ...i }));
  }
}

/** Ish faylini yuklab olish */
export async function ishFayliYuklab(jobId: string, nom: string): Promise<void> {
  if (!SERVER_URL) {
    console.warn("[Workspace] Mock rejimda fayl yuklab olinmaydi:", nom);
    return;
  }
  const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/jobs/${jobId}/files/${encodeURIComponent(nom)}`);
  if (!javob.ok) throw new Error(`Fayl yuklab olinmadi: ${javob.status}`);
  const blob = await javob.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/** Backend ulanganmi */
export const ishBackendUlangan = (): boolean => SERVER_URL.length > 0;
