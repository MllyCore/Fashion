/**
 * TexFlow CAD — Studio State (Zustand)
 *
 * Bu store faqat 3D Studio / CAD moduliga tegishli.
 * Backend bilan aloqa faqat `services/api.ts` orqali o'tadi.
 */

import { create } from "zustand";
import type { PatternPiece, FreeStroke, GarmentType, SizeMap, CalcResult, AnchorPoint } from "../types";
import { GARMENTS, SIZE_KEYS } from "../types";
import { defaultPieces } from "./defaultPieces";

export interface StudioState {
  /* — Garment config — */
  garmentType: GarmentType;
  fabricColorHex: string;
  fabricColorName: string;
  sizes: SizeMap;

  /* — Pattern pieces — */
  pieces: PatternPiece[];
  selectedPieceId: string | null;
  selectedAnchorIdx: number;

  /* — Artwork / print — */
  strokes: FreeStroke[];

  /* — ML result — */
  calcResult: CalcResult | null;
  calcBusy: boolean;

  /* — UI toggles — */
  showSeamAllowance: boolean;
  showGrainlines: boolean;
  showGrid: boolean;
  showMeasurements: boolean;

  /* — Actions — */
  setGarmentType: (g: GarmentType) => void;
  setFabricColor: (hex: string, name: string) => void;
  setSizes: (s: Partial<SizeMap>) => void;
  setPieces: (p: PatternPiece[]) => void;
  updatePiece: (id: string, patch: Partial<PatternPiece>) => void;
  updateAnchor: (pieceId: string, idx: number, patch: Partial<AnchorPoint>) => void;
  addAnchor: (pieceId: string, anchor: AnchorPoint) => void;
  deleteAnchor: (pieceId: string, idx: number) => void;
  closePiece: (id: string) => void;
  selectPiece: (id: string | null) => void;
  selectAnchor: (idx: number) => void;
  addStroke: (s: FreeStroke) => void;
  updateLastStrokePoint: (pt: { x: number; y: number }) => void;
  deleteStrokesNear: (x: number, y: number, r: number) => void;
  clearStrokes: () => void;
  setCalcResult: (r: CalcResult | null, busy?: boolean) => void;
  toggleSeam: () => void;
  toggleGrain: () => void;
  toggleGrid: () => void;
  toggleMeasure: () => void;
  resetProject: () => void;
}

const DEFAULT_SIZES: SizeMap = { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 };
const DEFAULT_COLOR = { hex: "#ece8df", name: "Raw Cotton" };

export const useStudioStore = create<StudioState>((set) => ({
  garmentType: "tshirt",
  fabricColorHex: DEFAULT_COLOR.hex,
  fabricColorName: DEFAULT_COLOR.name,
  sizes: { ...DEFAULT_SIZES },
  pieces: defaultPieces("tshirt"),
  selectedPieceId: "front",
  selectedAnchorIdx: -1,
  strokes: [],
  calcResult: null,
  calcBusy: false,
  showSeamAllowance: true,
  showGrainlines: true,
  showGrid: true,
  showMeasurements: false,

  setGarmentType: (g) => set({ garmentType: g, pieces: defaultPieces(g), selectedPieceId: "front", selectedAnchorIdx: -1 }),
  setFabricColor: (hex, name) => set({ fabricColorHex: hex, fabricColorName: name }),
  setSizes: (s) => set((st) => ({ sizes: { ...st.sizes, ...s } as SizeMap })),

  setPieces: (pieces) => set({ pieces }),
  updatePiece: (id, patch) => set((st) => ({
    pieces: st.pieces.map((p) => p.id === id ? { ...p, ...patch } : p),
  })),
  updateAnchor: (pieceId, idx, patch) => set((st) => ({
    pieces: st.pieces.map((p) =>
      p.id === pieceId
        ? { ...p, anchors: p.anchors.map((a, i) => i === idx ? { ...a, ...patch } : a) }
        : p,
    ),
  })),
  addAnchor: (pieceId, anchor) => set((st) => ({
    pieces: st.pieces.map((p) =>
      p.id === pieceId ? { ...p, anchors: [...p.anchors, anchor] } : p,
    ),
  })),
  deleteAnchor: (pieceId, idx) => set((st) => ({
    pieces: st.pieces.map((p) =>
      p.id === pieceId ? { ...p, anchors: p.anchors.filter((_, i) => i !== idx) } : p,
    ),
    selectedAnchorIdx: -1,
  })),
  closePiece: (id) => set((st) => ({
    pieces: st.pieces.map((p) => p.id === id ? { ...p, closed: true } : p),
  })),
  selectPiece: (id) => set({ selectedPieceId: id, selectedAnchorIdx: -1 }),
  selectAnchor: (idx) => set({ selectedAnchorIdx: idx }),

  addStroke: (s) => set((st) => ({ strokes: [...st.strokes, s] })),
  updateLastStrokePoint: (pt) => set((st) => {
    if (!st.strokes.length) return st;
    const updated = [...st.strokes];
    const last = { ...updated[updated.length - 1] };
    last.points = [...last.points, pt];
    updated[updated.length - 1] = last;
    return { strokes: updated };
  }),
  deleteStrokesNear: (x, y, r) => set((st) => ({
    strokes: st.strokes.filter((s) => !s.points.some((p) => Math.hypot(p.x - x, p.y - y) < r)),
  })),
  clearStrokes: () => set({ strokes: [] }),
  setCalcResult: (r, busy = false) => set({ calcResult: r, calcBusy: busy }),
  toggleSeam: () => set((st) => ({ showSeamAllowance: !st.showSeamAllowance })),
  toggleGrain: () => set((st) => ({ showGrainlines: !st.showGrainlines })),
  toggleGrid: () => set((st) => ({ showGrid: !st.showGrid })),
  toggleMeasure: () => set((st) => ({ showMeasurements: !st.showMeasurements })),

  resetProject: () => set((st) => ({
    pieces: defaultPieces(st.garmentType),
    strokes: [],
    selectedPieceId: "front",
    selectedAnchorIdx: -1,
    calcResult: null,
  })),
}));

/* ─── Derived selectors ─── */
export const totalUnits = (sizes: SizeMap) =>
  SIZE_KEYS.reduce((s, k) => s + (sizes[k] ?? 0), 0);

export const garmentLabel = (g: GarmentType) => GARMENTS[g].labelUz;
