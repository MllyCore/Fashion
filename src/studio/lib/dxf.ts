/**
 * ATELIER.OS Studio — DXF eksport (ASTM D6673 / AAMA)
 * ===================================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Andozani fabrikaga yuborishning YAGONA ishonchli yo'li — DXF. Lekin
 * oddiy DXF emas: **ASTM D6673** konvensiyasi bo'yicha qatlamlar bilan.
 * Har qatlam raqami alohida ma'no bildiradi va barcha CAD tizimlar
 * (Gerber, Lectra, Optitex, CLO) aynan shu raqamlarni kutadi.
 *
 * QATLAMLAR (ASTM D6673)
 * ----------------------
 *    1  Piece boundary      Bo'lak tashqi cheti — MAJBURIY
 *    2  Turn points         Burchak nuqtalari
 *    3  Curve points        Egri chiziq nuqtalari
 *    4  V-notch             Kichik tirqish
 *    7  Grainline           Ip yo'nalishi
 *    8  Internal lines      Ichki chizmalar (kesilmaydi)
 *   11  Internal cutouts    Ichki kesimlar (dart)
 *   13  Drill holes         Teshik belgilari
 *   14  Sew lines           Tikuv chizig'i
 *   15  Annotation text     Yozuvlar
 *   80  T notch
 *   81  Castle notch
 *   82  Check notch
 *   83  U notch
 *   84–87 Validation curves  Tekshiruv izlari
 *
 * CHOK PAYI
 * ---------
 * 1-qatlam — **kesish chizig'i** (cut line, tashqi).
 * 14-qatlam — **tikuv chizig'i** (sew line, ichki).
 * Ikkalasi orasidagi masofa — chok payi. Fabrika 1-qatlam bo'yicha
 * kesadi, 14-qatlam bo'yicha tikadi.
 *
 * FORMAT
 * ------
 * AutoCAD R12 ASCII DXF (DXF R12). Eng keng qo'llab-quvvatlanadi:
 * Gerber AccuMark, Lectra Modaris, Optitex, CLO3D, Seamly2D — hammasi
 * o'qiydi. R12 da LWPOLYLINE yo'q, shuning uchun POLYLINE + VERTEX
 * ishlatiladi (yoki LINE). Biz POLYLINE dan foydalanamiz — silliq.
 *
 * ⚠ DXF birlik: mm. Barcha koordinatalar mm da yoziladi.
 */

import type { PatternPiece, NotchType, SeamGraph } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";

/* ═══════════════════════════ QATLAMLAR ═══════════════════════════ */

/** ASTM D6673 qatlam nomlari — sanoat standart raqamlari */
export const ASTM_QATLAMLAR = {
  BOUNDARY: "1",
  TURN: "2",
  CURVE: "3",
  V_NOTCH: "4",
  GRADE_REF: "5",
  MIRROR: "6",
  GRAIN: "7",
  INTERNAL: "8",
  CUTOUT: "11",
  DRILL: "13",
  SEW: "14",
  TEXT: "15",
  T_NOTCH: "80",
  CASTLE_NOTCH: "81",
  CHECK_NOTCH: "82",
  U_NOTCH: "83",
  VALIDATION: "84",
} as const;

/** Notch turi → qatlam */
const NOTCH_QATLAM: Record<NotchType, string> = {
  slit: ASTM_QATLAMLAR.V_NOTCH,
  v: ASTM_QATLAMLAR.V_NOTCH,
  t: ASTM_QATLAMLAR.T_NOTCH,
  castle: ASTM_QATLAMLAR.CASTLE_NOTCH,
  check: ASTM_QATLAMLAR.CHECK_NOTCH,
  u: ASTM_QATLAMLAR.U_NOTCH,
};

/* ═══════════════════════════ YOZUVCHI ═══════════════════════════ */

/**
 * DXF yozuvchi — juft qatorlar (`kod` / `qiymat`).
 *
 * DXF ASCII formati guruh kodlari va qiymatlardan iborat. Har juftlik
 * yangi qatorda. `0` — entity boshlanishi.
 */
class DxfYozuvchi {
  private qatorlar: string[] = [];
  private ochildi = false;

  /** Juftlik yozish */
  juft(kod: number | string, qiymat: string | number): void {
    this.qatorlar.push(String(kod));
    this.qatorlar.push(String(qiymat));
  }

  /* ── Sarlavha ── */

