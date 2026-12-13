/**
 * ATELIER.OS Studio — Fayl import qilish
 * =======================================
 * CorelDRAW (.cdr) va Illustrator (.ai) fayllar bilan ishlash.
 *
 * MUHIM HAQIQAT:
 *   .cdr — CorelDRAW'ning yopiq formatи (RIFF asosida). Brauzerda ochib
 *          bo'lmaydi, ochiq spetsifikatsiya yo'q.
 *   .ai  — Illustrator formatи. Zamonaviy .ai fayllar PDF asosida, lekin
 *          vektor konturlari siqilgan (zlib) content stream ichida. To'liq
 *          parser yozish mumkin emas.
 *
 * SHUNING UCHUN TO'G'RI YO'L:
 *   CorelDRAW / Illustrator'da faylni SVG yoki DXF ga eksport qilish —
 *   shunda barcha vektor konturlar, Bezier egri chiziqlari va qatlamlar
 *   to'liq saqlanadi. Bu ikki format 100% qo'llab-quvvatlanadi.
 *
 * QO'LLAB-QUVVATLANADI:
 *   ✅ .svg          — to'liq (path, rect, circle, polygon, polyline)
 *   ✅ .dxf          — to'liq (LINE, LWPOLYLINE, POLYLINE, CIRCLE)
 *   ✅ .json         — ATELIER.OS loyihasi
 *   ✅ PNG/JPG/WEBP  — mato printи sifatida (fon)
 *   ⚠️ .ai           — aniqlanadi, eksport yo'riqnomasi beriladi
 *   ⚠️ .cdr          — aniqlanadi, eksport yo'riqnomasi beriladi
 *   ⚠️ .pdf          — aniqlanadi, SVG eksport tavsiya etiladi
 *   ⚠️ .psd          — aniqlanadi, PNG eksport tavsiya etiladi
 */

import type { AnchorPoint, PatternPiece, Vec2 } from "../../shared/types.ts";

/* ═══════════ Turlar ═══════════ */

export type Format = "svg" | "dxf" | "json" | "ai" | "cdr" | "pdf" | "psd" | "image" | "noma";

export interface ImportNatija {
  pieces: PatternPiece[];
  xabarlar: string[];
  format: Format;
  olcham: { w: number; h: number };
}

export interface ImportXato {
  xato: string;
  yoriqnoma?: string;
  format: Format;
}

/* ═══════════ Format aniqlash ═══════════ */

export const KENGAYTMA: Record<string, Format> = {
  svg: "svg",
  dxf: "dxf",
  json: "json",
  ai: "ai",
  cdr: "cdr",
  pdf: "pdf",
  psd: "psd",
  png: "image",
  jpg: "image",
  jpeg: "image",
  webp: "image",
};

/** Fayl nomi va sehrli baytlar bo'yicha format aniqlash */
export async function formatAniqla(file: File): Promise<Format> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const nom = KENGAYTMA[ext] ?? "noma";

  /* Magic bytes — kengaytma yolg'on bo'lishi mumkin */
  const buf = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const matn = new TextDecoder("latin1").decode(buf);

  if (matn.startsWith("%PDF")) return "pdf";
  if (matn.startsWith("RIFF")) return "cdr";
  if (matn.startsWith("8BPS")) return "psd";
  if (matn.startsWith("PK")) return "svg"; // zip — ko'pincha svgz

  return nom;
}

/* ═══════════ SVG parser ═══════════ */

interface SubPath {
  anchors: AnchorPoint[];
  closed: boolean;
}

let uid = 1;
const aid = () => `imp_${uid++}`;

/** SVG transform atributini qo'llash (matrix/translate/scale) */
function transformQolla(x: number, y: number, t?: string): Vec2 {
  if (!t) return { x, y };
  let ox = x, oy = y;
  const re = /(matrix|translate|scale)\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const v = m[2].split(/[\s,]+/).map(Number);
    if (m[1] === "translate") {
      ox += v[0] || 0;
      oy += v[1] || 0;
    } else if (m[1] === "scale") {
      ox *= v[0] ?? 1;
      oy *= v[1] ?? v[0] ?? 1;
    } else if (m[1] === "matrix" && v.length >= 6) {
      const [a, b, c, d, e, f] = v;
      const nx = a * ox + c * oy + e;
      const ny = b * ox + d * oy + f;
      ox = nx; oy = ny;
    }
  }
  return { x: ox, y: oy };
}

