/**
 * ATELIER.OS — Global TypeScript Turlari
 * =========================================
 * Barcha ma'lumot uzatish ob'ektlari (DTO) shu yerda.
 * Backend (Python/FastAPI): Pydantic modellar shu interfeyslarga mos bo'lsin.
 */

/* ─────────────────── KIYIM ─────────────────── */

export type GarmentType =
  | "tshirt" | "shirt" | "jacket" | "v_neck_sweater"
  | "shorts_chain" | "evening_dress";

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
/** Ishlab chiqarish hajmi: razmer → dona soni */
export type SizeMap = Record<SizeKey, number>;

/* ─────────────────── O'LCHAM JADVALI (tana) ─────────────────── */

/**
 * Tana o'lchovlari — sm.
 *
 * Bu ATAQAN razmerlar (size chart), ishlab chiqarish donasi EMAS.
 * Sanoatda har andoza bitta bazaviy razmerdan quriladi, keyin
 * **grading** bilan qolganlari hosil qilinadi. Bu jadval — o'sha
 * bazaviy qiymatlar.
 *
 * Manba: GOST 25295 / EN 13402 taxminiy qiymatlari (ayollar uchun).
 */
export interface TanaOlchamlari {
  /** Ko'krak aylanasi (sm) */
  kokrak: number;
  /** Bel aylanasi (sm) */
  bel: number;
  /** Bo'ksa aylanasi (sm) */
  boks: number;
  /** Bo'yin aylanasi (sm) */
  boyin: number;
  /** Yelka kengligi (sm) */
  yelka: number;
  /** Orqa uzunligi belga (sm) */
  orqaUzunlik: number;
  /** Yeng uzunligi (sm) */
  yeng: number;
  /** Bo'y (sm) */
  boy: number;
}

/**
 * Standart ayollar razmer jadvali.
 *
 * MUHIM: bu **tana** o'lchovi, andoza o'lchovi emas. Andoza = tana
 * + ease (bo'shliq). Futbolka uchun ~8 sm, jaket uchun ~14 sm.
 */
export const RAZMER_JADVALI: Record<SizeKey, TanaOlchamlari> = {
  XS:  { kokrak: 80,  bel: 62, boks: 86,  boyin: 33, yelka: 37, orqaUzunlik: 38, yeng: 57, boy: 160 },
  S:   { kokrak: 84,  bel: 66, boks: 90,  boyin: 34, yelka: 38, orqaUzunlik: 39, yeng: 58, boy: 164 },
  M:   { kokrak: 88,  bel: 70, boks: 94,  boyin: 35, yelka: 39, orqaUzunlik: 40, yeng: 59, boy: 168 },
  L:   { kokrak: 94,  bel: 76, boks: 100, boyin: 36, yelka: 40, orqaUzunlik: 41, yeng: 60, boy: 172 },
  XL:  { kokrak: 100, bel: 82, boks: 106, boyin: 37, yelka: 41, orqaUzunlik: 42, yeng: 61, boy: 176 },
  XXL: { kokrak: 106, bel: 88, boks: 112, boyin: 38, yelka: 42, orqaUzunlik: 43, yeng: 62, boy: 180 },
};

/* ─────────────────── POM (o'lchov nuqtasi) ─────────────────── */

/**
 * POM — Point of Measurement (o'lchov nuqtasi).
 *
 * Sanoatda tayyor kiyim o'lchanadigan standart joylar. Har POM uchun
 * spetsifikatsiya qiymati va ruxsat etilgan farq (tolerance) bo'ladi.
 * Tekshiruvda andozadan hisoblangan qiymat shu spetsifikatsiya bilan
 * solishtiriladi.
 */
export interface PomOlchov {
  /** POM kodi — sanoatda odatda raqam (A1, B2...) */
  kod: string;
  nom: string;
  nomUz: string;
  /** Spetsifikatsiya qiymati (mm) */
  qiymat: number;
  /** Ruxsat etilgan farq (mm) */
  tolerans: number;
  /** Qayerdan o'lchanadi (inson uchun izoh) */
  izoh: string;
}

/** Kiyim turi bo'yicha standart POM ro'yxati */
export type PomJadvali = PomOlchov[];

/* ─────────────────── CAD ─────────────────── */

export interface Vec2 { x: number; y: number; }