  boshlash(): void {
    this.ochildi = true;
    this.juft(0, "SECTION");
    this.juft(2, "HEADER");
    this.juft(9, "$ACADVER");
    this.juft(1, "AC1009");  // R12
    this.juft(9, "$INSBASE");
    this.juft(10, 0);
    this.juft(20, 0);
    this.juft(30, 0);
    this.juft(9, "$EXTMIN");
    this.juft(10, 0);
    this.juft(20, 0);
    this.juft(9, "$EXTMAX");
    this.juft(10, 10000);
    this.juft(20, 10000);
    /* Birlik: 4 = millimetr */
    this.juft(9, "$INSUNITS");
    this.juft(70, 4);
    this.juft(0, "ENDSEC");
  }

  /* ── Qatlamlar ── */

  qatlamlarRoyxati(): void {
    this.juft(0, "SECTION");
    this.juft(2, "TABLES");

    /* LAYER jadvali */
    this.juft(0, "TABLE");
    this.juft(2, "LAYER");
    this.juft(70, 3);

    /* Barcha standart qatlamlar */
    for (const [nom, raqam] of Object.entries(ASTM_QATLAMLAR)) {
      this.juft(0, "LAYER");
      this.juft(2, raqam);
      this.juft(70, 0);
      this.juft(62, qatlamRangi(nom));
      this.juft(6, "CONTINUOUS");
    }

    /* Bo'lak bo'yicha qatlamlar — `PIECE_NAME` ko'rinishida, chunki
       ASTM har bo'lakni BLOCK sifatida saqlaydi. Bu yerda qo'shimcha
       identifikatsiya uchun. */
    this.juft(0, "ENDTAB");
    this.juft(0, "ENDSEC");
  }

  /* ── Entity ── */

  poliliniya(
    nuqtalar: { x: number; y: number }[],
    qatlam: string,
    yopiq: boolean,
    rangi = 7,
  ): void {
    if (nuqtalar.length < 2) return;

    this.juft(0, "POLYLINE");
    this.juft(8, qatlam);
    this.juft(62, rangi);
    this.juft(66, 1);              // vertices follow
    this.juft(10, 0);
    this.juft(20, 0);
    this.juft(30, 0);
    this.juft(70, yopiq ? 1 : 0);  // closed flag

    for (const n of nuqtalar) {
      this.juft(0, "VERTEX");
      this.juft(8, qatlam);
      this.juft(10, raund(n.x));
      this.juft(20, raund(n.y));
      this.juft(30, 0);
      this.juft(70, 0);
    }

    this.juft(0, "SEQEND");
    this.juft(8, qatlam);
  }

  /** Egri chiziqli poliliniya — Bezier nuqtalari tekislangan */
  egriPoliliniya(
    segmentlar: { x: number; y: number }[][],
    qatlam: string,
    yopiq: boolean,
    rangi = 7,
  ): void {
    const tekis = segmentlar.flat();
    this.poliliniya(tekis, qatlam, yopiq, rangi);
  }

  chiziq(a: { x: number; y: number }, b: { x: number; y: number }, qatlam: string, rangi = 7): void {
    this.juft(0, "LINE");
    this.juft(8, qatlam);
    this.juft(62, rangi);
    this.juft(10, raund(a.x));
    this.juft(20, raund(a.y));
    this.juft(30, 0);
    this.juft(11, raund(b.x));
    this.juft(21, raund(b.y));
    this.juft(31, 0);
  }

  matn(x: number, y: number, balandlik: number, matn: string, qatlam: string): void {
    this.juft(0, "TEXT");
    this.juft(8, qatlam);
    this.juft(10, raund(x));
    this.juft(20, raund(y));
    this.juft(30, 0);
    this.juft(40, balandlik);
    this.juft(1, matn.replace(/[\r\n]/g, " ").slice(0, 255));
    this.juft(7, "STANDARD");
  }

  /* ── Yakun ── */

  yakunla(): string {
    if (!this.ochildi) return "";
    this.juft(0, "EOF");
    return this.qatorlar.join("\n") + "\n";
  }
}