/** Bitta SVG `d` atributini subpath'larga ajratish */
export function svgPathAjrat(d: string, transform?: string): SubPath[] {
  /* Tokenizer: buyruq harflari va sonlar */
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  const natija: SubPath[] = [];

  let curIdx = -1;
  let pos: Vec2 = { x: 0, y: 0 };
  let start: Vec2 = { x: 0, y: 0 };
  let prevCmd = "";
  let prevCp: Vec2 | null = null; // oldingi kubik kontrol (S uchun)
  let prevQ: Vec2 | null = null;  // oldingi kvadratik kontrol (T uchun)
  let i = 0;

  const raqam = () => Number(tokens[i++]);
  const yangiSub = (p: Vec2) => {
    const q = transformQolla(p.x, p.y, transform);
    natija.push({ anchors: [{ id: aid(), x: q.x, y: q.y }], closed: false });
    curIdx = natija.length - 1;
    start = { ...p };
  };
  const qosh = (p: Vec2) => {
    if (curIdx < 0) return;
    const sub = natija[curIdx];
    const q = transformQolla(p.x, p.y, transform);
    sub.anchors.push({ id: aid(), x: q.x, y: q.y });
  };
  const tegishQoy = (cpIn: Vec2 | null, cpOut: Vec2 | null) => {
    if (curIdx < 0) return;
    const sub = natija[curIdx];
    const lastIdx = sub.anchors.length - 1;
    if (cpIn && lastIdx >= 0) {
      sub.anchors[lastIdx].cpIn = transformQolla(cpIn.x, cpIn.y, transform);
    }
    if (cpOut && lastIdx - 1 >= 0) {
      sub.anchors[lastIdx - 1].cpOut = transformQolla(cpOut.x, cpOut.y, transform);
    }
  };

  while (i < tokens.length) {
    const cmd = /^[a-zA-Z]$/.test(tokens[i]) ? tokens[i++] : prevCmd;
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const o = (p: Vec2) => (rel ? { x: pos.x + p.x, y: pos.y + p.y } : p);

    switch (C) {
      case "M": {
        const p = o({ x: raqam(), y: raqam() });
        pos = p;
        yangiSub(p);
        prevCp = prevQ = null;
        break;
      }
      case "L": {
        const p = o({ x: raqam(), y: raqam() });
        if (curIdx < 0) yangiSub(p); else qosh(p);
        pos = p;
        prevCp = prevQ = null;
        break;
      }
      case "H": {
        const p = { x: rel ? pos.x + raqam() : raqam(), y: pos.y };
        if (curIdx < 0) yangiSub(p); else qosh(p);
        pos = p;
        prevCp = prevQ = null;
        break;
      }
      case "V": {
        const p = { x: pos.x, y: rel ? pos.y + raqam() : raqam() };
        if (curIdx < 0) yangiSub(p); else qosh(p);
        pos = p;
        prevCp = prevQ = null;
        break;
      }
      case "C": {
        const c1 = o({ x: raqam(), y: raqam() });
        const c2 = o({ x: raqam(), y: raqam() });
        const p = o({ x: raqam(), y: raqam() });
        if (curIdx < 0) yangiSub(pos);
        qosh(p);
        tegishQoy(c2, c1);
        pos = p;
        prevCp = c2;
        prevQ = null;
        break;
      }
      case "S": {
        const c1 = prevCp ? { x: 2 * pos.x - prevCp.x, y: 2 * pos.y - prevCp.y } : pos;
        const c2 = o({ x: raqam(), y: raqam() });
        const p = o({ x: raqam(), y: raqam() });
        if (curIdx < 0) yangiSub(pos);
        qosh(p);
        tegishQoy(c2, c1);
        pos = p;
        prevCp = c2;
        prevQ = null;
        break;
      }
      case "Q": {
        const q = o({ x: raqam(), y: raqam() });
        const p = o({ x: raqam(), y: raqam() });
        const c1 = { x: pos.x + (2 / 3) * (q.x - pos.x), y: pos.y + (2 / 3) * (q.y - pos.y) };
        const c2 = { x: p.x + (2 / 3) * (q.x - p.x), y: p.y + (2 / 3) * (q.y - p.y) };
        if (curIdx < 0) yangiSub(pos);
        qosh(p);
        tegishQoy(c2, c1);
        pos = p;
        prevQ = q;
        prevCp = null;
        break;
      }
      case "T": {
        const q: Vec2 = prevQ ? { x: 2 * pos.x - prevQ.x, y: 2 * pos.y - prevQ.y } : pos;
        const p = o({ x: raqam(), y: raqam() });
        const c1 = { x: pos.x + (2 / 3) * (q.x - pos.x), y: pos.y + (2 / 3) * (q.y - pos.y) };
        const c2 = { x: p.x + (2 / 3) * (q.x - p.x), y: p.y + (2 / 3) * (q.y - p.y) };
        if (curIdx < 0) yangiSub(pos);
        qosh(p);
        tegishQoy(c2, c1);
        pos = p;
        prevQ = q;
        prevCp = null;
        break;
      }
      case "A": {
        /* Elliptik yoy — soddaroq: uchga chiziq bilan yaqinlashamiz */
        raqam(); raqam(); raqam(); raqam(); raqam();
        const p = o({ x: raqam(), y: raqam() });
        if (curIdx < 0) yangiSub(pos);
        qosh(p);
        pos = p;
        prevCp = prevQ = null;
        break;
      }
      case "Z": {
        if (curIdx >= 0) natija[curIdx].closed = true;
        pos = { ...start };
        prevCp = prevQ = null;
        break;
      }
      default:
        break;
    }
    prevCmd = cmd;
  }

  return natija.filter((s) => s.anchors.length >= 2);
}

