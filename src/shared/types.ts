/**
 * ATELIER.OS — Global TypeScript Turlari
 * =========================================
 * Barcha ma'lumot uzatish ob'ektlari (DTO) shu yerda.
 * Backend (Python/FastAPI): Pydantic modellar shu interfeyslarga mos bo'lsin.
 */

/* ─────────────────── KIYIM ─────────────────── */

export type GarmentType = "tshirt" | "shirt" | "jacket" | "puffer_jacket" | "v_neck_sweater" | "shorts_chain" | "evening_dress";

export interface GarmentMeta {
  key: GarmentType;
  label: string;       // Inglizcha
  labelUz: string;     // O'zbekcha
  fabricBase: number;  // Metr/dona
  wasteBase: number;   // % chiqindi
  laborCost: number;   // So'm/dona
  fabricPrice: number; // So'm/metr
  pieces: string[];    // Lekalo bo'laklari
}

export const GARMENTS: Record<GarmentType, GarmentMeta> = {
  tshirt: {
    key: "tshirt", label: "T-Shirt", labelUz: "Futbolka",
    fabricBase: 1.35, wasteBase: 6.2, laborCost: 4200, fabricPrice: 38500,
    pieces: ["Old panel", "Orqa panel", "Chap yeng", "O'ng yeng", "Yoqa"],
  },
  shirt: {
    key: "shirt", label: "Shirt", labelUz: "Ko'ylak",
    fabricBase: 1.85, wasteBase: 7.4, laborCost: 5600, fabricPrice: 41200,
    pieces: ["Old panel", "Orqa panel", "Chap yeng", "O'ng yeng", "Yoqa", "Chap manjet", "O'ng manjet"],
  },
  jacket: {
    key: "jacket", label: "Jacket", labelUz: "Jaket",
    fabricBase: 2.6, wasteBase: 8.1, laborCost: 7400, fabricPrice: 46800,
    pieces: ["Chap old", "O'ng old", "Orqa", "Chap yeng", "O'ng yeng", "Astar", "Yoqa"],
  },
  puffer_jacket: {
    key: "puffer_jacket", label: "Puffer Jacket", labelUz: "Puffer jaket",
    fabricBase: 2.1, wasteBase: 11.0, laborCost: 12800, fabricPrice: 78000,
    pieces: ["Old panel", "Orqa panel", "Chap yeng", "O'ng yeng", "Yoqa", "Etak bog'ichi", "Zamok"],
  },
  shorts_chain: {
    key: "shorts_chain", label: "Chain Shorts", labelUz: "Short + zanjir",
    fabricBase: 0.72, wasteBase: 3.6, laborCost: 5400, fabricPrice: 46000,
    pieces: ["Old panel", "Orqa panel", "Belbog'", "Chap cho'ntak", "O'ng cho'ntak", "Zanjir x2"],
  },
  v_neck_sweater: {
    key: "v_neck_sweater", label: "V-Neck Sweater", labelUz: "V-bo'yin sviter",
    fabricBase: 1.05, wasteBase: 5.4, laborCost: 6900, fabricPrice: 52000,
    pieces: ["Old panel", "Orqa panel", "Chap yeng", "O'ng yeng", "V-yoqa", "Etak ribbed"],
  },
  evening_dress: {
    /* 1894 uslubidagi kechki libos (bestido): uzun yubka, puf yeng,
       bel pantalon, qiyshiq yelka. Atlas/duchesse mato. */
    key: "evening_dress", label: "Evening Dress", labelUz: "Kechki libos",
    fabricBase: 3.4, wasteBase: 12.5, laborCost: 14500, fabricPrice: 96000,
    pieces: [
      "Old lif", "Orqa lif", "Yubka paneli", "Chap puf yeng", "O'ng puf yeng",
      "Bel pantalon", "Yelka qiyshiq", "Astar", "Yubka qatlami",
    ],
  },
};

export const SIZE_KEYS = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export type SizeKey = (typeof SIZE_KEYS)[number];
export type SizeMap = Record<SizeKey, number>;

/* ─────────────────── CAD ─────────────────── */

export interface Vec2 { x: number; y: number; }

export interface AnchorPoint {
  id: string;
  x: number; y: number;
  cpIn?: Vec2;      // Bezier kirish nazorat nuqtasi
  cpOut?: Vec2;     // Bezier chiqish nazorat nuqtasi
  notch?: boolean;  // Tikuv nishoni
  seamMark?: boolean;
}

export interface PatternPiece {
  id: string;
  label: string;
  anchors: AnchorPoint[];
  closed: boolean;
  fill: string;
  ox: number; oy: number;      // Canvas o'rni (mm)
  rotation: number;             // Burchak (gradus)
  seamAllowance: number;        // Chok paylayi (mm)
  grainAngle: number;           // Ip yo'nalishi (gradus)
  mirror?: boolean;
  hidden?: boolean;             // Qatlam ko'rinmasligi
}

export interface FreeStroke {
  id: string;
  color: string;
  width: number;
  opacity: number;
  points: Vec2[];
}

/* ─────────────────── ML ─────────────────── */

/** POST /api/v1/ml/calculate → So'rov */
export interface CalcRequest {
  garmentType: GarmentType;
  sizes: SizeMap;
  pieceCount: number;
  complexity: number;    // 0..1
}

/** POST /api/v1/ml/calculate → Javob */
export interface CalcResult {
  units: number;         // Jami dona
  meters: number;        // Mato sarfi (m)
  wastePct: number;      // Chiqindi %
  fabricCost: number;    // So'm
  laborCost: number;     // So'm
  totalCost: number;     // So'm
  perUnit: number;       // So'm/dona
  isWithinNorm: boolean; // Chiqindi < 8%?
  trace: string;         // ML izohi
}

/* ─────────────────── AKADEMIYA ─────────────────── */

/** POST /api/v1/academy/evaluate → So'rov */
export interface SimRequest {
  rollWidth: number;      // Rulon eni (sm)
  markerDensity: number;  // Lekalo zichligi (0..1)
  extraTolerance: number; // Qo'shimcha tolerans (%)
}

/** POST /api/v1/academy/evaluate → Javob */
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

/* ─────────────────── UI ─────────────────── */

export type ToastKind = "ok" | "warn" | "info" | "error";

export interface Toast {
  id: string;
  title: string;
  body?: string;
  kind: ToastKind;
}

export type AppPage = "studio" | "academy";
