/**
 * ATELIER.OS Studio — Geometriya
 * ===============================
 * Lekalo o'lchovlari: maydon, chegara, snap.
 */

import type { PatternPiece } from "../../shared/types.ts";
import { SNAP } from "../config.ts";

/** Qiymatni snap qadamiga yaxlitlash */
export const snap = (v: number): number => Math.round(v / SNAP) * SNAP;

/** Ko'pburchak yuzasi (Shoelace formulasi) — mm² */
export function polygonArea(pts: { x: number; y: number }[]): number {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  }
  return Math.abs(a / 2);
}

/** Barcha yopiq bo'laklarning umumiy yuzasi — m² */
export function totalPieceArea(pieces: PatternPiece[]): number {
  return pieces
    .filter((p) => p.closed && p.anchors.length >= 3)
    .reduce((s, p) => s + polygonArea(p.anchors), 0) / 1_000_000;
}

/** Bo'lakning chegaralovchi to'rtburchagi */
export function bbox(p: PatternPiece) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  if (!p || !Array.isArray(p.anchors) || p.anchors.length === 0) {
    return { x0: 0, y0: 0, x1: 0, y1: 0, w: 0, h: 0, cx: 0, cy: 0 };
  }
  p.anchors.forEach((a) => {
    x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y);
    x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y);
  });
  return {
    x0, y0, x1, y1,
    w: x1 - x0, h: y1 - y0,
    cx: (x0 + x1) / 2, cy: (y0 + y1) / 2,
  };
}