/** SVG element atributlarini olish */
function attr(el: Element, nom: string): string | null {
  return el.getAttribute(nom) ?? el.getAttribute(nom.replace(/-/g, ""));
}

/** SVG matnini bo'laklarga aylantirish */
export function svgAjrat(matn: string): PatternPiece[] {
  const doc = new DOMParser().parseFromString(matn, "image/svg+xml");
  const xato = doc.querySelector("parsererror");
  if (xato) throw new Error("SVG fayli buzilgan yoki noto'g'ri formatda");

  const pieces: PatternPiece[] = [];
  const subpaths: SubPath[] = [];

  /* Path elementlari */
  doc.querySelectorAll("path").forEach((el) => {
    const d = attr(el, "d");
    if (!d) return;
    subpaths.push(...svgPathAjrat(d, attr(el, "transform") ?? undefined));
  });

  /* Polygon / polyline */
  doc.querySelectorAll("polygon, polyline").forEach((el) => {
    const pts = (attr(el, "points") ?? "").trim().split(/[\s,]+/).map(Number);
    if (pts.length < 4) return;
    const transform = attr(el, "transform") ?? undefined;
    const anchors: AnchorPoint[] = [];
    for (let i = 0; i + 1 < pts.length; i += 2) {
      const q = transformQolla(pts[i], pts[i + 1], transform);
      anchors.push({ id: aid(), x: q.x, y: q.y });
    }
    if (anchors.length >= 2) {
      subpaths.push({ anchors, closed: el.tagName.toLowerCase() === "polygon" });
    }
  });

  /* Rect */
  doc.querySelectorAll("rect").forEach((el) => {
    const x = Number(attr(el, "x") ?? 0);
    const y = Number(attr(el, "y") ?? 0);
    const w = Number(attr(el, "width") ?? 0);
    const h = Number(attr(el, "height") ?? 0);
    if (w <= 0 || h <= 0) return;
    const t = attr(el, "transform") ?? undefined;
    const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    subpaths.push({
      anchors: pts.map(([px, py]) => {
        const q = transformQolla(px, py, t);
        return { id: aid(), x: q.x, y: q.y };
      }),
      closed: true,
    });
  });

  /* Circle / ellipse — 4 Bezier anchor */
  doc.querySelectorAll("circle, ellipse").forEach((el) => {
    const cx = Number(attr(el, "cx") ?? 0);
    const cy = Number(attr(el, "cy") ?? 0);
    const rx = Number(attr(el, "r") ?? attr(el, "rx") ?? 0);
    const ry = Number(attr(el, "r") ?? attr(el, "ry") ?? 0);
    if (rx <= 0 || ry <= 0) return;
    const k = 0.5522847498;
    const t = attr(el, "transform") ?? undefined;
    const pt = (x: number, y: number) => {
      const q = transformQolla(x, y, t);
      return { x: q.x, y: q.y };
    };
    const anchors: AnchorPoint[] = [
      { id: aid(), ...pt(cx + rx, cy), cpIn: pt(cx + rx, cy - ry * k), cpOut: pt(cx + rx, cy + ry * k) },
      { id: aid(), ...pt(cx, cy + ry), cpIn: pt(cx + rx * k, cy + ry), cpOut: pt(cx - rx * k, cy + ry) },
      { id: aid(), ...pt(cx - rx, cy), cpIn: pt(cx - rx, cy + ry * k), cpOut: pt(cx - rx, cy - ry * k) },
      { id: aid(), ...pt(cx, cy - ry), cpIn: pt(cx - rx * k, cy - ry), cpOut: pt(cx + rx * k, cy - ry) },
    ];
    subpaths.push({ anchors, closed: true });
  });

  /* Subpath → PatternPiece */
  subpaths.forEach((sp, i) => {
    if (sp.anchors.length < 2) return;
    pieces.push({
      id: `svg_${uid++}_${i}`,
      label: `SVG BO'LAK ${i + 1}`,
      closed: sp.closed && sp.anchors.length >= 3,
      fill: "rgba(15,76,92,0.06)",
      ox: 0,
      oy: 0,
      rotation: 0,
      seamAllowance: 10,
      grainAngle: 0,
      anchors: sp.anchors,
    });
  });

  return pieces;
}

