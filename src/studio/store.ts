/**
 * ATELIER.OS — Studio Holati (Zustand)
 * =======================================
 * Faqat 3D Studio / CAD moduliga tegishli holat.
 * Backend bilan aloqa faqat services/api.ts orqali o'tadi.
 */

import { create } from "zustand";
import type {
  PatternPiece,
  FreeStroke,
  GarmentType,
  SizeMap,
  CalcResult,
  AnchorPoint,
  SeamGraph,
  SizeKey,
  SeamPair,
} from '../shared/types.ts';
import { SIZE_KEYS } from '../shared/types.ts';
import { gradatsiyaQil } from './lib/grading.ts';
import { defaultPieces } from './data/pieces.ts';

/** Yangi loyiha qaysi holatdan boshlanadi */
export const BOSHLANGICH_TUR: GarmentType = "tshirt";
export const BOSHLANGICH_RANG = "#ece8df";
export const BOSHLANGICH_RANG_NOMI = "Raw Cotton";

/** Standart razmer matritsasi */

const STANDART_RAZMERLAR: SizeMap = {
  XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20,
};

interface StudioState {
  /* ── Kiyim konfiguratsiyasi ── */
  garmentType: GarmentType;        // Kiyim turi
  fabricColorHex: string;          // Mato rangi (hex)
  fabricColorName: string;         // Mato rangi nomi
  sizes: SizeMap;                  // Ishlab chiqarish hajmi (razmer → dona)
  /** Andoza razmeri (tana jadvali uchun) — ishlab chiqarish donasidan alohida */
  razmer: SizeKey;

  /* ── Chok grafi (andoza = graf) ── */
  seamGraph: SeamGraph;            // Chekkalar + juftliklar
  seamPairlarKo_rinadi: boolean;   // Chok juftliklari ko'rinsinmi

  /* ── CAD lekalo bo'laklari ── */
  pieces: PatternPiece[];          // Lekalo bo'laklari
  /** Foydalanuvchi o'zi chizdimi? `false` — shablon andoza (GLB ustuvor) */
  ozChizgan: boolean;
  selectedPieceId: string | null;  // Tanlangan bo'lak ID
  selectedAnchorIdx: number;       // Tanlangan nuqta indeksi

  /* ── Erkin chiziqlar ── */
  strokes: FreeStroke[];           // Freehand chiziqlar

  /* ── ML natija ── */
  calcResult: CalcResult | null;   // Hisoblash natijasi
  calcBusy: boolean;               // Hisoblash jarayondami

  /* ── 2D → 3D ko'rinish ──
     Foydalanuvchi avval chizmani ko'radi (2D), keyin «3D ko'rinish»
     tugmasini bosadi va 3D sahna ochiladi. Ikkalasi bir vaqtda
     ko'rsatilsa, chizma ustida 3D paneli joy egallab qoladi. */
  korinishRejimi: "2d" | "3d";
  /** 3D ko'rinish qurilmoqdami (animatsiya ko'rsatiladi) */
  modelYaratilmoqda: boolean;
  /** 3D da maneken ko'rinsinmi? (icon tugmasi bilan almashadi) */
  manekenKorinadi: boolean;

  /* ── Ko'rsatish sozlamalari ── */
  showSeamAllowance: boolean;      // Chok paylayi ko'rsatish
  showGrainlines: boolean;         // Ip yo'nalishi ko'rsatish
  showGrid: boolean;               // Grid ko'rsatish
  showMeasurements: boolean;       // O'lchovlar ko'rsatish

  /* ── Amallar ── */
  setGarmentType: (tur: GarmentType) => void;
  /** 2D chizma → 3D ko'rinish (animatsiya bilan) */
  uchOlchamgaOt: () => void;
  /** 3D model qurilib bo'ldi — animatsiya yopiladi */
  modelTayyor: () => void;
  /** 2D chizmaga qaytish */
  ikkiOlchamgaOt: () => void;
  /** Maneken ko'rinishini almashtirish (bilan / manikensiz) */
  manekenAlmashtir: () => void;
  setFabricColor: (hex: string, nom: string) => void;
  setSizes: (yangilar: Partial<SizeMap>) => void;
  /** Andoza razmerini o'zgartirish */
  setRazmer: (r: SizeKey) => void;

