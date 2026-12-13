/* ═══════════════════════════════════════════════════════════════
   TexFlow CAD — Global TypeScript Types
   Backend (Python/FastAPI) dasturchilari uchun: bu yerda barcha
   Data Transfer Object (DTO) lar aniq belgilangan. Pydantic modellar
   shu interfeyslarga to'liq mos kelishi kerak.
   ═══════════════════════════════════════════════════════════════ */

/* ─── Garment ─── */
export type GarmentType = "tshirt" | "shirt" | "jacket";

export interface GarmentMeta {
  key: GarmentType;
  label: string;
  labelUz: string;
  fabricBase: number;    // metr/dona (asosiy norma)
  wasteBase: number;     // % (asosiy chiqindi)
  laborCost: number;     // so'm/dona
  fabricPrice: number;   // so'm/metr
  pieces: string[];      // lekalo bo'laklari nomlari
}

export const GARMENTS: Record<GarmentType, GarmentMeta> = {
  tshirt: {
    key: "tshirt", label: "T-Shirt", labelUz: "Futbolka",
    fabricBase: 1.35, wasteBase: 6.2, laborCost: 4200, fabricPrice: 38500,
    pieces: ["Front", "Back", "Sleeve L", "Sleeve R", "Collar"],
  },
  shirt: {
    key: "shirt", label: "Shirt", labelUz: "Ko'ylak",
    fabricBase: 1.85, wasteBase: 7.4, laborCost: 5600, fabricPrice: 41200,
    pieces: ["Front", "Back", "Sleeve L", "Sleeve R", "Collar", "Cuff L", "Cuff R"],
  },
  jacket: {
    key: "jacket", label: "Jacket", labelUz: "Jaket",
    fabricBase: 2.6, wasteBase: 8.1, laborCost: 7400, fabricPrice: 46800,
    pieces: ["Front L", "Front R", "Back", "Sleeve L", "Sleeve R", "Lining", "Collar"],
  },
};

export const SIZE_KEYS = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export type SizeKey = (typeof SIZE_KEYS)[number];
export type SizeMap = Record<SizeKey, number>;

/* ─── CAD Pattern ─── */
export interface Vec2 {
  x: number;
  y: number;
}

export interface AnchorPoint {
  id: string;
  x: number;
  y: number;
  cpIn?: Vec2;   // Bezier control point (incoming)
  cpOut?: Vec2;  // Bezier control point (outgoing)
  notch?: boolean;
  seamMark?: boolean;
}

export interface PatternPiece {
  id: string;
  label: string;
  anchors: AnchorPoint[];
  closed: boolean;
  fill: string;         // display fill color
  ox: number;           // canvas X offset (mm)
  oy: number;           // canvas Y offset (mm)
  rotation: number;     // degrees
  seamAllowance: number; // mm
  grainAngle: number;   // degrees (0 = vertical)
  mirror?: boolean;     // mirror X axis
}

export interface FreeStroke {
  id: string;
  color: string;
  width: number;
  opacity: number;
  points: Vec2[];
}

export interface CADProject {
  id: string;
  name: string;
  garmentType: GarmentType;
  pieces: PatternPiece[];
  strokes: FreeStroke[];
  fabricColorHex: string;
  fabricColorName: string;
  sizes: SizeMap;
  createdAt: number;
  updatedAt: number;
}

/* ─── ML / Calculation ─── */

/** POST /api/v1/ml/calculate — Request */
export interface CalcRequest {
  garmentType: GarmentType;
  sizes: SizeMap;
  pieceCount: number;
  complexity: number; // 0..1 — pattern complexity score
}

/** POST /api/v1/ml/calculate — Response */
export interface CalcResult {
  units: number;
  meters: number;
  wastePct: number;
  fabricCost: number;
  laborCost: number;
  totalCost: number;
  perUnit: number;
  isWithinNorm: boolean;  // wastePct < 8%
  trace: string;
}

/* ─── Academy ─── */

/** POST /api/v1/academy/evaluate — Request */
export interface SimRequest {
  rollWidth: number;    // cm, e.g. 150
  markerDensity: number; // 0..1, e.g. 0.86
  extraTolerance: number; // %, e.g. 3
}

/** POST /api/v1/academy/evaluate — Response */
export interface SimResult {
  wastePct: number;
  pass: boolean;
  advice: { tone: "ok" | "warn"; text: string }[];
  xpEarned: number;
}

export interface CourseModule {
  id: string;
  title: string;
  titleUz: string;
  durationMin: number;
  xpReward: number;
  content: string[];
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
  };
}

/* ─── Toast / UI ─── */
export type ToastKind = "ok" | "warn" | "info" | "error";

export interface Toast {
  id: string;
  title: string;
  body?: string;
  kind: ToastKind;
}

/* ─── App State ─── */
export type AppPage = "studio" | "academy" | "workshop" | "qc" | "warehouse";
