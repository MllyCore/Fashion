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

/**
 * Bo'lakni bo'ylama uzaytirish/qisqartirish — GRADING usuli.
 * ---------------------------------------------------------
 * Professional CAD (Lectra/Gerber/Optitex) da uzunlik o'zgarishi
 * BITTA chetga ta'sir qiladi, ikkinchisi qimirlamaydi:
 *
 *   · Etak / yeng uchi  → pastki (max Y) chet suriladi
 *   · Yelka / bo'yin    → yuqori (min Y) chet qotib turadi
 *
 * Har bir nuqta chetdan masofasiga qarab proporsional siljiydi,
 * ya'ni kontur shakli buzilmaydi — faqat cho'ziladi.
 * Anchor `notch`, `seamMark` kabi belgilar saqlanadi.
 *
 * @param p        Bo'lak
 * @param deltaMm  Musbat = uzaytirish, manfiy = qisqartirish
 * @param tomon    Qaysi chet harakatlanadi (standart: past)
 */
export function uzunlikOzgartir(
  p: PatternPiece,
  deltaMm: number,
  tomon: "past" | "yuqori" = "past",
): PatternPiece {
  if (!p?.anchors?.length || !Number.isFinite(deltaMm) || deltaMm === 0) return p;

  const b = bbox(p);
  const h = b.h;
  if (h <= 0.5) return p; // degenerativ bo'lak — tegmaymiz

  /* Siljish vazni: harakatlanuvchi chetda 1, qotgan chetda 0.
     `t` — nuqtaning yuqoridan pastga nisbiy o'rni (0 = yuqori chet).

       · past chet harakatlanadi  → vazn = t      (pastda 1)
       · yuqori chet harakatlanadi → vazn = 1 - t (yuqorida 1)

     Yo'l (delta) Y o'qi bo'ylab beriladi va Y pastga qarab o'sadi,
     shuning uchun yuqori chet siljishi teskari ishorada bo'ladi. */
  const ishora = tomon === "past" ? 1 : -1;
  const vazn = (a: { y: number }): number => {
    const t = Math.min(1, Math.max(0, (a.y - b.y0) / h));
    return tomon === "past" ? t : 1 - t;
  };

  const anchors = p.anchors.map((a) => {
    const siljish = deltaMm * ishora * vazn(a);
    if (siljish === 0) return a;
    const yangi: typeof a = { ...a, y: a.y + siljish };
    /* Bezier nazorat nuqtalari ham birga siljiydi — aks holda egri buziladi */
    if (a.cpIn) yangi.cpIn = { x: a.cpIn.x, y: a.cpIn.y + siljish };
    if (a.cpOut) yangi.cpOut = { x: a.cpOut.x, y: a.cpOut.y + siljish };
    return yangi;
  });

  return { ...p, anchors };
}

/**
 * Uzunlik o'zgarishini tekshirish — xavfsiz chegaralar.
 * Qisqartirishda bo'lak balandligining 80% idan oshib ketmaslik kerak,
 * aks holda kontur o'z-o'zini kesib tashlaydi.
 */
export function uzunlikXavfsiz(p: PatternPiece, deltaMm: number): boolean {
  const b = bbox(p);
  if (deltaMm >= 0) return true;
  return Math.abs(deltaMm) < b.h * 0.8;
}