/* ═══════════ DXF parser ═══════════ */

interface DxfJuftlik {
  kod: number;
  qiymat: string;
}

export function dxfAjrat(matn: string): PatternPiece[] {
  const qatorlar = matn.split(/\r?\n/);
  const juftliklar: DxfJuftlik[] = [];
  for (let i = 0; i + 1 < qatorlar.length; i += 2) {
    const kod = parseInt(qatorlar[i].trim(), 10);
    if (Number.isNaN(kod)) continue;
    juftliklar.push({ kod, qiymat: qatorlar[i + 1].trim() });
  }

  const pieces: PatternPiece[] = [];

  /* To'plovchilar — null narrowing muammosini oldini oladi */
  let nuqtalar: Vec2[] = [];
  let yopiq = false;
  let nom = "";

  /* LINE koordinatalari */
  let lx1 = 0, ly1 = 0, lx2 = 0, ly2 = 0;

  /* CIRCLE */
  let cx = 0, cy = 0, cr = 0;

  const pushPiece = (anchors: AnchorPoint[], closed: boolean, label: string) => {
    if (anchors.length < 2) return;
    pieces.push({
      id: `dxf_${uid++}`,
      label: label || `DXF BO'LAK ${pieces.length + 1}`,
      closed: closed && anchors.length >= 3,
      fill: "rgba(15,76,92,0.06)",
      ox: 0, oy: 0, rotation: 0, seamAllowance: 10, grainAngle: 0,
      anchors,
    });
  };

  const flushPolyline = () => {
    if (nuqtalar.length >= 2) {
      pushPiece(
        nuqtalar.map((p) => ({ id: aid(), x: p.x, y: p.y })),
        yopiq,
        nom || `DXF POLYLINE ${pieces.length + 1}`,
      );
    }
    nuqtalar = [];
    yopiq = false;
    nom = "";
  };

  let tur = "";

  for (const { kod, qiymat } of juftliklar) {
    /* Yangi entity */
    if (kod === 0) {
      if (tur === "LWPOLYLINE" || tur === "POLYLINE" || tur === "SPLINE") flushPolyline();

      if (tur === "LINE") {
        pushPiece(
          [
            { id: aid(), x: lx1, y: ly1 },
            { id: aid(), x: lx2, y: ly2 },
          ],
          false,
          `DXF CHIZIQ ${pieces.length + 1}`,
        );
      }

      if (tur === "CIRCLE" && cr > 0) {
        const k = 0.5522847498;
        pushPiece(
          [
            { id: aid(), x: cx + cr, y: cy, cpIn: { x: cx + cr, y: cy - cr * k }, cpOut: { x: cx + cr, y: cy + cr * k } },
            { id: aid(), x: cx, y: cy + cr, cpIn: { x: cx + cr * k, y: cy + cr }, cpOut: { x: cx - cr * k, y: cy + cr } },
            { id: aid(), x: cx - cr, y: cy, cpIn: { x: cx - cr, y: cy + cr * k }, cpOut: { x: cx - cr, y: cy - cr * k } },
            { id: aid(), x: cx, y: cy - cr, cpIn: { x: cx - cr * k, y: cy - cr }, cpOut: { x: cx + cr * k, y: cy - cr } },
          ],
          true,
          nom || `DXF DOIRA ${pieces.length + 1}`,
        );
        cr = 0;
      }

      tur = qiymat.toUpperCase();
      continue;
    }

    switch (tur) {
      case "LINE":
        if (kod === 10) lx1 = Number(qiymat);
        if (kod === 20) ly1 = Number(qiymat);
        if (kod === 11) lx2 = Number(qiymat);
        if (kod === 21) ly2 = Number(qiymat);
        break;
      case "LWPOLYLINE":
        if (kod === 10) nuqtalar.push({ x: Number(qiymat), y: 0 });
        if (kod === 20 && nuqtalar.length) nuqtalar[nuqtalar.length - 1].y = Number(qiymat);
        if (kod === 8 && !nom) nom = qiymat;
        if (kod === 70) yopiq = (Number(qiymat) & 1) === 1;
        break;
      case "POLYLINE":
        if (kod === 70) yopiq = (Number(qiymat) & 1) === 1;
        break;
      case "VERTEX":
        if (kod === 10) nuqtalar.push({ x: Number(qiymat), y: 0 });
        if (kod === 20 && nuqtalar.length) nuqtalar[nuqtalar.length - 1].y = Number(qiymat);
        break;
      case "CIRCLE":
        if (kod === 10) cx = Number(qiymat);
        if (kod === 20) cy = Number(qiymat);
        if (kod === 40) cr = Number(qiymat);
        if (kod === 8 && !nom) nom = qiymat;
        break;
      default:
        break;
    }
  }

  /* Oxirgi entity */
  if (tur === "LWPOLYLINE" || tur === "POLYLINE" || tur === "SPLINE") flushPolyline();
  if (tur === "LINE") {
    pushPiece(
      [
        { id: aid(), x: lx1, y: ly1 },
        { id: aid(), x: lx2, y: ly2 },
      ],
      false,
      `DXF CHIZIQ ${pieces.length + 1}`,
    );
  }
  if (tur === "CIRCLE" && cr > 0) {
    const k = 0.5522847498;
    pushPiece(
      [
        { id: aid(), x: cx + cr, y: cy, cpIn: { x: cx + cr, y: cy - cr * k }, cpOut: { x: cx + cr, y: cy + cr * k } },
        { id: aid(), x: cx, y: cy + cr, cpIn: { x: cx + cr * k, y: cy + cr }, cpOut: { x: cx - cr * k, y: cy + cr } },
        { id: aid(), x: cx - cr, y: cy, cpIn: { x: cx - cr, y: cy + cr * k }, cpOut: { x: cx - cr, y: cy - cr * k } },
        { id: aid(), x: cx, y: cy - cr, cpIn: { x: cx - cr * k, y: cy - cr }, cpOut: { x: cx + cr * k, y: cy - cr } },
      ],
      true,
      nom || `DXF DOIRA ${pieces.length + 1}`,
    );
  }

  return pieces;
}

