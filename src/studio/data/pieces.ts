/**
 * ATELIER.OS — Standart Lekalo Bo'laklari
 * ==========================================
 * Har bir kiyim turi uchun tayyor lekalo bo'laklari.
 * Lectra Modaris va Gerber AccuMark kutubxonalariga o'xshash tuzilma.
 */

import type { PatternPiece, GarmentType } from '../../shared/types.ts';

let _uid = 1;
const uid = (prefix: string) => `${prefix}_${_uid++}`;

/* ─────────────────── Futbolka ─────────────────── */

function futbolkaOld(): PatternPiece {
  return {
    id: "front", label: "OLD PANEL", closed: true,
    fill: "rgba(15,76,92,0.08)", ox: 60, oy: 60,
    rotation: 0, seamAllowance: 10, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 200, y: 40 },
      { id: uid("a"), x: 80, y: 68, cpOut: { x: 60, y: 90 } },
      { id: uid("a"), x: 40, y: 200, cpIn: { x: 50, y: 155 } },
      { id: uid("a"), x: 58, y: 278, notch: true },
      { id: uid("a"), x: 98, y: 268 },
      { id: uid("a"), x: 88, y: 590 },
      { id: uid("a"), x: 78, y: 695 },
      { id: uid("a"), x: 338, y: 695 },
      { id: uid("a"), x: 328, y: 590 },
      { id: uid("a"), x: 318, y: 268 },
      { id: uid("a"), x: 358, y: 278, notch: true },
      { id: uid("a"), x: 376, y: 200, cpIn: { x: 368, y: 155 } },
      { id: uid("a"), x: 336, y: 68, cpOut: { x: 356, y: 90 } },
      { id: uid("a"), x: 216, y: 40 },
    ],
  };
}

function futbolkaOrqa(): PatternPiece {
  return { ...futbolkaOld(), id: "back", label: "ORQA PANEL", fill: "rgba(22,105,122,0.08)", ox: 490, oy: 60 };
}

function yeng(tur: GarmentType, taraf: "L" | "R"): PatternPiece {
  const yuqori = tur === "jacket" ? 1.5 : tur === "shirt" ? 1.2 : 1.0;
  const nomTaraf = taraf === "L" ? "CHAP" : "O'NG";
  return {
    id: `sleeve_${taraf.toLowerCase()}`, label: `${nomTaraf} YENG`, closed: true,
    fill: "rgba(217,119,6,0.08)",
    ox: 940, oy: taraf === "L" ? 60 : 530,
    rotation: 0, seamAllowance: 8, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 105, y: 20, cpOut: { x: 55, y: 42 } },
      { id: uid("a"), x: 12, y: 140 * yuqori, cpIn: { x: 22, y: 82 * yuqori } },
      { id: uid("a"), x: 22, y: 390 * yuqori },
      { id: uid("a"), x: 198, y: 390 * yuqori },
      { id: uid("a"), x: 208, y: 140 * yuqori, cpIn: { x: 198, y: 82 * yuqori }, cpOut: { x: 198, y: 82 * yuqori } },
      { id: uid("a"), x: 118, y: 20, cpIn: { x: 168, y: 42 } },
    ],
  };
}

function yoqa(ox: number, oy: number): PatternPiece {
  return {
    id: "collar", label: "YOQA", closed: true,
    fill: "rgba(100,116,139,0.08)", ox, oy,
    rotation: 0, seamAllowance: 6, grainAngle: 90,
    anchors: [
      { id: uid("a"), x: 0, y: 25 },
      { id: uid("a"), x: 25, y: 0 },
      { id: uid("a"), x: 180, y: 0 },
      { id: uid("a"), x: 200, y: 25 },
      { id: uid("a"), x: 180, y: 55 },
      { id: uid("a"), x: 25, y: 55 },
    ],
  };
}

function manjet(taraf: "L" | "R", ox: number): PatternPiece {
  const nomTaraf = taraf === "L" ? "CHAP" : "O'NG";
  return {
    id: `cuff_${taraf.toLowerCase()}`, label: `${nomTaraf} MANJET`, closed: true,
    fill: "rgba(100,116,139,0.08)", ox, oy: 420,
    rotation: 0, seamAllowance: 6, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 150, y: 0 },
      { id: uid("a"), x: 150, y: 48 },
      { id: uid("a"), x: 0, y: 48 },
    ],
  };
}

