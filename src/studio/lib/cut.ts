/**
 * ATELIER.OS Studio — Kesish (cut) fayllari
 * ==========================================
 * Ishlab chiqarish uchun asosiy hujjatlar:
 *
 *   ✅ DXF (AutoCAD R12 / AC1009) — lekalo bo'laklari ANIQ o'lchamda (mm),
 *      notch belgilari va chok paylayi chiziqlari bilan. Har bir marker uchun
 *      bitta fayl. Qatlamlar: CUT · SEAM · NOTCH · TEXT.
 *   ✅ HPGL/PLT — plotter uchun (0.025 mm birligi), cut kontur + notchlar.
 *
 * Egri chiziqlar (kubik Bezier) DXF R12 da SPLINE emas, zich POLYLINE
 * sifatida yoziladi — barcha plotter/CAD dasturlari ochadi (AAMA/STM
 * profilida ham egri shunday tekislanadi).
 */

import type { PatternPiece } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";
import { yolYasash, type Yol, type Nuqta } from "./export.ts";
import type { EksportOpsiya } from "./export.ts";

/* ═══════════ Yordamchilar ═══════════ */

/** DXF/HPGL koordinatasi: sahna (mm, Y pastga) → chizim (Y yuqoriga) */
function flipY(y: number, h: number): number {
  return h - y;
}

/** Kubik Bezier nuqtasi */
function bez(p0: Nuqta, c1: Nuqta, c2: Nuqta, p1: Nuqta, t: number): Nuqta {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
    y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y,
  };
}

/** Yo'lni tekislangan nuqtalar to'plamiga aylantirish (Bezier zichlik 16) */
export function duzlashtir(yol: Yol): Nuqta[] {
  const nuqtalar: Nuqta[] = [yol.boshi];
  let oxirgi = yol.boshi;
  yol.segmentlar.forEach((s) => {
    if (s.tur === "cubic" && s.b) {
      const [c1, c2, e] = s.b;
      for (let i = 1; i <= 16; i++) {
        nuqtalar.push(bez(oxirgi, c1, c2, e, i / 16));
      }
      oxirgi = e;
    } else if (s.t) {
      nuqtalar.push(s.t);
      oxirgi = s.t;
    }
  });
  return nuqtalar;
}

/** Chok paylayi konturi — bbox masshtabi bilan (eksport.ts bilan bir xil usul) */
function chokKonturi(p: PatternPiece, yol: Yol): Nuqta[] {
  const b = bbox(p);
  const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1);
  const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
  const cx = p.ox + b.cx;
  const cy = p.oy + b.cy;
  return duzlashtir(yol).map((q) => ({
    x: cx + (q.x - cx) * sx,
    y: cy + (q.y - cy) * sy,
  }));
}

/** DXF raqam formati — kamida bitta kasr nuqtasi */
function fn(v: number): string {
  const r = Math.round(v * 10000) / 10000;
  return Number.isInteger(r) ? r.toFixed(1) : String(r);
}

/* ═══════════ DXF R12 ═══════════ */

/** DXF guruhi kodini yozish */
function g(q: string[], kod: number, qiymat: string | number) {
  q.push(String(kod), String(qiymat));
}

/** POLYLINE (yopiq) + VERTEX ketma-ketligi */
function polylineYoz(q: string[], qatlam: string, nuqtalar: Nuqta[], yopiq: boolean, h: number) {
  g(q, 0, "POLYLINE");
  g(q, 8, qatlam);
  g(q, 66, 1);
  g(q, 70, yopiq ? 1 : 0);
  nuqtalar.forEach((p) => {
    g(q, 0, "VERTEX");
    g(q, 8, qatlam);
    g(q, 10, fn(p.x));
    g(q, 20, fn(flipY(p.y, h)));
    g(q, 30, "0.0");
  });
  g(q, 0, "SEQEND");
  g(q, 8, qatlam);
}

function lineYoz(q: string[], qatlam: string, x1: number, y1: number, x2: number, y2: number, h: number) {
  g(q, 0, "LINE");
  g(q, 8, qatlam);
  g(q, 10, fn(x1));
  g(q, 20, fn(flipY(y1, h)));
  g(q, 30, "0.0");
  g(q, 11, fn(x2));
  g(q, 21, fn(flipY(y2, h)));
  g(q, 31, "0.0");
}

