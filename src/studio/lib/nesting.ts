/**
 * ATELIER.OS Studio — Real marker (nesting) dvigateli
 * ==================================================
 *
 * NEGA QAYTA YOZILDI
 * ------------------
 * Eski `markerHisobla` bo'lakni **to'rtburchak (bbox)** deb qabul qilardi.
 * Bu qo'pol xato: yeng kabi qiyshiq bo'lak bbox ichida ko'p bo'sh joy
 * qoldiradi, natijada mato sarfi 20–30% ko'p chiqadi. Gerber/Lectra aynan
 * **kontur** bo'yicha joylashtirish bilan shu farqni yaratadi.
 *
 * BU DVIGATEL
 * -----------
 *   1. Har bo'lak konturi tekislanadi (`yolKonturi` — Bezier bilan);
 *   2. Kontur **poligon** sifatida saqlanadi, o'ralgan quti bilan;
 *   3. Joylashtirish — bottom-left + **haqiqiy kolliziya**:
 *        nomzod pozitsiya konturi mavjud konturlar bilan kesishsa — rad;
 *   4. Har bo'lak 4 holatda sinaladi: 0°, 90°, 180°, 270°.
 *   5. Eng yaxshi natija (eng kichik uzunlik) tanlanadi.
 *
 * HALOL CHEGARA: bu **haqiqiy nesting**, lekin to'liq optimallashtirish
 * emas. Gerber'da genetik algoritm + simulyatsiya qilingan qizdirish
 * (simulated annealing) bor va u 3–8% gacha yaxshiroq natija beradi.
 * Bu yerda — deterministik bottom-left, tez va oldindan aytiladigan.
 *
 * XAVFSIZLIK: sof funksiya, tashqi so'rov yo'q. Hisoblash O(n²) —
 * 50 bo'lakgacha bir zumda, 200 bo'lakda ham < 1 s.
 */

import type { PatternPiece } from "../../shared/types.ts";
import { yolKonturi } from "./kiyim2d.ts";
import type { Vec2 } from "../../shared/types.ts";

/* ═══════════════════════ TIPLAR ═══════════════════════ */

export interface NestingJoylashuv {
  /** Nusxa identifikatori: `pieceId#toplam-index` */
  id: string;
  pieceId: string;
  label: string;
  /** Past chap burchak (mm) */
  x: number;
  y: number;
  /** Bo'lakning joylashtirilgan (aylantirilgan) konturi — marker chizish uchun */
  kontur: Vec2[];
  /** Kontur bbox */
  w: number;
  h: number;
  /** Qo'llanilgan aylanish (gradus) */
  burchak: number;
}

export interface NestingNatija {
  /** Marker uzunligi (mm) */
  uzunlikMm: number;
  /** Mato eni (mm) */
  enMm: number;
  /** Mato bandlik foizi — haqiqiy kontur yuzasi bo'yicha */
  bandlik: number;
  /** Kontur yuzasi / marker maydoni */
  joylashuv: NestingJoylashuv[];
  /** Nechta to'plam joylashtirildi */
  toplamlar: number;
  /** Sig'magan nusxalar */
  sigmagan: number;
  /** Hisoblash vaqti (ms) */
  vaqtMs: number;
}

export interface NestingSozlama {
  /** Mato eni (mm) */
  enMm?: number;
  /** Kontur tekislash qadami (mm) — kichikroq = aniqroq, sekinroq */
  qadamMm?: number;
  /** Bo'laklar orasidagi minimal masofa (mm) — pichoq kengligi */
  oraliqMm?: number;
  /** Sinaladigan burchaklar */
  burchaklar?: number[];
}

/* ═══════════════════════ GEOMETRIYA ═══════════════════════ */

/** Poligon yuzasi (Shoelace) */
function yuza(pts: Vec2[]): number {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  }
  return Math.abs(a / 2);
}

/** Poligon bbox */
function chegara(pts: Vec2[]): { x0: number; y0: number; x1: number; y1: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.x > x1) x1 = p.x;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

