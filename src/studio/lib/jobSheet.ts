/**
 * ATELIER.OS Studio — Ish varaqasi (job sheet) va ish paketi
 * ===========================================================
 * Har bir tayyor dizayn uchun topshiriladigan to'plam:
 *
 *   1. PREVIEW (majburiy) — PDF (yoki SVG): ishchilar tekshiradigan yakuniy ko'rinish
 *   2. CUT (majburiy)    — DXF: aniq o'lchamdagi lekalo bo'laklari + notch + chok
 *                          (har bir marker uchun bitta fayl; PLT ixtiyoriy)
 *   3. JOB SHEET (majburiy) — shu fayl: ish tafsilotlari (JSON)
 *   4. SOURCE (ixtiyoriy) — .cdr / .ai / .eps / .psd — saqlanadi, ishchilarga ko'rsatilmaydi
 */

import type { PatternPiece, SizeMap, GarmentType } from "../../shared/types.ts";
import type { EksportOpsiya } from "./export.ts";
import { svgYasash, pdfYasash, epsYasash, psdYasash } from "./export.ts";
import { dxfYasash, hpglYasash } from "./cut.ts";

/* ═══════════ Ish varaqasi ═══════════ */

export interface IshVaraqasiKiritish {
  designCode: string;
  name: string;
  version: number;
  designer: string;
  garmentType: GarmentType | string;
  sizes: SizeMap | Record<string, number>;
  fabric: { type: string; colorName: string; colorHex: string; widthCm: number };
  consumption: { metersPerUnit: number; wastePercent: number };
  marker: { ratio: string; lengthMeters: number };
  notes: string;
}

export interface IshVaraqasi extends IshVaraqasiKiritish {
  files: { preview: string; cut: string; source: string };
}

/**
 * Ish varaqasini yasash — tuzilma aynan quyidagicha (shartnoma):
 * designCode · name · version · designer · garmentType · sizes ·
 * fabric{type,colorName,colorHex,widthCm} · consumption{metersPerUnit,wastePercent} ·
 * marker{ratio,lengthMeters} · notes · files{preview,cut,source}
 */
export function jobSheetYasash(
  k: IshVaraqasiKiritish,
  fayllar: { preview: string; cut: string; source: string },
): IshVaraqasi {
  return {
    designCode: k.designCode,
    name: k.name,
    version: Math.max(1, Math.round(k.version)),
    designer: k.designer,
    garmentType: k.garmentType,
    sizes: { ...k.sizes },
    fabric: { ...k.fabric },
    consumption: { ...k.consumption },
    marker: { ...k.marker },
    notes: k.notes,
    files: { ...fayllar },
  };
}

/* ═══════════ Ish paketi ═══════════ */

export interface PaketFayl {
  nom: string;
  mime: string;
  mazmun: string | Uint8Array | Blob;
  majburiy: boolean;
  izoh: string;
}

export type ManbaFormat = "ai" | "eps" | "psd" | null;

export interface PaketSozlama {
  /** Plotter HPGL/PLT ham kiritilsinmi */
  plt?: boolean;
  /** PNG miniatyura (ixtiyoriy) */
  thumb?: Blob | null;
  /** Manba fayl formati (ixtiyoriy) */
  manba?: ManbaFormat;
  /** Preview uchun raster manba (PSD uchun) */
  rasm?: HTMLCanvasElement | null;
}

/** Fayl nomlari — ish varaqasidagi `files` aynan shu nomlarni ko'rsatadi */
export function paketNomlari(kod: string, manba: ManbaFormat) {
  const toza = kod.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "design";
  return {
    preview: `${toza}-preview.pdf`,
    cut: `${toza}-marker.dxf`,
    thumb: `${toza}-preview.png`,
    job: `${toza}-job.json`,
    plt: `${toza}-marker.plt`,
    source: manba ? `${toza}-source.${manba}` : "",
  };
}

/**
 * To'liq ish paketini yasash — preview (PDF) + cut (DXF) + job sheet (JSON)
 * + ixtiyoriy: PNG miniatyura, HPGL/PLT, manba (AI/EPS/PSD).
 */