/**
 * Notch turi — ASTM D6673 (qatlam 80–83).
 * Sanoatda notch shakli ma'no bildiradi: bir notch — old, ikki — orqa,
 * T/check — chap-o'ng farqi, castle — keng moslik.
 */
export type NotchType = "slit" | "v" | "t" | "castle" | "check" | "u";

export interface AnchorPoint {
  id: string;
  x: number; y: number;
  cpIn?: Vec2;      // Bezier kirish nazorat nuqtasi
  cpOut?: Vec2;     // Bezier chiqish nazorat nuqtasi
  notch?: boolean;  // Tikuv nishoni (orqaga moslik uchun `notchType` ga qarang)
  /** Notch turi — bo'lmasa `slit` (oddiy) */
  notchType?: NotchType;
  seamMark?: boolean;
}

/**
 * Chok cheti — bir bo'lakning bir segment oralig'i.
 *
 * Sanoatda chok juftligi **chekka** darajasida e'lon qilinadi:
 * `front` bo'lagining 2..5 nuqtalari → `back` bo'lagining 1..3 nuqtalari.
 * `a` va `b` — anchor indekslari (a ≤ b yoki aylana bo'ylab o'ralgan).
 *
 * `ease` — atayin ortiqcha uzunlik (mm). Masalan yeng boshi qo'ltiq
 * teshigidan ~32 mm ortiq bo'lishi normal — bu xato emas, ease.
 */
export interface SeamEdge {
  id: string;
  /** Qaysi bo'lak (PatternPiece.id) */
  pieceId: string;
  /** Boshlanish anchor indeksi */
  a: number;
  /** Tugash anchor indeksi */
  b: number;
  /** Qaysi tomon — ichki/tashqi (yo'nalish tekshiruvi uchun) */
  side?: "left" | "right";
}

/** Ikki chekka orasidagi chok juftligi */
export interface SeamPair {
  id: string;
  /** Birinchi chekka */
  a: SeamEdge;
  /** Ikkinchi chekka */
  b: SeamEdge;
  /** Atayin ortiqcha uzunlik (mm) — b chekkasi a dan shuncha uzun */
  ease: number;
  /** Ruxsat etilgan farq (mm) — ease ± tolerance */
  tolerance: number;
  /**
   * Ishonch darajasi 0..1.
   *
   * Avtomatik juftlash **taxmin** qiladi, hukm chiqarmaydi. Sanoatda
   * avtomatik tekshiruv faqat shubhani ko'rsatadi — yakuniy qaror
   * texnologda. Shuning uchun:
   *   ≥0.7  — ishonchli, uzunlik mos emasligi XATO;
   *   0.4–0.7 — o'rtacha, OGOHLANTIRISH;
   *   <0.4  — zaif taxmin, faqat INFO.
   * Qo'lda e'lon qilingan juftlik doim 1.0.
   */
  confidence: number;
  /** Izoh (tikuvchiga) */
  note?: string;
}

export interface PatternPiece {
  id: string;
  label: string;
  anchors: AnchorPoint[];
  closed: boolean;
  fill: string;
  ox: number; oy: number;      // Canvas o'rni (mm)
  rotation: number;             // Burchak (gradus)
  seamAllowance: number;        // Chok paylayi (mm) — umumiy
  /**
   * Chekka bo'yicha chok payi (mm). Kalit — segment boshlanish anchor
   * indeksi. Berilmasa `seamAllowance` ishlatiladi.
   */
  seamAllowanceByEdge?: Record<number, number>;
  grainAngle: number;           // Ip yo'nalishi (gradus)
  mirror?: boolean;
  hidden?: boolean;             // Qatlam ko'rinmasligi
  /* ── Ishlab chiqarish (ASTM D6673) ── */
  /** Kesish soni (nechta dona kesiladi) */
  quantity?: number;
  /** Mato turi: asosiy / astar */
  fabric?: "main" | "lining" | "interfacing";
  /** Razmer yorlig'i (S/M/L) — grading uchun */
  size?: SizeKey;
  /** Kesish chizig'i (tashqi) yoki tikuv chizig'i (ichki) */
  cutLine?: boolean;
}

/* ─────────────────── CHOK JUFTLIKLARI (GRAF) ─────────────────── */

/** Butun andozaning chok grafi */
export interface SeamGraph {
  edges: SeamEdge[];
  pairs: SeamPair[];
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
