/**
 * ATELIER.OS Studio — Eksport dvigateli
 * ======================================
 * Lekalo sahnasini turli formatlarda saqlash.
 *
 * HAQIQIY (o'zimiz yozamiz, to'liq standart):
 *   ✅ SVG   — W3C standart, vektor
 *   ✅ PDF   — PDF 1.7, vektor konturlar, o'zimiz yozgan xref
 *   ✅ EPS   — PostScript Level 2, vektor
 *   ✅ PSD   — Adobe PSD, yassilangan (flattened) raster
 *   ✅ PNG   — raster
 *   ✅ JSON  — ATELIER.OS loyihasi
 *
 * AI — PDF asosida. Illustrator PDF-asosidagi .ai faylni to'liq ochadi.
 *       To'liq native .ai (siqilgan content stream) emas.
 *
 * CDR — yopiq Corel format. Brauzerda yaratib bo'lmaydi.
 *       CorelDRAW SVG va EPS ni bevosita ochadi.
 */

import type { PatternPiece } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";

/* ═══════════ Konstantalar ═══════════ */

/** mm → PostScript point (1 mm = 72/25.4 pt) */
const MM_PT = 72 / 25.4;

export interface EksportOpsiya {
  /** Sahna o'lchami (mm) */
  w: number;
  h: number;
  /** Raster miqyosi (1 = 1×, 2 = 2×, 4 = 4×) */
  miqyos: number;
  /** Oq fon qo'shish (raster formatlar) */
  fon: boolean;
  /** Chok paylayi chiziqlarini qo'shish */
  chokPaylayi: boolean;
  /** Sarlavha (fayl nomi va meta) */
  sarlavha: string;
  /** Kiyim turi (meta uchun) */
  kiyimTuri?: string;
  /** Tech-pack sarlavha bloki (preview PDF uchun) */
  blok?: {
    designCode?: string;
    name?: string;
    fabric?: string;
    sizes?: string;
  };
}

export const STANDART_OPSIYA: EksportOpsiya = {
  w: 1800,
  h: 1100,
  miqyos: 2,
  fon: true,
  chokPaylayi: true,
  sarlavha: "atelier-lekalo",
};

/* ═══════════ Geometriya yordamchilari ═══════════ */

export interface Nuqta {
  x: number;
  y: number;
}