function textYoz(q: string[], matn: string, x: number, y: number, h: number, balandlik = 14) {
  g(q, 0, "TEXT");
  g(q, 8, "TEXT");
  g(q, 10, fn(x));
  g(q, 20, fn(flipY(y, h)));
  g(q, 30, "0.0");
  g(q, 40, fn(balandlik));
  g(q, 1, matn.replace(/[^\x20-\x7E]/g, ""));
}

/**
 * DXF R12 yasash — lekalo bo'laklari aniq o'lchamda (mm).
 * Qatlamlar: CUT (kesish) · SEAM (chok paylayi) · NOTCH · TEXT.
 * Sahifa o'lchami — opsiya w×h (mm). Y koordinatasi ko'tarilgan (DXF Y-up).
 */
export function dxfYasash(pieces: PatternPiece[], o: EksportOpsiya): string {
  const koRinadigan = pieces.filter((p) => !p.hidden);
  const q: string[] = [];

  /* ── HEADER ── */
  g(q, 0, "SECTION");
  g(q, 2, "HEADER");
  g(q, 9, "$ACADVER");
  g(q, 1, "AC1009");
  g(q, 9, "$INSUNITS");
  g(q, 70, 4); // mm
  g(q, 9, "$EXTMIN");
  g(q, 10, "0.0");
  g(q, 20, "0.0");
  g(q, 9, "$EXTMAX");
  g(q, 10, fn(o.w));
  g(q, 20, fn(o.h));
  g(q, 0, "ENDSEC");

  /* ── TABLES ── */
  g(q, 0, "SECTION");
  g(q, 2, "TABLES");

  // LTYPE
  g(q, 0, "TABLE");
  g(q, 2, "LTYPE");
  g(q, 70, 2);
  g(q, 0, "LTYPE");
  g(q, 2, "CONTINUOUS");
  g(q, 70, 0);
  g(q, 3, "Solid line");
  g(q, 72, 65);
  g(q, 73, 0);
  g(q, 40, "0.0");
  g(q, 0, "LTYPE");
  g(q, 2, "DASHED");
  g(q, 70, 0);
  g(q, 3, "Dashed __ __ __");
  g(q, 72, 65);
  g(q, 73, 2);
  g(q, 40, "7.5");
  g(q, 49, "5.0");
  g(q, 74, 0);
  g(q, 49, "-2.5");
  g(q, 74, 0);
  g(q, 0, "ENDTAB");

  // LAYER
  const qatlamlar: [string, number, string][] = [
    ["0", 7, "CONTINUOUS"],
    ["CUT", 5, "CONTINUOUS"],   // kesish konturi — sariq
    ["SEAM", 3, "DASHED"],      // chok paylayi — yashil, dashed
    ["NOTCH", 1, "CONTINUOUS"], // notch belgilari — qizil
    ["TEXT", 7, "CONTINUOUS"],  // yorliqlar
  ];
  g(q, 0, "TABLE");
  g(q, 2, "LAYER");
  g(q, 70, qatlamlar.length);
  qatlamlar.forEach(([nom, rang, ltype]) => {
    g(q, 0, "LAYER");
    g(q, 2, nom);
    g(q, 70, 0);
    g(q, 62, rang);
    g(q, 6, ltype);
  });
  g(q, 0, "ENDTAB");

  // STYLE
  g(q, 0, "TABLE");
  g(q, 2, "STYLE");
  g(q, 70, 1);
  g(q, 0, "STYLE");
  g(q, 2, "STANDARD");
  g(q, 70, 0);
  g(q, 40, "0.0");
  g(q, 41, "1.0");
  g(q, 50, "0.0");
  g(q, 71, 0);
  g(q, 42, "2.5");
  g(q, 0, "ENDTAB");

  g(q, 0, "ENDSEC");

  /* ── BLOCKS (bo'sh) ── */
  g(q, 0, "SECTION");
  g(q, 2, "BLOCKS");
  g(q, 0, "ENDSEC");

  /* ── ENTITIES ── */
  g(q, 0, "SECTION");
  g(q, 2, "ENTITIES");

  koRinadigan.forEach((p) => {
    const yol = yolYasash(p);
    if (!yol) return;

    /* CUT — asosiy kesish konturi (aniq o'lcham, transform qo'llangan) */
    const kontur = duzlashtir(yol).map((pt) => ({ x: pt.x, y: pt.y }));
    polylineYoz(q, "CUT", kontur, yol.yopiq, o.h);

    /* SEAM — chok paylayi konturi */
    if (o.chokPaylayi && p.closed && p.seamAllowance > 0) {
      polylineYoz(q, "SEAM", chokKonturi(p, yol), true, o.h);
    }

    /* NOTCH — tikuv nishonlari (3 mm xoch) */
    p.anchors.forEach((a) => {
      if (!a.notch) return;
      const q3 = 3;
      /* anchor transformini qo'llash — yolYasash bilan bir xil qolla */
      const t = notchNuqta(p, a.x, a.y);
      lineYoz(q, "NOTCH", t.x - q3, t.y, t.x + q3, t.y, o.h);
      lineYoz(q, "NOTCH", t.x, t.y - q3, t.x, t.y + q3, o.h);
    });

    /* TEXT — bo'lak yorlig'i */
    const b = bbox(p);
    textYoz(q, p.label, p.ox + b.cx, p.oy + b.y0 + 10, o.h, 12);
  });

  g(q, 0, "ENDSEC");
  g(q, 0, "EOF");

  return q.join("\n") + "\n";
}