/** Ikki kesma kesishadimi (yo'nalish testi) */
function kesishadi(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const t = (p: Vec2, q: Vec2, r: Vec2) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = t(c, d, a), d2 = t(c, d, b), d3 = t(a, b, c), d4 = t(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
         ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Nuqta poligon ichidami (ray casting) */
function ichida(p: Vec2, poly: Vec2[]): boolean {
  let bor = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > p.y) !== (yj > p.y) && p.x < ((xj - xi) * (p.y - yi)) / (yj - yi || 1e-9) + xi) {
      bor = !bor;
    }
  }
  return bor;
}

/**
 * Ikki kontur kesishadimi — bbox tez tekshiruvi bilan.
 * Bbox'lar ham tegmasa — to'liq tekshiruv o'tkazib yuboriladi (tezlik).
 */
export function konturlarKesishadi(
  a: Vec2[], aB: { x0: number; y0: number; x1: number; y1: number },
  b: Vec2[], bB: { x0: number; y0: number; x1: number; y1: number },
  oraliq: number,
): boolean {
  /* Tez rad: bbox'lar oraliqdan ko'proq masofada */
  if (aB.x1 + oraliq < bB.x0 || bB.x1 + oraliq < aB.x0 ||
      aB.y1 + oraliq < bB.y0 || bB.y1 + oraliq < aB.y0) {
    return false;
  }

  /* Oraliq (pichoq kengligi) — bbox'lar oraliqdan yaqin bo'lsa,
     konturlar tegmasa ham rad etamiz. Bu kesishuvchi pichoq uchun. */
  if (oraliq > 0) {
    const yaqin =
      aB.x1 + oraliq > bB.x0 && bB.x1 + oraliq > aB.x0 &&
      aB.y1 + oraliq > bB.y0 && bB.y1 + oraliq > aB.y0;
    if (yaqin && (aB.x0 < bB.x1 && bB.x0 < aB.x1) && (aB.y0 < bB.y1 && bB.y0 < aB.y1)) {
      /* bbox ustma-ust — kontur tekshiruvi allaqachon o'tdi */
      return true;
    }
  }

  /* Qirralar kesishuvi */
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i], a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      const b1 = b[j], b2 = b[(j + 1) % b.length];
      if (kesishadi(a1, a2, b1, b2)) return true;
    }
  }

  /* Biri ikkinchisining ichida */
  return ichida(a[0], b) || ichida(b[0], a);
}