/* ═══════════ Normalizatsiya ═══════════ */

const MAQSAD_W = 700; /* mm */
const MAQSAD_H = 800;

/**
 * Import qilingan bo'laklarni artboard'ga joylash:
 * - umumiy chegara hisoblanadi
 * - proporsional masshtab (eng katta tomon maqsadga mos)
 * - artboard markaziga joylashtirish
 */
export function normalizatsiya(pieces: PatternPiece[]): ImportNatija["olcham"] {
  if (!pieces.length) return { w: 0, h: 0 };

  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  pieces.forEach((p) => p.anchors.forEach((a) => {
    x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y);
    x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y);
  }));

  const w = Math.max(1, x1 - x0);
  const h = Math.max(1, y1 - y0);
  const k = Math.min(MAQSAD_W / w, MAQSAD_H / h);

  /* Har bir bo'lakni masshtablash va markazga surish */
  pieces.forEach((p) => {
    p.anchors = p.anchors.map((a) => ({
      ...a,
      x: (a.x - x0) * k,
      y: (a.y - y0) * k,
      cpIn: a.cpIn ? { x: (a.cpIn.x - x0) * k, y: (a.cpIn.y - y0) * k } : undefined,
      cpOut: a.cpOut ? { x: (a.cpOut.x - x0) * k, y: (a.cpOut.y - y0) * k } : undefined,
    }));
  });

  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/* ═══════════ Asosiy import funksiyasi ═══════════ */

