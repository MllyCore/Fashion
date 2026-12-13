/**
 * ATELIER.OS Studio — Loyiha JSON (bulut)
 * ========================================
 * Eksport formatidagi loyiha fayli (bo_laklar/nuqtalar — o'zbekcha kalitlar)
 * va uni qayta ochish (Bosh sahifa → bulut loyihasi).
 */

import type { PatternPiece, SizeMap, GarmentType, AnchorPoint } from "../../shared/types.ts";

export interface LoyihaJson {
  versiya: number;
  platforma: string;
  kod: string;
  yaratilgan: string;
  kiyimTuri: GarmentType | string;
  mato: { nom: string; hex: string };
  razmerlar: SizeMap | Record<string, number>;
  olcham: { w: number; h: number; birlik: string };
  bo_laklar: {
    id: string;
    nom: string;
    yopiq: boolean;
    x: number;
    y: number;
    aylantirish: number;
    chokPaylayi: number;
    ipYonalishi: number;
    korinadi: boolean;
    nuqtalar: {
      id: string;
      x: number;
      y: number;
      cpIn: { x: number; y: number } | null;
      cpOut: { x: number; y: number } | null;
      notch: boolean;
    }[];
  }[];
}

/** Sahna holatidan to'liq loyiha JSON yasash */
export function loyihaYasash(
  kod: string,
  garmentType: GarmentType,
  mato: { nom: string; hex: string },
  sizes: SizeMap,
  pieces: PatternPiece[],
  w: number,
  h: number,
): LoyihaJson {
  return {
    versiya: 1,
    platforma: "ATELIER.OS AI Studio",
    kod,
    yaratilgan: new Date().toISOString(),
    kiyimTuri: garmentType,
    mato,
    razmerlar: sizes,
    olcham: { w, h, birlik: "mm" },
    bo_laklar: pieces.map((p) => ({
      id: p.id,
      nom: p.label,
      yopiq: p.closed,
      x: p.ox,
      y: p.oy,
      aylantirish: p.rotation,
      chokPaylayi: p.seamAllowance,
      ipYonalishi: p.grainAngle,
      korinadi: !p.hidden,
      nuqtalar: p.anchors.map((a) => ({
        id: a.id,
        x: a.x,
        y: a.y,
        cpIn: a.cpIn ?? null,
        cpOut: a.cpOut ?? null,
        notch: a.notch ?? false,
      })),
    })),
  };
}

/** Loyiha JSON dan ochish — PatternPiece'larga qaytarish */
export function loyihaOchish(data: unknown): {
  pieces: PatternPiece[];
  kiyimTuri?: string;
  mato?: { nom: string; hex: string };
  sizes?: Record<string, number>;
  kod?: string;
} {
  const d = data as Partial<LoyihaJson> & { pieces?: unknown[] };
  const manba = (Array.isArray(d.bo_laklar) ? d.bo_laklar : Array.isArray(d.pieces) ? d.pieces : []) as unknown[];

  const pieces: PatternPiece[] = [];
  for (const x of manba) {
    const p = x as Record<string, unknown>;
    const nuqtalar = (p.nuqtalar ?? p.anchors ?? []) as Record<string, unknown>[];
    if (!Array.isArray(nuqtalar) || nuqtalar.length < 2) continue;

    const anchors: AnchorPoint[] = nuqtalar.map((a, i) => ({
      id: String(a.id ?? `a${i}`),
      x: Number(a.x) || 0,
      y: Number(a.y) || 0,
      cpIn: (a.cpIn as AnchorPoint["cpIn"]) ?? undefined,
      cpOut: (a.cpOut as AnchorPoint["cpOut"]) ?? undefined,
      notch: Boolean(a.notch),
    }));

    pieces.push({
      id: String(p.id ?? `p${pieces.length}`),
      label: String(p.nom ?? p.label ?? `BO'LAK ${pieces.length + 1}`),
      anchors,
      closed: p.yopiq !== undefined ? Boolean(p.yopiq) : Boolean(p.closed),
      fill: typeof p.fill === "string" ? p.fill : "rgba(15,76,92,0.08)",
      ox: Number(p.x ?? p.ox) || 0,
      oy: Number(p.y ?? p.oy) || 0,
      rotation: Number(p.aylantirish ?? p.rotation) || 0,
      seamAllowance: Number(p.chokPaylayi ?? p.seamAllowance) || 0,
      grainAngle: Number(p.ipYonalishi ?? p.grainAngle) || 0,
      hidden: p.korinadi !== undefined ? !p.korinadi : Boolean(p.hidden),
    });
  }

  return {
    pieces,
    kiyimTuri: d.kiyimTuri as string | undefined,
    mato: d.mato as { nom: string; hex: string } | undefined,
    sizes: (d.razmerlar ?? (d as Record<string, unknown>).sizes) as Record<string, number> | undefined,
    kod: d.kod as string | undefined,
  };
}
