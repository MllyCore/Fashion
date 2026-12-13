/**
 * ATELIER.OS Studio — Marker hisobi (joylashtirish optimizatori)
 * ===============================================================
 * Berilgan razmerlar nisbati uchun bo'laklarni mato ruloniga
 * bottom-left greedy usulida joylashtirib, marker uzunligini va
 * mato bandlik foizini hisoblaydi.
 *
 * Bu Excel + Canva qila olmaydigan hisob: haqiqiy geometriya,
 * haqiqiy joylashtirish — ishlab chiqarishga topshirishdan oldin
 * marker uzunligini oldindan bilish uchun.
 *
 * Usul: shelf (ravon) bottom-left — balandlik bo'yicha kamayish
 * tartibida joylashtirish. Har bir «toplam» = bitta razmer to'plami.
 */

import type { PatternPiece } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";

export interface MarkerJoylashuv {
  id: string;
  label: string;
  /** Past chap burchak (mm) */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MarkerNatija {
  /** Marker uzunligi (mm) */
  uzunlikMm: number;
  /** Mato eni (mm) */
  enMm: number;
  /** Mato bandlik foizi (0..1) */
  bandlik: number;
  /** Joylashtirilgan nusxalar */
  joylashuv: MarkerJoylashuv[];
  /** Necha to'plam joylashtirildi */
  toplamlar: number;
  /** Sig'magan nusxalar soni (mato eni tor bo'lsa) */
  sigmagan: number;
}

/** Aylantirilgan bo'lakning eng kichik to'rtburchagi (mm) */
function olcham(p: PatternPiece): { w: number; h: number } {
  const b = bbox(p);
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    w: b.w * cos + b.h * sin,
    h: b.w * sin + b.h * cos,
  };
}

/**
 * Marker hisoblash.
 * @param pieces — lekalo bo'laklari (o'lcham uchun)
 * @param toplamlar — necha to'plam (razmerlar nisbati yig'indisi, masalan 1:2:3:1:1 = 8)
 * @param enMm — mato eni (mm), standart 1500
 */
export function markerHisobla(pieces: PatternPiece[], toplamlar: number, enMm = 1500): MarkerNatija {
  const koRinadigan = pieces.filter((p) => !p.hidden && p.closed && p.anchors.length >= 3);
  const joylashuv: MarkerJoylashuv[] = [];
  let sigmagan = 0;

  /* Nusxalar ro'yxati: har to'plam uchun har bir bo'lak */
  interface Nusxa { id: string; label: string; w: number; h: number; }
  const nusxalar: Nusxa[] = [];
  const n = Math.max(1, Math.round(toplamlar));
  for (let t = 0; t < n; t++) {
    koRinadigan.forEach((p) => {
      const { w, h } = olcham(p);
      nusxalar.push({ id: `${p.id}#${t + 1}`, label: p.label, w, h });
    });
  }

  /* Balandlik bo'yicha kamayish — shelf bottom-left */
  nusxalar.sort((a, b) => b.h - a.h || b.w - a.w);

  let shelfY = 0;       // joriy ravonning pastki cheti
  let shelfH = 0;       // joriy ravon balandligi
  let cursorX = 0;      // joriy ravondagi x
  let yuqoriY = 0;      // eng yuqori nuqta

  for (const nu of nusxalar) {
    let w = nu.w;
    let h = nu.h;
    /* Agar eni sig'masa — 90° aylantirib ko'rish */
    if (w > enMm && h <= enMm) {
      [w, h] = [h, w];
    }
    if (w > enMm) {
      sigmagan++;
      continue;
    }
    if (cursorX + w > enMm) {
      // yangi ravon
      shelfY += shelfH;
      shelfH = 0;
      cursorX = 0;
    }
    joylashuv.push({ id: nu.id, label: nu.label, x: cursorX, y: shelfY, w, h });
    cursorX += w;
    shelfH = Math.max(shelfH, h);
    yuqoriY = Math.max(yuqoriY, shelfY + h);
  }

  const uzunlikMm = yuqoriY;
  const bandlikYuza = joylashuv.reduce((s, j) => s + j.w * j.h, 0);
  const jamiYuza = enMm * Math.max(uzunlikMm, 1);

  return {
    uzunlikMm,
    enMm,
    bandlik: jamiYuza > 0 ? bandlikYuza / jamiYuza : 0,
    joylashuv,
    toplamlar: n,
    sigmagan,
  };
}