/** Bo'lakning aylantirish + surish matritsasini qo'llash */
function qolla(x: number, y: number, p: PatternPiece): Nuqta {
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

/** Bo'lak yo'lini segmentlar ro'yxatiga aylantirish */
export interface Segment {
  tur: "line" | "cubic";
  /** Kubik Bezier: 3 nazorat/oxirgi nuqta */
  b?: [Nuqta, Nuqta, Nuqta];
  /** Chiziq oxiri */
  t?: Nuqta;
}

export interface Yol {
  boshi: Nuqta;
  segmentlar: Segment[];
  yopiq: boolean;
}

export function yolYasash(p: PatternPiece): Yol | null {
  if (!p.anchors?.length || p.anchors.length < 2) return null;
  const a = p.anchors;
  const boshi = qolla(a[0].x, a[0].y, p);
  const segmentlar: Segment[] = [];

  for (let i = 1; i < a.length; i++) {
    const prev = a[i - 1];
    const cur = a[i];
    if (prev.cpOut && cur.cpIn) {
      segmentlar.push({
        tur: "cubic",
        b: [
          qolla(prev.cpOut.x, prev.cpOut.y, p),
          qolla(cur.cpIn.x, cur.cpIn.y, p),
          qolla(cur.x, cur.y, p),
        ],
      });
    } else {
      segmentlar.push({ tur: "line", t: qolla(cur.x, cur.y, p) });
    }
  }

  if (p.closed && a.length >= 3) {
    const last = a[a.length - 1];
    const first = a[0];
    if (last.cpOut && first.cpIn) {
      segmentlar.push({
        tur: "cubic",
        b: [
          qolla(last.cpOut.x, last.cpOut.y, p),
          qolla(first.cpIn.x, first.cpIn.y, p),
          qolla(first.x, first.y, p),
        ],
      });
    }
  }

  return { boshi, segmentlar, yopiq: !!p.closed };
}

/** Raqamlar formati (SVG/PS/PDF uchun qisqa) */
const n = (v: number) => (Math.round(v * 100) / 100).toString();

/* ═══════════ SVG ═══════════ */

export function svgYasash(pieces: PatternPiece[], o: EksportOpsiya): string {
  const koRinadigan = pieces.filter((p) => !p.hidden);
  const qismlar: string[] = [];

  koRinadigan.forEach((p, idx) => {
    const yol = yolYasash(p);
    if (!yol) return;

    let d = `M${n(yol.boshi.x)} ${n(yol.boshi.y)}`;
    yol.segmentlar.forEach((s) => {
      if (s.tur === "cubic" && s.b) {
        const [c1, c2, e] = s.b;
        d += ` C${n(c1.x)} ${n(c1.y)} ${n(c2.x)} ${n(c2.y)} ${n(e.x)} ${n(e.y)}`;
      } else if (s.t) {
        d += ` L${n(s.t.x)} ${n(s.t.y)}`;
      }
    });
    if (yol.yopiq) d += " Z";

    qismlar.push(
      `<path id="piece-${idx + 1}" data-label="${p.label.replace(/[<>&"]/g, "")}" d="${d}" ` +
        `fill="${p.closed ? "#0f4c5c" : "none"}" fill-opacity="${p.closed ? "0.05" : "0"}" ` +
        `stroke="#0f4c5c" stroke-width="${p.closed ? 1.2 : 1.2}" stroke-linejoin="round" />`,
    );

    /* Chok paylayi — dashed tashqi kontur (masshtab bilan) */
    if (o.chokPaylayi && p.closed && p.seamAllowance > 0) {
      const b = bbox(p);
      const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1);
      const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
      const cx = p.ox + b.cx;
      const cy = p.oy + b.cy;
      qismlar.push(
        `<path d="${d}" fill="none" stroke="#b45309" stroke-width="0.6" stroke-dasharray="3 2" ` +
          `transform="translate(${n(cx)},${n(cy)}) scale(${n(sx)},${n(sy)}) translate(${n(-cx)},${n(-cy)})" opacity="0.55" />`,
      );
    }

    /* Notch nuqtalari */
    if (p.anchors.some((a) => a.notch)) {
      p.anchors.forEach((a) => {
        if (!a.notch) return;
        const q = qolla(a.x, a.y, p);
        qismlar.push(
          `<path d="M${n(q.x - 4)} ${n(q.y)} L${n(q.x + 4)} ${n(q.y)} M${n(q.x)} ${n(q.y - 4)} L${n(q.x)} ${n(q.y + 4)}" ` +
            `stroke="#b3261e" stroke-width="1.2" fill="none" />`,
        );
      });
    }

    /* Yorliq */
    const b = bbox(p);
    qismlar.push(
      `<text x="${n(p.ox + b.cx)}" y="${n(p.oy + b.y1 + 16)}" font-family="Helvetica, Arial, sans-serif" ` +
        `font-size="10" fill="#475569" text-anchor="middle">${p.label.replace(/[<>&"]/g, "")}</text>`,
    );
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${o.w}mm" height="${o.h}mm" viewBox="0 0 ${o.w} ${o.h}">
  <title>${o.sarlavha}</title>
  <desc>ATELIER.OS AI Studio · ${koRinadigan.length} ta kontur · ${o.kiyimTuri ?? ""}</desc>
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e2e2" stroke-width="0.4" />
    </pattern>
  </defs>
  <rect width="${o.w}" height="${o.h}" fill="#f8f7f4" />
  <rect width="${o.w}" height="${o.h}" fill="url(#grid)" opacity="0.6" />
${qismlar.join("\n")}
</svg>`;
}

/* ═══════════ EPS (PostScript) ═══════════ */

export function epsYasash(pieces: PatternPiece[], o: EksportOpsiya): string {
  const koRinadigan = pieces.filter((p) => !p.hidden);
  const W = Math.round(o.w * MM_PT);
  const H = Math.round(o.h * MM_PT);
  const Y = (y: number) => H - y * MM_PT;
  const X = (x: number) => x * MM_PT;
  const qatorlar: string[] = [];
  const sana = new Date().toISOString().slice(0, 10);

  qatorlar.push(
    "%!PS-Adobe-3.0 EPSF-3.0",
    `%%Creator: ATELIER.OS AI Studio`,
    `%%Title: ${o.sarlavha}`,
    `%%CreationDate: ${sana}`,
    `%%BoundingBox: 0 0 ${W} ${H}`,
    `%%HiResBoundingBox: 0 0 ${W} ${H}`,
    `%%LanguageLevel: 2`,
    `%%Pages: 1`,
    `%%EndComments`,
    `%%BeginProlog`,
    `/M { moveto } bind def`,
    `/L { lineto } bind def`,
    `/C { curveto } bind def`,
    `/Z { closepath } bind def`,
    `%%EndProlog`,
    `%%Page: 1 1`,
    `gsave`,
    `0.12 0.12 0.12 setrgbcolor`,
    `0.9 setlinewidth`,
  );

  koRinadigan.forEach((p) => {
    const yol = yolYasash(p);
    if (!yol) return;

    qatorlar.push("newpath", `${n(X(yol.boshi.x))} ${n(Y(yol.boshi.y))} M`);
    yol.segmentlar.forEach((s) => {
      if (s.tur === "cubic" && s.b) {
        const [c1, c2, e] = s.b;
        qatorlar.push(`${n(X(c1.x))} ${n(Y(c1.y))} ${n(X(c2.x))} ${n(Y(c2.y))} ${n(X(e.x))} ${n(Y(e.y))} C`);
      } else if (s.t) {
        qatorlar.push(`${n(X(s.t.x))} ${n(Y(s.t.y))} L`);
      }
    });
    if (yol.yopiq) qatorlar.push("Z");
    qatorlar.push("stroke");

    /* Chok paylayi */
    if (o.chokPaylayi && p.closed && p.seamAllowance > 0) {
      const b = bbox(p);
      const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1);
      const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
      const cx = p.ox + b.cx;
      const cy = p.oy + b.cy;
      qatorlar.push(
        "gsave",
        `[3 2] 0 setdash`,
        `0.7 0.35 0.05 setrgbcolor`,
        `0.6 setlinewidth`,
        `[${n(sx)} 0 0 ${n(sy)} ${n(X(cx) - sx * X(cx))} ${n(Y(cy) - sy * Y(cy))}] concat`,
      );
      qatorlar.push("newpath", `${n(X(yol.boshi.x))} ${n(Y(yol.boshi.y))} M`);
      yol.segmentlar.forEach((s) => {
        if (s.tur === "cubic" && s.b) {
          const [c1, c2, e] = s.b;
          qatorlar.push(`${n(X(c1.x))} ${n(Y(c1.y))} ${n(X(c2.x))} ${n(Y(c2.y))} ${n(X(e.x))} ${n(Y(e.y))} C`);
        } else if (s.t) {
          qatorlar.push(`${n(X(s.t.x))} ${n(Y(s.t.y))} L`);
        }
      });
      if (yol.yopiq) qatorlar.push("Z");
      qatorlar.push("stroke", "grestore", `0.12 0.12 0.12 setrgbcolor`, `0.9 setlinewidth`);
    }
  });

  qatorlar.push(
    "grestore",
    "showpage",
    `%%Trailer`,
    `%%EOF`,
  );

  return qatorlar.join("\n");
}

/* ═══════════ PDF 1.7 ═══════════ */

export function pdfYasash(pieces: PatternPiece[], o: EksportOpsiya): Uint8Array {
  const W = o.w * MM_PT;
  const H = o.h * MM_PT;
  const X = (x: number) => x * MM_PT;
  const Y = (y: number) => H - y * MM_PT;
  const koRinadigan = pieces.filter((p) => !p.hidden);

  const ops: string[] = [];
  ops.push("q", "0.97 0.97 0.96 rg", `0 0 ${n(W)} ${n(H)} re`, "f", "Q");

  /* Konturlar — to'q teal */
  ops.push("q", "0.06 0.30 0.36 RG", "0.85 w", "1 J", "1 j");

  koRinadigan.forEach((p) => {
    const yol = yolYasash(p);
    if (!yol) return;
    ops.push("newpath");
    ops.push(`${n(X(yol.boshi.x))} ${n(Y(yol.boshi.y))} m`);
    yol.segmentlar.forEach((s) => {
      if (s.tur === "cubic" && s.b) {
        const [c1, c2, e] = s.b;
        ops.push(`${n(X(c1.x))} ${n(Y(c1.y))} ${n(X(c2.x))} ${n(Y(c2.y))} ${n(X(e.x))} ${n(Y(e.y))} c`);
      } else if (s.t) {
        ops.push(`${n(X(s.t.x))} ${n(Y(s.t.y))} l`);
      }
    });
    if (yol.yopiq) ops.push("h");
    ops.push("S");

    if (o.chokPaylayi && p.closed && p.seamAllowance > 0) {
      const b = bbox(p);
      const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1);
      const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
      const cx = p.ox + b.cx;
      const cy = p.oy + b.cy;
      ops.push(
        "q",
        "0.70 0.33 0.04 RG",
        "0.5 w",
        "[3 2] 0 d",
        `${n(sx)} 0 0 ${n(sy)} ${n(X(cx) - sx * X(cx))} ${n(Y(cy) - sy * Y(cy))} cm`,
      );
      ops.push("newpath", `${n(X(yol.boshi.x))} ${n(Y(yol.boshi.y))} m`);
      yol.segmentlar.forEach((s) => {
        if (s.tur === "cubic" && s.b) {
          const [c1, c2, e] = s.b;
          ops.push(`${n(X(c1.x))} ${n(Y(c1.y))} ${n(X(c2.x))} ${n(Y(c2.y))} ${n(X(e.x))} ${n(Y(e.y))} c`);
        } else if (s.t) {
          ops.push(`${n(X(s.t.x))} ${n(Y(s.t.y))} l`);
        }
      });
      if (yol.yopiq) ops.push("h");
      ops.push("S", "Q");
    }
  });
  ops.push("Q");

  /* Meta matn */
  const meta = `${o.sarlavha} · ATELIER.OS · ${koRinadigan.length} contours`;
  const ascii = meta.replace(/[^\x20-\x7E]/g, "");
  ops.push("q", "0.45 0.45 0.45 rg", "BT", "/F1 8 Tf", `14 ${n(H - 16)} Td`, `(${ascii}) Tj`, "ET", "Q");

  /* Tech-pack sarlavha bloki (preview — yakuniy hujjat) */
  if (o.blok) {
    const t = (s: string | undefined) => (s ?? "").replace(/[^\x20-\x7E]/g, "");
    const kod = t(o.blok.designCode);
    const nom = t(o.blok.name);
    const mato = t(o.blok.fabric);
    const razmer = t(o.blok.sizes);
    ops.push("q", "0.93 0.93 0.91 rg", `0 0 ${n(W)} 46 re`, "f", "Q");
    ops.push("q", "0.55 0.55 0.55 RG", "0.6 w", `0 46 m ${n(W)} 46 l`, "S", "Q");
    ops.push("q", "0.10 0.10 0.10 rg", "BT", "/F1 11 Tf", `16 30 Td`, `(${kod ? kod + " · " : ""}${nom}) Tj`, "ET", "Q");
    ops.push("q", "0.35 0.35 0.35 rg", "BT", "/F1 7.5 Tf", `16 17 Td`,
      `(Fabric: ${mato}${razmer ? "  |  Sizes: " + razmer : ""}  |  Seam allowance in notes  |  ATELIER.OS tech pack) Tj`, "ET", "Q");
    ops.push("q", "0.35 0.35 0.35 rg", "BT", "/F1 7.5 Tf", `16 6 Td`,
      `(Cut: exact size DXF  |  Notches and seam lines included  |  ${koRinadigan.length} pieces) Tj`, "ET", "Q");
  }

  const content = ops.join("\n");

  /* PDF obyektlari */
  const obyektlar: string[] = [
    `<< /Type /Catalog /Pages 2 0 R >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] ` +
      `/Resources << /Font << /F1 6 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    `<< /Title (${ascii}) /Producer (ATELIER.OS AI Studio) /Creator (ATELIER.OS) ` +
      `/CreationDate (D:${new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14)}) >>`,
    `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`,
  ];

  let pdf = `%PDF-1.7\n%âãÏÓ\n`;
  const ofsetlar: number[] = [];

  obyektlar.forEach((obj, i) => {
    ofsetlar.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefBoshlanishi = pdf.length;
  pdf += `xref\n0 ${obyektlar.length + 1}\n0000000000 65535 f \n`;
  ofsetlar.forEach((ofs) => {
    pdf += `${String(ofs).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${obyektlar.length + 1} /Root 1 0 R /Info 5 0 R >>\n`;
  pdf += `startxref\n${xrefBoshlanishi}\n%%EOF\n`;

  /* Latin-1 baytlarga aylantirish (PDF header uchun) */
  const baytlar = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) baytlar[i] = pdf.charCodeAt(i) & 0xff;
  return baytlar;
}

/* ═══════════ PSD (flattened) ═══════════ */

/**
 * Adobe PSD — yassilangan (bitta qatlam) fayl.
 * Photoshop, Affinity, GIMP, Krita to'liq ochadi.
 * Qatlamlar saqlanmaydi (flattened) — bu fayl hajmini kichik qiladi.
 */
export function psdYasash(imageData: ImageData): Uint8Array {
  const { width, height, data } = imageData;
  const kanallar = 3;

  /* Sarlavha 26 bayt + 3 bo'lim deskriptori + compression */
  const sarlavha = 26;
  const rasmMa = width * height * kanallar;
  const jami = sarlavha + 4 + 4 + 4 + 2 + rasmMa;
  const buf = new Uint8Array(jami);
  const dv = new DataView(buf.buffer);
  let p = 0;

  const yoz = (s: string) => {
    for (let i = 0; i < s.length; i++) buf[p++] = s.charCodeAt(i);
  };

  yoz("8BPS");
  dv.setUint16(p, 1); p += 2;              // version 1
  p += 6;                                  // reserved
  dv.setUint16(p, kanallar); p += 2;       // channels
  dv.setUint32(p, height); p += 4;         // height
  dv.setUint32(p, width); p += 4;          // width
  dv.setUint16(p, 8); p += 2;              // depth
  dv.setUint16(p, 3); p += 2;              // color mode = RGB

  dv.setUint32(p, 0); p += 4;              // color mode data
  dv.setUint32(p, 0); p += 4;              // image resources
  dv.setUint32(p, 0); p += 4;              // layer & mask info (yo'q = yassilangan)
  dv.setUint16(p, 0); p += 2;              // compression = raw

  /* Planar: R, G, B */
  for (let c = 0; c < kanallar; c++) {
    const siljish = c;
    for (let i = 0; i < width * height; i++) {
      buf[p++] = data[i * 4 + siljish];
    }
  }

  return buf;
}

/* ═══════════ Raster tayyorlash ═══════════ */

/** Manba canvas'ni kerakli o'lchamda qayta chizish */
export function rasterYasash(
  manba: HTMLCanvasElement | null,
  o: EksportOpsiya,
  format: "png" | "psd",
): HTMLCanvasElement | null {
  if (!manba) return null;

  const k = Math.min(3, Math.max(0.5, o.miqyos)) * (format === "psd" ? 1 : 1);
  const kenglik = Math.round(manba.width * k);
  const balandlik = Math.round(manba.height * k);

  const cv = document.createElement("canvas");
  cv.width = kenglik;
  cv.height = balandlik;
  const ctx = cv.getContext("2d")!;

  if (o.fon) {
    ctx.fillStyle = "#f8f7f4";
    ctx.fillRect(0, 0, kenglik, balandlik);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(manba, 0, 0, kenglik, balandlik);

  return cv;
}

/* ═══════════ Yuklab olish ═══════════ */

export function yuklabOl(mazmun: string | Uint8Array | Blob, fayl: string, mime: string) {
  const blob = mazmun instanceof Blob ? mazmun : new Blob([mazmun as BlobPart], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fayl;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/* ═══════════ Format reestri ═══════════ */

export type EksportFormat = "svg" | "pdf" | "eps" | "ai" | "psd" | "png" | "json" | "cdr" | "dxf" | "plt" | "job" | "paket";

export interface FormatMeta {
  id: EksportFormat;
  nom: string;
  kengaytma: string;
  mime: string;
  tur: "vektor" | "raster" | "loyiha" | "kesish" | "paket";
  holat: "to'liq" | "pdf-asos" | "yo'q";
  izoh: string;
  tavsiya?: string;
  dasturlar: string;
}

export const EKSPORT_FORMATLAR: FormatMeta[] = [
  {
    id: "svg", nom: "SVG", kengaytma: "svg", mime: "image/svg+xml", tur: "vektor", holat: "to'liq",
    izoh: "Vektor konturlar, Bezier, meta",
    dasturlar: "Illustrator · CorelDRAW · Inkscape · Figma · Brauzer",
  },
  {
    id: "pdf", nom: "PDF", kengaytma: "pdf", mime: "application/pdf", tur: "vektor", holat: "to'liq",
    izoh: "PDF 1.7, vektor konturlar, bosma uchun",
    dasturlar: "Acrobat · Illustrator · CorelDRAW · Chrome",
  },
  {
    id: "eps", nom: "EPS", kengaytma: "eps", mime: "application/postscript", tur: "vektor", holat: "to'liq",
    izoh: "PostScript Level 2, matbaa standarti",
    dasturlar: "Illustrator · CorelDRAW · InDesign · Ghostscript",
  },
  {
    id: "ai", nom: "AI (PDF-asos)", kengaytma: "ai", mime: "application/pdf", tur: "vektor", holat: "pdf-asos",
    izoh: "PDF-asosidagi .ai — Illustrator bevosita ochadi",
    dasturlar: "Adobe Illustrator CS6+",
    tavsiya: "To'liq native .ai emas, lekin Illustrator'da konturlar to'liq ochiladi.",
  },
  {
    id: "psd", nom: "PSD", kengaytma: "psd", mime: "image/vnd.adobe.photoshop", tur: "raster", holat: "to'liq",
    izoh: "Yassilangan PSD (bitta qatlam), RGB 8-bit",
    dasturlar: "Photoshop · Affinity Photo · GIMP · Krita",
    tavsiya: "Qatlamlar saqlanmaydi — studio'da qatlamlar alohida fayl sifatida eksport qilinadi.",
  },
  {
    id: "png", nom: "PNG", kengaytma: "png", mime: "image/png", tur: "raster", holat: "to'liq",
    izoh: "Shaffof fon bilan yuqori aniqlikdagi rasm",
    dasturlar: "Barcha dasturlar · brauzer",
  },
  {
    id: "json", nom: "JSON", kengaytma: "json", mime: "application/json", tur: "loyiha", holat: "to'liq",
    izoh: "ATELIER.OS loyihasi — qayta ochish uchun",
    dasturlar: "ATELIER.OS · har qanday matn muharriri",
  },
  {
    id: "cdr", nom: "CDR", kengaytma: "cdr", mime: "application/octet-stream", tur: "vektor", holat: "yo'q",
    izoh: "CorelDRAW yopiq formati — brauzerda yaratilmaydi",
    dasturlar: "CorelDRAW 2018+",
    tavsiya: "SVG yoki EPS yuklab oling — CorelDRAW ularni to'liq ochadi, keyin .cdr sifatida saqlang.",
  },
  {
    id: "dxf", nom: "DXF (cut)", kengaytma: "dxf", mime: "application/dxf", tur: "kesish", holat: "to'liq",
    izoh: "Kesish fayli — aniq o'lcham (mm), notch + chok paylayi",
    dasturlar: "Plotter · AutoCAD · CorelDRAW · Lectra · Gerber",
    tavsiya: "Har bir marker uchun bitta fayl. Qatlamlar: CUT · SEAM · NOTCH · TEXT.",
  },
  {
    id: "plt", nom: "HPGL / PLT", kengaytma: "plt", mime: "application/vnd.hp-HPGL", tur: "kesish", holat: "to'liq",
    izoh: "Plotter uchun HPGL/2 — cut kontur + notchlar",
    dasturlar: "Chizg'ich (plotter) dasturlari · CAD",
    tavsiya: "Ixtiyoriy — faqat plotter HPGL qabul qilsa yuboriladi.",
  },
  {
    id: "job", nom: "Ish varaqasi", kengaytma: "json", mime: "application/json", tur: "loyiha", holat: "to'liq",
    izoh: "Job sheet JSON — buyruq tafsilotlari (shartnoma tuzilmasi)",
    dasturlar: "ATELIER.OS · har qanday matn muharriri",
  },
  {
    id: "paket", nom: "Ish paketi", kengaytma: "paket", mime: "application/zip", tur: "paket", holat: "to'liq",
    izoh: "Preview (PDF) + Cut (DXF) + Ish varaqasi + ixtiyoriy fayllar",
    dasturlar: "To'g'ridan-to'g'ri API ga yuborish uchun",
    tavsiya: "Tayyor dizayn topshiruvi: majburiy 3 fayl + PNG/PLT/manba ixtiyoriy.",
  },
];

export const HOLAT_YORLIGI: Record<FormatMeta["holat"], { matn: string; rang: string }> = {
  "to'liq": { matn: "To'liq", rang: "text-emerald-400 bg-emerald-400/10" },
  "pdf-asos": { matn: "PDF-asos", rang: "text-amber-400 bg-amber-400/10" },
  "yo'q": { matn: "Yopiq format", rang: "text-red-400 bg-red-400/10" },
};