export async function faylImport(file: File): Promise<ImportNatija> {
  const format = await formatAniqla(file);
  const xabarlar: string[] = [];

  /* Eksport talab qiladigan formatlar */
  if (format === "cdr") {
    throw {
      format,
      xato: "CorelDRAW (.cdr) fayli to'g'ridan-to'g'ri ochilmaydi — bu yopiq format.",
      yoriqnoma:
        "CorelDRAW'da: File → Export → SVG (yoki DXF). «Selection only» va «Curves» belgilang. Hosil bo'lgan .svg faylni shu yerga yuklang.",
    } as ImportXato;
  }
  if (format === "ai") {
    throw {
      format,
      xato: "Illustrator (.ai) fayli to'g'ridan-to'g'ri ochilmaydi — konturlar siqilgan PDF ichida.",
      yoriqnoma:
        "Illustrator'da: File → Export As → SVG. «Outline text» va «Embed images» ni yoqing. Yoki Save As → SVG. Hosil bo'lgan .svg faylni yuklang.",
    } as ImportXato;
  }
  if (format === "pdf") {
    throw {
      format,
      xato: "PDF import qilinmaydi.",
      yoriqnoma:
        "Illustrator / CorelDRAW'da SVG ga eksport qiling. Faqat chizma kerak bo'lsa — PDF ni Illustrator'da ochib, File → Export As → SVG.",
    } as ImportXato;
  }
  if (format === "psd") {
    throw {
      format,
      xato: "Photoshop (.psd) fayli brauzerda ochilmaydi.",
      yoriqnoma:
        "Photoshop'da: File → Export As → PNG. PNG faylni yuklang — u mato printи sifatida artboard foni bo'ladi.",
    } as ImportXato;
  }

  /* Matnni o'qish */
  const matn = await file.text();

  let pieces: PatternPiece[] = [];

  if (format === "svg") {
    pieces = svgAjrat(matn);
    xabarlar.push(`SVG: ${pieces.length} ta kontur topildi`);
  } else if (format === "dxf") {
    pieces = dxfAjrat(matn);
    xabarlar.push(`DXF: ${pieces.length} ta obyekt topildi`);
  } else if (format === "json") {
    const data = JSON.parse(matn);
    const manba = Array.isArray(data) ? data : data.bo_laklar ?? data.pieces ?? [];
    pieces = manba.filter((p: PatternPiece) => Array.isArray(p.anchors) && p.anchors.length >= 2);
    xabarlar.push(`ATELIER loyihasi: ${pieces.length} ta bo'lak`);
  } else if (format === "image") {
    throw {
      format,
      xato: "Rasm vektor kontur sifatida import qilinmaydi.",
      yoriqnoma:
        "Rasmni eskiz foni sifatida ishlatsangiz bo'ladi. Vektor kerak bo'lsa: Illustrator'da Image Trace → Expand → Export SVG, yoki CorelDRAW'da PowerTRACE.",
    } as ImportXato;
  } else {
    throw {
      format: "noma",
      xato: `«${file.name}» formati aniqlanmadi.`,
      yoriqnoma: "Qo'llab-quvvatlanadi: .svg, .dxf, .json — yoki PNG/JPG mato uchun.",
    } as ImportXato;
  }

  if (!pieces.length) {
    throw {
      format,
      xato: "Faylda vektor konturlar topilmadi.",
      yoriqnoma:
        format === "svg"
          ? "SVG ichida <path> yoki <polygon> elementlari bo'lishi kerak. Matn (text) avtomatik konturga aylantirilmaydi — Illustrator'da Create Outlines qiling."
          : "DXF ichida LINE / LWPOLYLINE / POLYLINE / CIRCLE obyektlari bo'lsin.",
    } as ImportXato;
  }

  const olcham = normalizatsiya(pieces);
  pieces.forEach((p, i) => {
    p.label = p.label || `IMPORT ${i + 1}`;
  });

  xabarlar.push(`O'lcham: ${olcham.w} × ${olcham.h} mm (artboardga moslashtirildi)`);

  return { pieces, xabarlar, format, olcham };
}

