/**
 * ATELIER.OS Studio — 2D geometriya yordamchilari
 * ================================================
 *
 * Tekshiruv uchun kerak bo'ladigan og'ir geometriya: kesishuv,
 * o'z-o'zini kesish, masofa. `geometry.ts` esa yengil (bbox, yuza) —
 * ularni bir-biriga aralashtirmaymiz, chunki `geometry.ts` har renderda
 * ishlatiladi.
 *
 * Sanoat talabi (E05): kontur o'zini kesmasligi SHART. Kesishgan
 * kontur — noto'g'ri yuza, kesish xatosi, tikuvchi uchun tushunarsiz.
 */

import type { AnchorPoint, Vec2 } from "../../shared/types.ts";

/* ═══════════════════════════ KESISHUV ═══════════════════════════ */

function orient(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function onSegment(a: Vec2, b: Vec2, c: Vec2): boolean {
  return (
    Math.min(a.x, b.x) - 1e-9 <= c.x && c.x <= Math.max(a.x, b.x) + 1e-9 &&
    Math.min(a.y, b.y) - 1e-9 <= c.y && c.y <= Math.max(a.y, b.y) + 1e-9
  );
}

/** Ikki segment kesishadimi (umumiy holat) */
export function segmentlarKesishadi(
  p1: Vec2, p2: Vec2, p3: Vec2, p4: Vec2,
): boolean {
  const d1 = orient(p3, p4, p1);
  const d2 = orient(p3, p4, p2);
  const d3 = orient(p1, p2, p3);
  const d4 = orient(p1, p2, p4);

  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  if (Math.abs(d1) < 1e-9 && onSegment(p3, p4, p1)) return true;
  if (Math.abs(d2) < 1e-9 && onSegment(p3, p4, p2)) return true;
  if (Math.abs(d3) < 1e-9 && onSegment(p1, p2, p3)) return true;
  if (Math.abs(d4) < 1e-9 && onSegment(p1, p2, p4)) return true;
  return false;
}

/**
 * Kontur o'zini kesadimi (E05).
 *
 * Anchor nuqtalari to'g'ri chiziqlar bilan bog'langan deb qaraladi.
 * Egri chiziqlar uchun ham bu yetarli aniqlik beradi, chunki egri
 * chiziq o'zini kesishi uchun oldin "xordasi" kesishadi.
 *
 * Qo'shni segmentlar (umumiy nuqtasi bor) tekshirilmaydi.
 */
export function contourSelfIntersects(anchors: AnchorPoint[], closed: boolean): boolean {
  const n = anchors.length;
  if (n < 4) return false;

  const segmentSoni = closed ? n : n - 1;

  for (let i = 0; i < segmentSoni; i++) {
    const a1 = anchors[i];
    const a2 = anchors[(i + 1) % n];

    for (let j = i + 1; j < segmentSoni; j++) {
      /* Qo'shni segmentlarni o'tkazib yuborish */
      if (j === i || j === (i + 1) % segmentSoni || (j + 1) % segmentSoni === i) continue;
      /* Yopiq konturda birinchi va oxirgi segment qo'shni */
      if (closed && i === 0 && j === segmentSoni - 1) continue;

      const b1 = anchors[j];
      const b2 = anchors[(j + 1) % n];

      if (segmentlarKesishadi(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

/* ═══════════════════════════ BO'LAKLAR ORASIDA ═══════════════════════════ */

/**
 * Ikki bo'lak konturlari kesishadimi (sahnada ustma-ust).
 * Bu xato emas — bo'laklar bir-birining ustida yotishi mumkin.
 * Lekin kesish (kesish mashinasi) uchun bu muhim.
 */
export function ikkitaKonturKesishadi(
  a: AnchorPoint[], b: AnchorPoint[],
): boolean {
  const na = a.length, nb = b.length;
  if (na < 2 || nb < 2) return false;
  for (let i = 0; i < na; i++) {
    for (let j = 0; j < nb; j++) {
      if (segmentlarKesishadi(a[i], a[(i + 1) % na], b[j], b[(j + 1) % nb])) {
        return true;
      }
    }
  }
  return false;
}

/* ═══════════════════════════ SNAP YORDAMCHI ═══════════════════════════ */

/** Nuqtadan segmentgacha eng qisqa masofa */
export function nuqtaSegmentMasofasi(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * Chevron (perpendikulyar) proyeksiyasi — qalam uchun.
 * Nuqta segmentga proyeksiyalanadi va agar yaqin bo'lsa qaytariladi.
 */
export function segmentgaProyeksiya(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-12) return { x: a.x, y: a.y };
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return { x: a.x + t * dx, y: a.y + t * dy };
}