  /* ── Gradatsiya (razmerlar qatori) ── */
  /** Bazaviy razmer — boshqa razmerlar shundan hosil qilinadi */
  bazaRazmer: SizeKey;
  /** Bazaviy bo'laklar (gradatsiya manbai) */
  bazaPieces: PatternPiece[] | null;
  /** Baza razmerini o'rnatish va qatorni qayta hisoblash */
  setBazaRazmer: (r: SizeKey) => void;
  /** Joriy andozani baza sifatida qabul qilish */
  bazaniYangila: () => void;
  /** Boshqa razmerga o'tish — geometriya gradatsiyadan olinadi */
  razmergaOt: (r: SizeKey) => void;

  /* ── Chok grafi amallari ── */
  setSeamGraph: (g: SeamGraph) => void;
  /** Chok juftligini qo'shish */
  addSeamPair: (p: SeamPair) => void;
  /** Chok juftligini o'chirish */
  removeSeamPair: (id: string) => void;
  /** Chok juftligini yangilash (ease / tolerance) */
  updateSeamPair: (id: string, ozgarish: Partial<SeamPair>) => void;
  /** Ko'rinishni almashtirish */
  toggleSeamPairs: () => void;
  /** Bo'lak o'chirilganda unga tegishli choklarni tozalash */
  tozalaChoklar: () => void;

  setPieces: (bo_laklar: PatternPiece[]) => void;
  /** Foydalanuvchi o'zi chizganini belgilash (shablondan ajratish) */
  belgilaChizilgan: () => void;
  updatePiece: (id: string, ozgarish: Partial<PatternPiece>) => void;
  updateAnchor: (bo_lakId: string, idx: number, ozgarish: Partial<AnchorPoint>) => void;
  addAnchor: (bo_lakId: string, nuqta: AnchorPoint) => void;
  deleteAnchor: (bo_lakId: string, idx: number) => void;
  closePiece: (id: string) => void;
  selectPiece: (id: string | null) => void;
  selectAnchor: (idx: number) => void;

  addStroke: (chiziq: FreeStroke) => void;
  updateLastStrokePoint: (nuqta: { x: number; y: number }) => void;
  deleteStrokesNear: (x: number, y: number, radius: number) => void;
  clearStrokes: () => void;

  setCalcResult: (natija: CalcResult | null, band?: boolean) => void;

  toggleSeam: () => void;
  toggleGrain: () => void;
  toggleGrid: () => void;
  toggleMeasure: () => void;

  resetProject: () => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  garmentType: "tshirt",
  fabricColorHex: "#ece8df",
  fabricColorName: "Raw Cotton",
  sizes: { ...STANDART_RAZMERLAR },
  razmer: "M",
  bazaRazmer: "M",
  bazaPieces: null,
  seamGraph: { edges: [], pairs: [] },
  seamPairlarKo_rinadi: true,
  pieces: defaultPieces("tshirt"),
  /* Foydalanuvchi o'zi chizganmi? `defaultPieces` — shablon, u GLB modelni
     bloklamasligi kerak. Faqat DASTLABKI generatsiya — foydalanuvchi
     hech narsa chizmagan. */
  ozChizgan: false,
  korinishRejimi: "2d",
  modelYaratilmoqda: false,
  manekenKorinadi: true,
  selectedPieceId: "front",
  selectedAnchorIdx: -1,
  strokes: [],
  calcResult: null,
  calcBusy: false,
  showSeamAllowance: true,
  showGrainlines: true,
  showGrid: true,
  showMeasurements: false,

  /* Kiyim turini o'zgartirish — lekalo bo'laklari qayta yuklanadi */
  setGarmentType: (tur) => set({
    garmentType: tur,
    pieces: defaultPieces(tur),
    ozChizgan: false,
    /* Kiyim turi almashganda 2D chizmaga qaytamiz — foydalanuvchi
       yangi andozani avval ko'rib, keyin 3D ga o'tadi. */
    korinishRejimi: "2d",
    modelYaratilmoqda: false,
    selectedPieceId: "front",
    selectedAnchorIdx: -1,
    /* Yangi andoza — eski chok juftliklari ma'nosiz */
    seamGraph: { edges: [], pairs: [] },
  }),

  /* Mato rangini o'zgartirish */
  setFabricColor: (hex, nom) => set({ fabricColorHex: hex, fabricColorName: nom }),

  /* Razmer matritsasini yangilash */
  setSizes: (yangilar) => set((h) => ({
    sizes: { ...h.sizes, ...yangilar } as SizeMap,
  })),

  /* Andoza razmeri */
  setRazmer: (r) => set({ razmer: r }),

