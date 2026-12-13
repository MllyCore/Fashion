/**
 * ATELIER.OS — Studio moduli (public API)
 * ========================================
 * Ilovaning qolgan qismi faqat shu fayl orqali studio'ga murojaat qiladi.
 * Studio ichki fayllarini tashqaridan import qilish taqiqlanadi.
 */

export { Studio } from "./Studio.tsx";
export type { SaqlanadiganLoyiha } from "./Studio.tsx";
export { useStudioStore, totalUnits } from "./store.ts";
export { defaultPieces } from "./data/pieces.ts";
export { MATO_PALITRASI, MATO_GURUHLARI, matoTopish, guruhRanglari } from "./data/fabrics.ts";
export type { MatoRangi } from "./data/fabrics.ts";
export { CW, CH, SNAP, TX, TOOLS, DRAW_COLORS } from "./config.ts";
export type { ToolId, ToolMeta, KorinishPreset } from "./config.ts";
export { snap, polygonArea, totalPieceArea, bbox } from "./lib/geometry.ts";
export { tracePath, drawPiece } from "./lib/draw.ts";