/* ─────────────────── Jaket ─────────────────── */

function jaketOld(taraf: "L" | "R"): PatternPiece {
  const nomTaraf = taraf === "L" ? "CHAP" : "O'NG";
  const xOffset = taraf === "L" ? 60 : 420;
  return {
    id: `front_${taraf.toLowerCase()}`, label: `${nomTaraf} OLD`, closed: true,
    fill: "rgba(15,76,92,0.08)", ox: xOffset, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 180, y: 30 },
      { id: uid("a"), x: 60, y: 55, cpOut: { x: 40, y: 80 } },
      { id: uid("a"), x: 20, y: 180, cpIn: { x: 30, y: 130 } },
      { id: uid("a"), x: 40, y: 300, notch: true },
      { id: uid("a"), x: 70, y: 290 },
      { id: uid("a"), x: 60, y: 650 },
      { id: uid("a"), x: 50, y: 800 },
      { id: uid("a"), x: 230, y: 800 },
      { id: uid("a"), x: 220, y: 650 },
      { id: uid("a"), x: 210, y: 290 },
      { id: uid("a"), x: 230, y: 300, notch: true },
      { id: uid("a"), x: 240, y: 180, cpIn: { x: 232, y: 130 } },
      { id: uid("a"), x: 200, y: 55, cpOut: { x: 220, y: 80 } },
    ],
  };
}

function jaketOrqa(): PatternPiece {
  return {
    id: "back", label: "ORQA PANEL", closed: true,
    fill: "rgba(22,105,122,0.08)", ox: 790, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 230, y: 30 },
      { id: uid("a"), x: 60, y: 55 },
      { id: uid("a"), x: 20, y: 180 },
      { id: uid("a"), x: 40, y: 300, notch: true },
      { id: uid("a"), x: 60, y: 800 },
      { id: uid("a"), x: 400, y: 800 },
      { id: uid("a"), x: 420, y: 300, notch: true },
      { id: uid("a"), x: 440, y: 180 },
      { id: uid("a"), x: 400, y: 55 },
      { id: uid("a"), x: 250, y: 30 },
    ],
  };
}

function astar(): PatternPiece {
  return {
    id: "lining", label: "ASTAR", closed: true,
    fill: "rgba(148,163,184,0.06)", ox: 1300, oy: 60,
    rotation: 0, seamAllowance: 10, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 0, y: 0 }, { id: uid("a"), x: 230, y: 0 },
      { id: uid("a"), x: 230, y: 740 }, { id: uid("a"), x: 0, y: 740 },
    ],
  };
}

/* ─────────────────── Asosiy eksport funksiyasi ─────────────────── */

/**
 * Kiyim turi bo'yicha standart lekalo bo'laklarini qaytaradi.
 * Lectra Modaris kutubxonasiga o'xshash.
 */
export function defaultPieces(tur: GarmentType): PatternPiece[] {
  switch (tur) {
    case "tshirt":
      return [
        futbolkaOld(), futbolkaOrqa(),
        yeng("tshirt", "L"), yeng("tshirt", "R"),
        yoqa(1200, 60),
      ];
    case "shirt":
      return [
        futbolkaOld(), futbolkaOrqa(),
        yeng("shirt", "L"), yeng("shirt", "R"),
        yoqa(1200, 60), manjet("L", 1200), manjet("R", 1370),
      ];
    case "jacket":
      return [
        jaketOld("L"), jaketOld("R"), jaketOrqa(),
        yeng("jacket", "L"), yeng("jacket", "R"),
        astar(), yoqa(1600, 60),
      ];
    case "puffer_jacket":
      return [
        futbolkaOld(), futbolkaOrqa(),
        yeng("jacket", "L"), yeng("jacket", "R"),
        yoqa(1600, 90),
      ];
    case "shorts_chain":
      return [
        futbolkaOld(), futbolkaOrqa(),
        yoqa(1000, 50),
      ];
    case "v_neck_sweater":
      return [
        futbolkaOld(), futbolkaOrqa(),
        yeng("shirt", "L"), yeng("shirt", "R"),
        yoqa(1100, 55),
      ];
  }
}