  /* ── GRADATSIYA ──
     Sanoat tamoyili: bitta bazaviy razmer chiziladi, qolganlari undan
     hosil qilinadi. Shuning uchun `bazaPieces` — «ota» andoza, u hech
     qachon gradatsiya bilan o'zgartirilmaydi. `razmergaOt` esa bazadan
     yangi nusxa yaratadi.

     Bu muhim: agar baza o'rniga joriy `pieces` dan gradatsiya qilinsa,
     M→L→XL qilganda xatolar yig'ilib ketadi (har safar ustiga qo'shiladi). */
  setBazaRazmer: (r) => set((h) => {
    /* Baza o'zgargan — joriy razmer YANGI bazadan qayta hisoblanadi.
       Aks holda andoza eski (noto'g'ri) bazaga bog'lanib qoladi. */
    const baza = h.bazaPieces ?? h.pieces;
    return {
      bazaRazmer: r,
      bazaPieces: baza,
      pieces: r === h.razmer ? baza : gradatsiyaQil(baza, r, h.razmer).pieces,
      selectedAnchorIdx: -1,
    };
  }),

  bazaniYangila: () => set((h) => ({
    bazaPieces: h.pieces,
    bazaRazmer: h.razmer,
  })),

  razmergaOt: (r) => set((h) => {
    if (r === h.razmer) return h;
    const baza = h.bazaPieces ?? h.pieces;
    const bazaR = h.bazaPieces ? h.bazaRazmer : h.razmer;
    const natija = gradatsiyaQil(baza, bazaR, r);
    return {
      razmer: r,
      pieces: natija.pieces,
      bazaPieces: baza,
      bazaRazmer: bazaR,
      /* Tanlov indekslari yangi geometriyada ham amal qiladi (id lar saqlanadi) */
      selectedAnchorIdx: -1,
    };
  }),

  /* ── Chok grafi ── */
  setSeamGraph: (g) => set({ seamGraph: g }),
  addSeamPair: (p) => set((h) => ({
    seamGraph: { ...h.seamGraph, pairs: [...h.seamGraph.pairs, p] },
  })),
  removeSeamPair: (id) => set((h) => ({
    seamGraph: {
      ...h.seamGraph,
      pairs: h.seamGraph.pairs.filter((p) => p.id !== id),
    },
  })),
  updateSeamPair: (id, ozgarish) => set((h) => ({
    seamGraph: {
      ...h.seamGraph,
      pairs: h.seamGraph.pairs.map((p) => (p.id === id ? { ...p, ...ozgarish } : p)),
    },
  })),
  toggleSeamPairs: () => set((h) => ({ seamPairlarKo_rinadi: !h.seamPairlarKo_rinadi })),

  /* Bo'lak o'chirilganda unga tegishli choklarni tozalash.
     Aks holda grafi "o'lik" chekkalarga ishora qilib qoladi. */
  tozalaChoklar: () => set((h) => {
    const bor = new Set(h.pieces.map((p) => p.id));
    const pairs = h.seamGraph.pairs.filter(
      (pr) => bor.has(pr.a.pieceId) && bor.has(pr.b.pieceId),
    );
    if (pairs.length === h.seamGraph.pairs.length) return h;
    return { seamGraph: { ...h.seamGraph, pairs } };
  }),

  setPieces: (bo_laklar) => set({ pieces: bo_laklar }),

  /* Foydalanuvchi chizgan — endi andoza shablon emas, o'z ishi */
  belgilaChizilgan: () => set({ ozChizgan: true }),

  /* ── 2D chizma → 3D ko'rinish ──
     Foydalanuvchi «3D ko'rinish» tugmasini bosganda avval `modelYaratilmoqda`
     yonadi — UI 5–7 s animatsiya ko'rsatadi, keyin `modelTayyor()` bilan
     haqiqiy sahna ochiladi. Bu «creating model» tuyg'usini beradi va
     120 000 uchburchakli GLB yuklanayotganda bo'sh sahna ko'rinmaydi. */
  uchOlchamgaOt: () => set({ korinishRejimi: "3d", modelYaratilmoqda: true }),
  modelTayyor: () => set({ modelYaratilmoqda: false }),
  ikkiOlchamgaOt: () => set({ korinishRejimi: "2d", modelYaratilmoqda: false }),
  manekenAlmashtir: () => set((h) => ({ manekenKorinadi: !h.manekenKorinadi })),

  /* Bo'lak xususiyatlarini yangilash */
  updatePiece: (id, ozgarish) => set((h) => ({
    pieces: h.pieces.map(b => b.id === id ? { ...b, ...ozgarish } : b),
  })),