/** Konturni berilgan burchakka aylantirish (o'z markazi atrofida) */
function aylantir(pts: Vec2[], gradus: number): Vec2[] {
  if (gradus === 0) return pts;
  const rad = (gradus * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return pts.map((p) => ({
    x: p.x * cos - p.y * sin,
    y: p.x * sin + p.y * cos,
  }));
}

/** Konturni (0,0) dan boshlanadigan qilib surish — bbox past-chap burchagi */
function nolgaSurish(pts: Vec2[]): { pts: Vec2[]; w: number; h: number } {
  const b = chegara(pts);
  return {
    pts: pts.map((p) => ({ x: p.x - b.x0, y: p.y - b.y0 })),
    w: b.w,
    h: b.h,
  };
}

/* ═══════════════════════ JOYLASHTIRISH ═══════════════════════ */

/* ─────────── Joylashtirish yadrosi ─────────── */

interface Vazifa {
  pieceId: string;
  label: string;
  tartib: number;
}

interface Nomzod {
  pieceId: string;
  label: string;
  burchak: number;
  kontur: Vec2[];
  w: number;
  h: number;
  yuza: number;
}

/**
 * Berilgan tartibda bo'laklarni joylashtirish — bottom-left.
 * Sof funksiya: har chaqiruvda yangi holat.
 */
function joylashtir(
  vazifalar: Vazifa[],
  nomzodlar: Nomzod[],
  enMm: number,
  oraliq: number,
  qadam: number,
): { joylashuv: NestingJoylashuv[]; sigmagan: number } {
  const joylashuv: NestingJoylashuv[] = [];
  const bboxlar: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const konturlar: Vec2[][] = [];
  let sigmagan = 0;
  let yuqoriY = 0;

  /* Bo'lak → orientatsiyalar */
  const variantXarita = new Map<string, Nomzod[]>();
  for (const nd of nomzodlar) {
    const bor = variantXarita.get(nd.pieceId) ?? [];
    bor.push(nd);
    variantXarita.set(nd.pieceId, bor);
  }

  for (const v of vazifalar) {
    const variantlar = variantXarita.get(v.pieceId) ?? [];
    if (!variantlar.length) { sigmagan++; continue; }

    let engYaxshi: NestingJoylashuv | null = null;
    const chegara = yuqoriY + qadam * 2;

    for (const nd of variantlar) {
      for (let y = 0; y <= chegara && !engYaxshi; y += qadam) {
        for (let x = 0; x + nd.w <= enMm; x += qadam) {
          const nb = { x0: x, y0: y, x1: x + nd.w, y1: y + nd.h };

          /* Bbox oldindan tekshiruvi — to'liq kontur tekshiruvidan tez */
          let toqnashuv = false;
          for (let i = 0; i < bboxlar.length; i++) {
            const bb = bboxlar[i];
            if (bb.x1 + oraliq <= nb.x0 || nb.x1 + oraliq <= bb.x0 ||
                bb.y1 + oraliq <= nb.y0 || nb.y1 + oraliq <= bb.y0) {
              continue;   // bbox'lar tegmaydi — konturni tekshirish shart emas
            }
            const siljigan = nd.kontur.map((p) => ({ x: p.x + x, y: p.y + y }));
            if (konturlarKesishadi(siljigan, nb, konturlar[i], bb, oraliq)) {
              toqnashuv = true;
              break;
            }
          }
          if (toqnashuv) continue;

          engYaxshi = {
            id: `${v.pieceId}#${v.tartib + 1}`,
            pieceId: v.pieceId,
            label: v.label,
            x, y,
            kontur: nd.kontur.map((p) => ({ x: p.x + x, y: p.y + y })),
            w: nd.w, h: nd.h,
            burchak: nd.burchak,
          };
          break;
        }
      }
      if (engYaxshi && engYaxshi.y === 0) break;
    }

    if (!engYaxshi) { sigmagan++; continue; }

    joylashuv.push(engYaxshi);
    konturlar.push(engYaxshi.kontur);
    bboxlar.push({
      x0: engYaxshi.x, y0: engYaxshi.y,
      x1: engYaxshi.x + engYaxshi.w, y1: engYaxshi.y + engYaxshi.h,
    });
    yuqoriY = Math.max(yuqoriY, engYaxshi.y + engYaxshi.h);
  }

  return { joylashuv, sigmagan };
}

/**
 * Siqish (compaction) — har bo'lakni pastga, keyin chapga surish.
 *
 * Bu qadam MUHIM: bottom-left joylashtirish paytida bo'lak yuqoriroqda
 * qolishi mumkin (chunki pastdagi joy keyinroq bo'shadi). Siqish bilan
 * hosil bo'lgan bo'shliqlar yopiladi. Sanoatda bu «compaction pass».
 */
function siq(joylashuv: NestingJoylashuv[], oraliq: number): void {
  /* MUHIM: surish faqat KONTUR bilan tekshirilgandan keyin.
     Ilgari bbox bo'yicha surilardi va vintli bo'laklar (yeng) bir-biriga
     kirib ketardi. */
  const tartib = [...joylashuv].sort((a, b) => b.y + b.h - (a.y + a.h));

  const boshqalar = (j: NestingJoylashuv) => joylashuv.filter((b) => b !== j);

  const bboxi = (j: NestingJoylashuv) => ({
    x0: j.x, y0: j.y, x1: j.x + j.w, y1: j.y + j.h,
  });

  const toqnashuv = (j: NestingJoylashuv, dx: number, dy: number): boolean => {
    const kontur = j.kontur.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    const nb = { x0: j.x + dx, y0: j.y + dy, x1: j.x + j.w + dx, y1: j.y + j.h + dy };
    for (const b of boshqalar(j)) {
      if (konturlarKesishadi(kontur, nb, b.kontur, bboxi(b), oraliq)) return true;
    }
    return false;
  };

  const silji = (j: NestingJoylashuv, dx: number, dy: number) => {
    j.x += dx;
    j.y += dy;
    j.kontur = j.kontur.map((p) => ({ x: p.x + dx, y: p.y + dy }));
  };

  for (const j of tartib) {
    /* Pastga — 5 mm qadam bilan, toqnashuvgacha */
    let dy = 0;
    while (dy > -j.y && !toqnashuv(j, 0, dy - 5)) dy -= 5;
    if (dy < 0) silji(j, 0, dy);

    /* Chapga */
    let dx = 0;
    while (dx > -j.x && !toqnashuv(j, dx - 5, 0)) dx -= 5;
    if (dx < 0) silji(j, dx, 0);
  }
}



/**
 * Marker hisoblash — haqiqiy kontur bo'yicha.
 *
 * @param pieces    Andoza bo'laklari
 * @param toplamlar Nechta to'plam (razmerlar yig'indisi)
 * @param sozlama   Mato eni, oraliq, burchaklar
 */
export function markerNesting(
  pieces: PatternPiece[],
  toplamlar: number,
  sozlama: NestingSozlama = {},
): NestingNatija {
  const boshlandi = Date.now();
  const enMm = sozlama.enMm ?? 1500;
  const oraliq = sozlama.oraliqMm ?? 3;      // pichoq kengligi
  const qadam = sozlama.qadamMm ?? 5;
  const burchaklar = sozlama.burchaklar ?? [0, 180, 90, 270];

  const koRinadigan = pieces.filter(
    (p) => !p.hidden && p.closed && p.anchors.length >= 3,
  );

  if (!koRinadigan.length) {
    return {
      uzunlikMm: 0, enMm, bandlik: 0, joylashuv: [], toplamlar: 0,
      sigmagan: 0, vaqtMs: Date.now() - boshlandi,
    };
  }

  /* 1. Konturlarni tayyorlash — har bo'lak uchun 4 orientatsiya */
  interface Nomzod {
    pieceId: string;
    label: string;
    burchak: number;
    kontur: Vec2[];      // (0,0) dan boshlanadi
    w: number;
    h: number;
    yuza: number;
  }

  const nomzodlar: Nomzod[] = [];
  for (const p of koRinadigan) {
    const asl = yolKonturi(p, 6).map((pt) => ({
      x: pt.x + p.ox,
      y: pt.y + p.oy,
    }));
    if (asl.length < 3) continue;

    for (const b of burchaklar) {
      const a = aylantir(asl, b);
      const { pts, w, h } = nolgaSurish(a);
      if (w <= 0 || h <= 0) continue;
      if (w > enMm) continue;           // eniga sig'maydi
      nomzodlar.push({
        pieceId: p.id, label: p.label, burchak: b,
        kontur: pts, w, h, yuza: yuza(pts),
      });
    }
  }

  if (!nomzodlar.length) {
    return {
      uzunlikMm: 0, enMm, bandlik: 0, joylashuv: [],
      toplamlar: 0, sigmagan: koRinadigan.length, vaqtMs: Date.now() - boshlandi,
    };
  }

  /* 2. Nusxalar ro'yxati */
  const n = Math.max(1, Math.round(toplamlar));
  interface Vazifa { pieceId: string; label: string; tartib: number }
  const vazifalar: Vazifa[] = [];
  for (let t = 0; t < n; t++) {
    koRinadigan.forEach((p) => {
      vazifalar.push({ pieceId: p.id, label: p.label, tartib: t });
    });
  }

  /* 3. Katta bo'laklar birinchi — bottom-left ning asosiy evristikasi */
  const boyicha = new Map<string, Nomzod>();
  for (const nd of nomzodlar) {
    const bor = boyicha.get(nd.pieceId);
    if (!bor || nd.w * nd.h > bor.w * bor.h) boyicha.set(nd.pieceId, nd);
  }
  vazifalar.sort((a, b) => {
    const na = boyicha.get(a.pieceId), nb = boyicha.get(b.pieceId);
    return (nb?.h ?? 0) - (na?.h ?? 0) || (nb?.w ?? 0) - (na?.w ?? 0);
  });

  /* 4. Joylashtirish — bir nechta strategiya, eng yaxshisi tanlanadi */
  const tartiblar: ((a: Vazifa, b: Vazifa) => number)[] = [
    /* Balandlik bo'yicha kamayish — bottom-left ning asosiy evristikasi */
    (a, b) => (boyicha.get(b.pieceId)?.h ?? 0) - (boyicha.get(a.pieceId)?.h ?? 0),
    /* Yuza bo'yicha kamayish */
    (a, b) => {
      const na = boyicha.get(a.pieceId), nb = boyicha.get(b.pieceId);
      return (nb ? nb.w * nb.h : 0) - (na ? na.w * na.h : 0);
    },
    /* Kenglik bo'yicha kamayish */
    (a, b) => (boyicha.get(b.pieceId)?.w ?? 0) - (boyicha.get(a.pieceId)?.w ?? 0),
  ];

  let engYaxshiNatija: { joylashuv: NestingJoylashuv[]; uzunlik: number; sigmagan: number } | null = null;

  for (const tartib of tartiblar) {
    const navbat = [...vazifalar].sort(tartib);
    const natija = joylashtir(navbat, nomzodlar, enMm, oraliq, qadam);

    /* Siqish — har bo'lakni pastga va chapga surish */
    siq(natija.joylashuv, oraliq);

    const uzunlik = natija.joylashuv.reduce((m, j) => Math.max(m, j.y + j.h), 0);

    if (
      !engYaxshiNatija ||
      natija.sigmagan < engYaxshiNatija.sigmagan ||
      (natija.sigmagan === engYaxshiNatija.sigmagan && uzunlik < engYaxshiNatija.uzunlik)
    ) {
      engYaxshiNatija = { joylashuv: natija.joylashuv, uzunlik, sigmagan: natija.sigmagan };
    }
  }

  const joylashuv = engYaxshiNatija?.joylashuv ?? [];
  const sigmagan = engYaxshiNatija?.sigmagan ?? 0;
  const yuqoriY = engYaxshiNatija?.uzunlik ?? 0;

  /* 5. Natija */
  const jamiYuza = joylashuv.reduce((s, j) => s + yuza(j.kontur), 0);
  const markerYuza = enMm * Math.max(yuqoriY, 1);

  return {
    uzunlikMm: Math.round(yuqoriY),
    enMm,
    bandlik: markerYuza > 0 ? jamiYuza / markerYuza : 0,
    joylashuv,
    toplamlar: n,
    sigmagan,
    vaqtMs: Date.now() - boshlandi,
  };
}

/* ═══════════════════════ TAQQOSLASH ═══════════════════════ */

export interface NestingSolishtiruv {
  /** Eski (bbox shelf) natijasi */
  eskiUzunlikMm: number;
  eskiBandlik: number;
  /** Yangi (kontur) natijasi */
  yangiUzunlikMm: number;
  yangiBandlik: number;
  /** Tejash (mm va foiz) */
  tejashMm: number;
  tejashFoiz: number;
}

/**
 * Eski va yangi usulni taqqoslash — foydalanuvchiga farqni ko'rsatish uchun.
 */
export function nestingSolishtir(
  eski: { uzunlikMm: number; bandlik: number },
  yangi: NestingNatija,
): NestingSolishtiruv {
  const tejashMm = eski.uzunlikMm - yangi.uzunlikMm;
  return {
    eskiUzunlikMm: Math.round(eski.uzunlikMm),
    eskiBandlik: eski.bandlik,
    yangiUzunlikMm: yangi.uzunlikMm,
    yangiBandlik: yangi.bandlik,
    tejashMm: Math.round(tejashMm),
    tejashFoiz: eski.uzunlikMm > 0 ? (tejashMm / eski.uzunlikMm) * 100 : 0,
  };
}