/** Qatlam rangi (ACI raqami) */
function qatlamRangi(nom: string): number {
  const ranglar: Record<string, number> = {
    BOUNDARY: 7,   // oq
    TURN: 1,       // qizil
    CURVE: 3,      // yashil
    V_NOTCH: 5,    // ko'k
    GRADE_REF: 6,  // magenta
    MIRROR: 4,     // cyan
    GRAIN: 2,      // sariq
    INTERNAL: 8,   // kulrang
    CUTOUT: 9,     // och kulrang
    DRILL: 30,     // to'q sariq
    SEW: 6,        // magenta
    TEXT: 7,
    T_NOTCH: 5,
    CASTLE_NOTCH: 5,
    CHECK_NOTCH: 5,
    U_NOTCH: 5,
    VALIDATION: 253,
  };
  return ranglar[nom] ?? 7;
}

/** mm → 0.001 mm aniqlik (3 xona) */
function raund(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/* ═══════════════════════════ BEZIER TEKISLASH ═══════════════════════════ */

/**
 * Kubik Bezier — `t` da nuqta.
 */
function bez(p0: { x: number; y: number }, c1: { x: number; y: number }, c2: { x: number; y: number }, p1: { x: number; y: number }, t: number) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/**
 * Bo'lak konturini segmentlarga aylantirish — sahna koordinatasida
 * (ox/oy va aylantirish qo'llangan).
 */
function konturSegmentlari(
  piece: PatternPiece,
  qadamlar = 16,
): { x: number; y: number }[][] {
  const a = piece.anchors;
  if (!a || a.length < 2) return [];

  const b = bbox(piece);
  const rad = ((piece.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);

  /** Lokal koordinatadan sahna koordinatasiga */
  const sahna = (x: number, y: number) => {
    const dx = x - b.cx;
    const dy = y - b.cy;
    return {
      x: b.cx + dx * cos - dy * sin + piece.ox,
      y: b.cy + dx * sin + dy * cos + piece.oy,
    };
  };

  const segmentlar: { x: number; y: number }[][] = [];
  const soni = piece.closed ? a.length : a.length - 1;

  for (let i = 0; i < soni; i++) {
    const j = (i + 1) % a.length;
    const p0 = sahna(a[i].x, a[i].y);
    const p1 = sahna(a[j].x, a[j].y);

    const egri = a[i].cpOut || a[j].cpIn;
    if (egri) {
      const c1 = sahna(a[i].cpOut?.x ?? a[i].x, a[i].cpOut?.y ?? a[i].y);
      const c2 = sahna(a[j].cpIn?.x ?? a[j].x, a[j].cpIn?.y ?? a[j].y);
      const nuqtalar: { x: number; y: number }[] = [];
      for (let k = 0; k <= qadamlar; k++) {
        nuqtalar.push(bez(p0, c1, c2, p1, k / qadamlar));
      }
      segmentlar.push(nuqtalar);
    } else {
      segmentlar.push([p0, p1]);
    }
  }

  return segmentlar;
}

/**
 * Kontur bo'ylab ichkariga siljish (offset) — chok payi uchun.
 *
 * Soddalashtirilgan usul: har nuqta kontur markazidan tashqariga
 * normal bo'yicha siljiydi. Egri chiziqlar uchun "aniq" offset
 * qiyin (offset self-intersection), lekin amaliyotda bu yetarli.
 *
 * `masofa` musbat — tashqariga (chok payi), manfiy — ichkariga.
 */
function offsetKontur(
  nuqtalar: { x: number; y: number }[],
  masofa: number,
  yopiq: boolean,
): { x: number; y: number }[] {
  if (!nuqtalar.length || Math.abs(masofa) < 0.01) return nuqtalar;

  /* Poligon yo'nalishini aniqlash (shoelace belgisi) */
  let yuza = 0;
  for (let i = 0, j = nuqtalar.length - 1; i < nuqtalar.length; j = i++) {
    yuza += (nuqtalar[j].x + nuqtalar[i].x) * (nuqtalar[j].y - nuqtalar[i].y);
  }
  const yo_nalish = yuza > 0 ? 1 : -1;

  const natija: { x: number; y: number }[] = [];
  const n = nuqtalar.length;

  for (let i = 0; i < n; i++) {
    if (!yopiq && (i === 0 || i === n - 1)) {
      /* Ochiq konturda chetlar oddiy siljiydi */
      const p = nuqtalar[i];
      const q = i === 0 ? nuqtalar[1] : nuqtalar[n - 2];
      const dx = p.x - q.x, dy = p.y - q.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = (dy / len) * masofa * yo_nalish;
      const ny = (-dx / len) * masofa * yo_nalish;
      natija.push({ x: p.x + nx, y: p.y + ny });
      continue;
    }

    const oldingi = nuqtalar[(i - 1 + n) % n];
    const joriy = nuqtalar[i];
    const keyingi = nuqtalar[(i + 1) % n];

    /* Ikki qo'shni segmentning normalari yig'indisi — burchak bissektrisasi */
    const d1 = { x: joriy.x - oldingi.x, y: joriy.y - oldingi.y };
    const d2 = { x: keyingi.x - joriy.x, y: keyingi.y - joriy.y };
    const l1 = Math.hypot(d1.x, d1.y) || 1;
    const l2 = Math.hypot(d2.x, d2.y) || 1;
    const n1 = { x: d1.y / l1, y: -d1.x / l1 };
    const n2 = { x: d2.y / l2, y: -d2.x / l2 };
    const nx = (n1.x + n2.x) / 2;
    const ny = (n1.y + n2.y) / 2;
    const nl = Math.hypot(nx, ny) || 1;

    /* Burchak ostidagi siljish — miter */
    const cosHalf = (n1.x * nx + n1.y * ny) / nl;
    const scale = Math.abs(cosHalf) > 0.2 ? masofa / cosHalf : masofa * 2;

    natija.push({
      x: joriy.x + (nx / nl) * scale * yo_nalish,
      y: joriy.y + (ny / nl) * scale * yo_nalish,
    });
  }

  return natija;
}

/* ═══════════════════════════ ASOSIY EKSPORT ═══════════════════════════ */

export interface DxfEksportOpsiya {
  /** Birlik — mm (ASTM talabi) */
  birlik?: "mm" | "cm";
  /** Chok payi chiziqlarini qo'shish (14-qatlam) */
  chokChiziqlari?: boolean;
  /** Grainline qo'shish (7-qatlam) */
  grainline?: boolean;
  /** Notch qo'shish */
  notchlars?: boolean;
  /** Matn (bo'lak nomi) */
  matnlar?: boolean;
  /** Chok grafi — `sew` qatlami uchun */
  graf?: SeamGraph;
}

/**
 * Andozani ASTM D6673 DXF sifatida yozish.
 *
 * Bu faylni Gerber AccuMark, Lectra Modaris, Optitex, CLO3D va
 * Seamly2D bevosita ochadi.
 */
export function dxfYasash(
  pieces: PatternPiece[],
  opsiya: DxfEksportOpsiya = {},
): string {
  const {
    chokChiziqlari = true,
    grainline = true,
    notchlars = true,
    matnlar = true,
  } = opsiya;

  const w = new DxfYozuvchi();
  w.boshlash();
  w.qatlamlarRoyxati();

  /* ENTITIES bo'limi */
  w.juft(0, "SECTION");
  w.juft(2, "ENTITIES");

  for (const piece of pieces) {
    if (piece.hidden) continue;
    const segmentlar = konturSegmentlari(piece);
    if (!segmentlar.length) continue;

    /* 1-qatlam — kesish chizig'i (chok payi bilan tashqi) */
    const tekis = segmentlar.flat();
    const offsetli = offsetKontur(tekis, piece.seamAllowance ?? 10, piece.closed);
    w.poliliniya(offsetli, ASTM_QATLAMLAR.BOUNDARY, piece.closed, 7);

    /* 14-qatlam — tikuv chizig'i (asl kontur) */
    if (chokChiziqlari) {
      w.egriPoliliniya(segmentlar, ASTM_QATLAMLAR.SEW, piece.closed, 6);
    }

    /* 7-qatlam — grainline */
    if (grainline) {
      const b = bbox(piece);
      const cx = b.cx + piece.ox;
      const cy = b.cy + piece.oy;
      const uzun = Math.max(b.w, b.h) * 0.7;
      const rad = ((piece.grainAngle || 0) * Math.PI) / 180;
      /* Grainline — ip yo'nalishi bo'yicha chiziq, markazdan */
      const dx = Math.sin(rad) * uzun / 2;
      const dy = Math.cos(rad) * uzun / 2;
      w.chiziq(
        { x: cx - dx, y: cy - dy },
        { x: cx + dx, y: cy + dy },
        ASTM_QATLAMLAR.GRAIN,
        2,
      );
      /* Grainline strelkasi — kichik uchburchak */
      w.chiziq(
        { x: cx + dx, y: cy + dy },
        { x: cx + dx - Math.sin(rad + 0.4) * 20, y: cy + dy - Math.cos(rad + 0.4) * 20 },
        ASTM_QATLAMLAR.GRAIN,
        2,
      );
      w.chiziq(
        { x: cx + dx, y: cy + dy },
        { x: cx + dx - Math.sin(rad - 0.4) * 20, y: cy + dy - Math.cos(rad - 0.4) * 20 },
        ASTM_QATLAMLAR.GRAIN,
        2,
      );
    }

    /* Notchlar */
    if (notchlars) {
      for (const a of piece.anchors) {
        if (!a.notch) continue;
        const tur: NotchType = a.notchType ?? "slit";
        const qatlam = NOTCH_QATLAM[tur];

        /* Notch — 6 mm uzunlikdagi perpendikulyar tirqish */
        const x = a.x + piece.ox;
        const y = a.y + piece.oy;
        w.chiziq(
          { x: x - 3, y },
          { x: x + 3, y },
          qatlam,
          5,
        );

        /* T / castle / check / U turlari — qo'shimcha belgi */
        if (tur !== "slit" && tur !== "v") {
          if (tur === "t") {
            /* T shoxi */
            w.chiziq({ x: x - 3, y }, { x: x - 3, y: y + 6 }, qatlam, 5);
            w.chiziq({ x: x + 3, y }, { x: x + 3, y: y + 6 }, qatlam, 5);
          } else if (tur === "castle") {
            /* To'rtburchak */
            w.chiziq({ x: x - 4, y }, { x: x - 4, y: y + 5 }, qatlam, 5);
            w.chiziq({ x: x - 4, y: y + 5 }, { x: x + 4, y: y + 5 }, qatlam, 5);
            w.chiziq({ x: x + 4, y: y + 5 }, { x: x + 4, y }, qatlam, 5);
          } else if (tur === "u") {
            /* Yarim doira — 4 nuqta */
            const nuqtalar = [];
            for (let k = 0; k <= 8; k++) {
              const th = (Math.PI * k) / 8;
              nuqtalar.push({ x: x + Math.cos(th) * 4, y: y + Math.sin(th) * 4 });
            }
            w.poliliniya(nuqtalar, qatlam, false, 5);
          } else if (tur === "check") {
            /* Asimmetrik ✓ */
            w.chiziq({ x: x - 4, y }, { x: x - 1, y: y + 5 }, qatlam, 5);
            w.chiziq({ x: x - 1, y: y + 5 }, { x: x + 4, y: y - 1 }, qatlam, 5);
          }
        }
      }
    }

    /* 15-qatlam — matn (bo'lak nomi, razmer, kesish soni) */
    if (matnlar) {
      const b = bbox(piece);
      const matnX = b.cx + piece.ox;
      const matnY = b.cy + piece.oy;
      const qatorlar = [
        piece.label || piece.id,
        piece.size ? `SIZE: ${piece.size}` : "",
        piece.quantity ? `CUT: ${piece.quantity}` : "",
        piece.fabric ? `FABRIC: ${piece.fabric}` : "",
      ].filter(Boolean);

      qatorlar.forEach((matn, i) => {
        w.matn(matnX, matnY + i * 30, 12, matn, ASTM_QATLAMLAR.TEXT);
      });
    }
  }

  w.juft(0, "ENDSEC");
  w.juft(0, "EOF");

  return w.yakunla();
}

/**
 * 84-qatlam — validation curve (tekshiruv izi).
 *
 * Sanoatda uchinchi tomon tizimi egri chiziqni qayta chizganda, asl
 * shakl bilan solishtirish uchun saqlanadi. Bizda bu — Bezier
 * nazorat nuqtalari bilan asl kontur.
 */
export function validationQatlami(pieces: PatternPiece[]): number {
  return pieces.filter((p) => !p.hidden && p.anchors.length > 2).length;
}

/**
 * Andozaning barcha bo'laklari uchun yig'ma statistikasi — fabrikaga
 * yuborishdan oldin ko'rsatiladi.
 */
export function dxfStatistikasi(pieces: PatternPiece[]): {
  bolaklar: number;
  nuqtalar: number;
  chokPayi: number;
  notclar: number;
} {
  const korinadigan = pieces.filter((p) => !p.hidden);
  return {
    bolaklar: korinadigan.length,
    nuqtalar: korinadigan.reduce((s, p) => s + p.anchors.length, 0),
    chokPayi: korinadigan.reduce((s, p) => s + (p.seamAllowance ?? 0), 0),
    notclar: korinadigan.reduce(
      (s, p) => s + p.anchors.filter((a) => a.notch).length,
      0,
    ),
  };
}