  /* Anchor nuqtasini yangilash */
  updateAnchor: (bo_lakId, idx, ozgarish) => set((h) => ({
    pieces: h.pieces.map(b =>
      b.id === bo_lakId
        ? { ...b, anchors: b.anchors.map((n, i) => i === idx ? { ...n, ...ozgarish } : n) }
        : b
    ),
  })),

  /* Yangi anchor nuqta qo'shish */
  addAnchor: (bo_lakId, nuqta) => set((h) => ({
    pieces: h.pieces.map(b =>
      b.id === bo_lakId ? { ...b, anchors: [...b.anchors, nuqta] } : b
    ),
  })),

  /* Anchor nuqtani o'chirish */
  deleteAnchor: (bo_lakId, idx) => set((h) => ({
    pieces: h.pieces.map(b =>
      b.id === bo_lakId
        ? { ...b, anchors: b.anchors.filter((_, i) => i !== idx) }
        : b
    ),
    selectedAnchorIdx: -1,
  })),

  /* Lekalo konturini yopish */
  closePiece: (id) => set((h) => ({
    pieces: h.pieces.map(b => b.id === id ? { ...b, closed: true } : b),
  })),

  selectPiece: (id) => set({ selectedPieceId: id, selectedAnchorIdx: -1 }),
  selectAnchor: (idx) => set({ selectedAnchorIdx: idx }),

  /* Erkin chiziq qo'shish */
  addStroke: (chiziq) => set((h) => ({ strokes: [...h.strokes, chiziq] })),

  /* Oxirgi chiziqqa yangi nuqta qo'shish */
  updateLastStrokePoint: (nuqta) => set((h) => {
    if (!h.strokes.length) return h;
    const yangilangan = [...h.strokes];
    const oxirgi = { ...yangilangan[yangilangan.length - 1] };
    oxirgi.points = [...oxirgi.points, nuqta];
    yangilangan[yangilangan.length - 1] = oxirgi;
    return { strokes: yangilangan };
  }),

  /* Yaqin chiziqlarni o'chirish */
  deleteStrokesNear: (x, y, radius) => set((h) => ({
    strokes: h.strokes.filter(ch =>
      !ch.points.some(n => Math.hypot(n.x - x, n.y - y) < radius)
    ),
  })),

  clearStrokes: () => set({ strokes: [] }),

  /* ML hisoblash natijasini yangilash */
  setCalcResult: (natija, band = false) => set({ calcResult: natija, calcBusy: band }),

  /* Ko'rsatish sozlamalari */
  toggleSeam:    () => set(h => ({ showSeamAllowance: !h.showSeamAllowance })),
  toggleGrain:   () => set(h => ({ showGrainlines: !h.showGrainlines })),
  toggleGrid:    () => set(h => ({ showGrid: !h.showGrid })),
  toggleMeasure: () => set(h => ({ showMeasurements: !h.showMeasurements })),

  /**
   * Loyihani BOSHLANG'ICH holatga qaytarish.
   *
   * ILGARI faqat `pieces` ni `h.garmentType` bo'yicha tiklaydi, ya'ni
   * kiyim turi va mato rangi O'ZGARMAYDI. Natijada «Yangi loyiha»
   * bosilganda oldingi loyihaning kiyimi (masalan puffer) qolib ketardi
   * va yangi loyiha ham puffer bo'lib saqlanardi — barcha loyihalar
   * bir xil ko'rinishining asosiy sababi.
   *
   * Endi to'liq tozalanadi: tur, rang, razmerlar, bo'laklar, chiziqlar.
   */
  resetProject: () => set(() => ({
    garmentType: BOSHLANGICH_TUR,
    fabricColorHex: BOSHLANGICH_RANG,
    fabricColorName: BOSHLANGICH_RANG_NOMI,
    sizes: { ...STANDART_RAZMERLAR },
    razmer: "M",
  bazaRazmer: "M",
  bazaPieces: null,
    seamGraph: { edges: [], pairs: [] },
    pieces: defaultPieces(BOSHLANGICH_TUR),
    strokes: [],
    selectedPieceId: "front",
    selectedAnchorIdx: -1,
    calcResult: null,
  })),
}));

/* ─────────────────── Yordamchi funksiyalar ─────────────────── */

/** Jami dona sonini hisoblash */
export const totalUnits = (razmerlar: SizeMap): number =>
  SIZE_KEYS.reduce((s, k) => s + (razmerlar[k] ?? 0), 0);