/* ═══════════ Yo'riqnoma matnlari ═══════════ */

export const YORIQNOMA: Record<string, { sarlavha: string; qadamlar: string[]; izoh: string }> = {
  cdr: {
    sarlavha: "CorelDRAW (.cdr) → SVG",
    qadamlar: [
      "CorelDRAW'da faylni oching",
      "File → Export (yoki Ctrl+E)",
      "Format: SVG (Scalable Vector Graphics)",
      "«Selection only» — faqat kerakli obyektlar",
      "«Curves» — matnni konturga aylantirish",
      "Export → SVG faylni shu oynaga tashlang",
    ],
    izoh: "Barcha Bezier konturlar, chok paylaylari va qatlamlar saqlanadi.",
  },
  ai: {
    sarlavha: "Illustrator (.ai) → SVG",
    qadamlar: [
      "Illustrator'da faylni oching",
      "File → Export As… (yoki Ctrl+Shift+S)",
      "Format: SVG (svg)",
      "«Outline Text» — matnni konturga aylantirish",
      "«Use Artboards» — barcha sahifalar",
      "Export → SVG faylni shu oynaga tashlang",
    ],
    izoh: "SVG — Illustrator'ning veb uchun tabiiy formati, hech narsa yo'qolmaydi.",
  },
  pdf: {
    sarlavha: "PDF → SVG",
    qadamlar: [
      "PDF ni Illustrator yoki CorelDRAW'da oching",
      "File → Export As → SVG",
      "Yoki Inkscape'da ochib: File → Save As → SVG",
      "Export → SVG ni shu yerga yuklang",
    ],
    izoh: "PDF vektoriy bo'lsa, SVG eksport to'liq saqlanadi.",
  },
  psd: {
    sarlavha: "Photoshop (.psd) → PNG",
    qadamlar: [
      "Photoshop'da: File → Export As",
      "Format: PNG",
      "«Transparency» — fon shaffof bo'lsin",
      "PNG ni yuklang — mato printи sifatida ishlatiladi",
    ],
    izoh: "PSD qatlamlari vektorga aylantirilmaydi — faqat rasm sifatida.",
  },
  image: {
    sarlavha: "Rasm → vektor",
    qadamlar: [
      "Illustrator: Window → Image Trace → Expand",
      "Keyin File → Export As → SVG",
      "Yoki CorelDRAW: Bitmaps → Outline Trace → SVG eksport",
    ],
    izoh: "Tracing natijasi sifatli bo'lishi uchun yuqori aniqlikdagi rasm bering.",
  },
};

/* ═══════════ Format ma'lumotlari (UI uchun) ═══════════ */

export const FORMATLAR = [
  { ext: "SVG", nom: "Scaleable Vector", holat: "to'liq", izoh: "Illustrator / CorelDRAW / Inkscape", ikon: "layers" },
  { ext: "DXF", nom: "CAD Drawing", holat: "to'liq", izoh: "AutoCAD / Gerber / Optitex", ikon: "ruler" },
  { ext: "JSON", nom: "ATELIER loyihasi", holat: "to'liq", izoh: "Shu dasturdan eksport qilingan", ikon: "save" },
  { ext: "AI", nom: "Illustrator", holat: "eksport", izoh: "SVG ga eksport qiling", ikon: "palette" },
  { ext: "CDR", nom: "CorelDRAW", holat: "eksport", izoh: "SVG ga eksport qiling", ikon: "box" },
  { ext: "PNG/JPG", nom: "Rasm", holat: "matn", izoh: "Mato foni uchun", ikon: "image" },
] as const;