export function paketYasash(
  k: IshVaraqasiKiritish,
  pieces: PatternPiece[],
  o: EksportOpsiya,
  sozlama: PaketSozlama = {},
): PaketFayl[] {
  const nomlar = paketNomlari(k.designCode, sozlama.manba ?? null);
  const fayllar: PaketFayl[] = [];

  /* Tech-pack sarlavha bloki — preview yakuniy hujjat bo'lishi uchun */
  const opsiyaBlok: EksportOpsiya = {
    ...o,
    blok: {
      designCode: k.designCode,
      name: k.name,
      fabric: `${k.fabric.type || "fabric"} · ${k.fabric.colorName} · ${k.fabric.widthCm}cm`,
      sizes: Object.entries(k.sizes).filter(([, v]) => Number(v) > 0).map(([s, v]) => `${s}:${v}`).join("  "),
    },
  };

  /* 1. PREVIEW — PDF (majburiy, yakuniy ko'rinish) */
  fayllar.push({
    nom: nomlar.preview,
    mime: "application/pdf",
    mazmun: pdfYasash(pieces, opsiyaBlok),
    majburiy: true,
    izoh: "Preview — ishchilar tekshiradigan yakuniy hujjat",
  });

  /* 2. CUT — DXF R12 (majburiy, aniq o'lcham) */
  fayllar.push({
    nom: nomlar.cut,
    mime: "application/dxf",
    mazmun: dxfYasash(pieces, o),
    majburiy: true,
    izoh: "Cut — kesish fayli (notch + chok paylayi bilan)",
  });

  /* 3. JOB SHEET — JSON (majburiy) */
  const varaq = jobSheetYasash(k, {
    preview: nomlar.preview,
    cut: nomlar.cut,
    source: nomlar.source,
  });
  fayllar.push({
    nom: nomlar.job,
    mime: "application/json",
    mazmun: JSON.stringify(varaq, null, 2),
    majburiy: true,
    izoh: "Ish varaqasi — buyruq tafsilotlari",
  });

  /* 4. Ixtiyoriy fayllar */
  if (sozlama.thumb) {
    fayllar.push({
      nom: nomlar.thumb,
      mime: "image/png",
      mazmun: sozlama.thumb,
      majburiy: false,
      izoh: "PNG miniatyura",
    });
  }

  if (sozlama.plt) {
    fayllar.push({
      nom: nomlar.plt,
      mime: "application/vnd.hp-HPGL",
      mazmun: hpglYasash(pieces, o),
      majburiy: false,
      izoh: "HPGL/PLT — plotter uchun",
    });
  }

  if (sozlama.manba === "ai") {
    fayllar.push({
      nom: nomlar.source,
      mime: "application/pdf",
      mazmun: pdfYasash(pieces, o),
      majburiy: false,
      izoh: "Manba — PDF-asosidagi .ai",
    });
  } else if (sozlama.manba === "eps") {
    fayllar.push({
      nom: nomlar.source,
      mime: "application/postscript",
      mazmun: epsYasash(pieces, o),
      majburiy: false,
      izoh: "Manba — EPS",
    });
  } else if (sozlama.manba === "psd") {
    /* PSD uchun raster kerak — UI tomonidan tayyorlanadi */
    if (sozlama.rasm) {
      const ctx = sozlama.rasm.getContext("2d");
      const img = ctx?.getImageData(0, 0, sozlama.rasm.width, sozlama.rasm.height);
      if (img) {
        fayllar.push({
          nom: nomlar.source,
          mime: "image/vnd.adobe.photoshop",
          mazmun: psdYasash(img),
          majburiy: false,
          izoh: "Manba — yassilangan PSD",
        });
      }
    }
  }

  return fayllar;
}

/** SVG preview varianti — PDF o'rniga yuborish mumkin (bir xil mazmun) */
export function previewSvg(kod: string, pieces: PatternPiece[], o: EksportOpsiya): PaketFayl {
  return {
    nom: paketNomlari(kod, null).preview.replace(/\.pdf$/, ".svg"),
    mime: "image/svg+xml",
    mazmun: svgYasash(pieces, o),
    majburiy: true,
    izoh: "Preview (SVG varianti)",
  };
}