/** Anchor nuqtasiga bo'lak transformini qo'llash (export.ts dagi qolla bilan bir xil) */
function notchNuqta(p: PatternPiece, x: number, y: number): Nuqta {
  const b = bbox(p);
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = x - b.cx;
  const dy = y - b.cy;
  return {
    x: b.cx + dx * cos - dy * sin + p.ox,
    y: b.cy + dx * sin + dy * cos + p.oy,
  };
}

/* ═══════════ HPGL / PLT ═══════════ */

/** HPGL birligi: 1 birlik = 0.025 mm */
const HPGL_K = 40;

/**
 * HPGL/2 (PLT) yasash — plotter uchun.
 * PU/PD bilan cut konturlari, notchlar va dashed chok paylayi (LT2).
 */
export function hpglYasash(pieces: PatternPiece[], o: EksportOpsiya): string {
  const koRinadigan = pieces.filter((p) => !p.hidden);
  const q: string[] = [];
  const X = (x: number) => Math.round(x * HPGL_K);
  const Y = (y: number) => Math.round(flipY(y, o.h) * HPGL_K);

  q.push("IN;", "DF;", "SP1;");

  const yolChiz = (nuqtalar: Nuqta[]) => {
    if (!nuqtalar.length) return;
    q.push(`PU${X(nuqtalar[0].x)},${Y(nuqtalar[0].y)};`);
    const qatorlar = nuqtalar.slice(1).map((p) => `${X(p.x)},${Y(p.y)}`);
    if (qatorlar.length) q.push(`PD${qatorlar.join(",")};`);
  };

  koRinadigan.forEach((p) => {
    const yol = yolYasash(p);
    if (!yol) return;

    /* CUT konturi */
    yolChiz(duzlashtir(yol));

    /* SEAM — dashed (HPGL/2 LT2) */
    if (o.chokPaylayi && p.closed && p.seamAllowance > 0) {
      q.push("LT2,10,4;");
      yolChiz(chokKonturi(p, yol));
      q.push("LT;");
    }

    /* NOTCH belgilari */
    p.anchors.forEach((a) => {
      if (!a.notch) return;
      const t = notchNuqta(p, a.x, a.y);
      yolChiz([{ x: t.x - 3, y: t.y }, { x: t.x + 3, y: t.y }]);
      yolChiz([{ x: t.x, y: t.y - 3 }, { x: t.x, y: t.y + 3 }]);
    });
  });

  q.push("PU;", "SP0;");
  return q.join("\n") + "\n";
}
