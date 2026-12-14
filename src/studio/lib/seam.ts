/**
 * ATELIER.OS Studio — Chok grafi (Seam Graph)
 * ============================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Ilgari andoza — shunchaki **shakllar to'plami** edi. Har bo'lak o'z
 * burchagida yotardi, orasida hech qanday aloqa yo'q edi. Natijada
 * «bu yeng qo'ltiq teshigiga to'g'ri keladimi?» degan savolga javob
 * berib bo'lmasdi — chunki tizim yengning qayeri qo'ltiqning qayeriga
 * tikilishini BILMASDI.
 *
 * Sanoatda andoza — bu **graf**: bo'laklar (vertex) + chok juftliklari
 * (edge). Har chok juftligi «A bo'lakning shu cheti B bo'lakning shu
 * chetiga tikiladi» deb aytadi. Shu tufayli:
 *
 *   1. Uzunliklarni solishtirish mumkin (walking the seams);
 *   2. Ease (atayin ortiqcha) ni e'lon qilish mumkin;
 *   3. Notch juftliklari mos kelishini tekshirish mumkin;
 *   4. DXF eksportda `sew` qatlamini to'g'ri yozish mumkin.
 *
 * BU FAYL NIMA QILADI
 * -------------------
 * - Chekka uzunligini Bezier bo'ylab aniq o'lchaydi (arc-length);
 * - Chok juftliklarini avtomatik taxmin qiladi (yaqin chekkalar);
 * - Chok juftliklari bo'yicha `walking` natijasini beradi;
 * - Notch juftlarini topadi.
 *
 * ⚠ Bu fayl hech qanday UI bilmaydi — sof geometriya + graf mantiqi.
 */

import type {
  PatternPiece,
  SeamEdge,
  SeamGraph,
  SeamPair,
  AnchorPoint,
  Vec2,
} from "../../shared/types.ts";

/* ═══════════════════════════ BEZIER ═══════════════════════════ */

/** Kubik Bezier nuqtasi */
function bezier(p0: Vec2, c1: Vec2, c2: Vec2, p1: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/**
 * Ikki anchor orasidagi segmentning tekislangan nuqtalari.
 *
 * `kiyim2d.ts` dagi `yolKonturi()` bilan bir xil mantiq, lekin bu yerda
 * **uzunlik uchun** zichroq namuna olinadi (32 qadam) — 1 mm aniqlik.
 */
export function segmentNuqtalari(
  a1: AnchorPoint,
  a2: AnchorPoint,
  qadamlar = 32,
): Vec2[] {
  const p0 = { x: a1.x, y: a1.y };
  const p1 = { x: a2.x, y: a2.y };
  const egri = a1.cpOut || a2.cpIn;
  const c1 = a1.cpOut ?? p0;
  const c2 = a2.cpIn ?? p1;

  if (!egri) return [p0, p1];

  const nuqtalar: Vec2[] = [];
  for (let k = 0; k <= qadamlar; k++) {
    nuqtalar.push(bezier(p0, c1, c2, p1, k / qadamlar));
  }
  return nuqtalar;
}

/** Nuqtalar zanjirining uzunligi (mm) */
export function zanjirUzunligi(nuqtalar: Vec2[]): number {
  let jami = 0;
  for (let i = 1; i < nuqtalar.length; i++) {
    jami += Math.hypot(nuqtalar[i].x - nuqtalar[i - 1].x, nuqtalar[i].y - nuqtalar[i - 1].y);
  }
  return jami;
}

/* ═══════════════════════════ CHEKKA ═══════════════════════════ */

/**
 * Chekka kontur bo'ylab nechta segmentni qamrab oladi.
 * Aylanma: a → a+1 → ... → b (b < a bo'lsa o'raladi).
 */
export function chekkaSegmentlari(
  piece: PatternPiece,
  edge: { a: number; b: number },
): [AnchorPoint, AnchorPoint][] {
  const n = piece.anchors.length;
  if (n < 2) return [];
  const { a, b } = edge;
  if (a < 0 || a >= n || b < 0 || b >= n || a === b) return [];

  const segmentlar: [AnchorPoint, AnchorPoint][] = [];
  let i = a;
  let himoya = 0;
  while (himoya++ < n * 2) {
    const j = (i + 1) % n;
    segmentlar.push([piece.anchors[i], piece.anchors[j]]);
    if (j === b) break;
    i = j;
  }
  return segmentlar;
}

/**
 * Chekka uzunligi — mm.
 *
 * Chok juftligini tekshirishda aynan shu qiymat solishtiriladi.
 * Egri chiziq bo'lsa Bezier bo'ylab aniq o'lchanadi.
 */
export function chekkaUzunligi(piece: PatternPiece, edge: { a: number; b: number }): number {
  const segs = chekkaSegmentlari(piece, edge);
  let jami = 0;
  for (const [p1, p2] of segs) {
    jami += zanjirUzunligi(segmentNuqtalari(p1, p2));
  }
  return jami;
}

/** Chekka tekislangan nuqtalari (walking uchun) */
export function chekkaNuqtalari(piece: PatternPiece, edge: { a: number; b: number }): Vec2[] {
  const segs = chekkaSegmentlari(piece, edge);
  const natija: Vec2[] = [];
  for (const [p1, p2] of segs) {
    const nuqtalar = segmentNuqtalari(p1, p2);
    /* Takroriy nuqtani olib tashlash (segment chegarasi) */
    natija.push(...(natija.length ? nuqtalar.slice(1) : nuqtalar));
  }
  return natija;
}

/* ═══════════════════════════ YO'NALISH ═══════════════════════════ */

/**
 * Chekka yo'nalishi — (b - a) qisqa yo'l bo'ylab.
 *
 * Sanoat qoidasi: juft choklar **qarama-qarshi** yo'nalishda bo'lishi
 * kerak. Ya'ni A chekkasi yuqoridan pastga, B chekkasi pastdan yuqoriga
 * tikiladi — aks holda chok "buriladi".
 *
 * Bu funksiya chekka markazidan chiqadigan vektorni qaytaradi.
 */
export function chekkaYonalishi(piece: PatternPiece, edge: { a: number; b: number }): Vec2 {
  const nuqtalar = chekkaNuqtalari(piece, edge);
  if (nuqtalar.length < 2) return { x: 0, y: 0 };
  const bosh = nuqtalar[0];
  const oxiri = nuqtalar[nuqtalar.length - 1];
  return { x: oxiri.x - bosh.x, y: oxiri.y - bosh.y };
}

/**
 * Ikki yo'nalish qarama-qushimi (cos < 0).
 * `true` — to'g'ri (juftlik bir-biriga qaragan).
 */
export function yonalishMos(a: Vec2, b: Vec2): boolean {
  const la = Math.hypot(a.x, a.y);
  const lb = Math.hypot(b.x, b.y);
  if (la < 1e-6 || lb < 1e-6) return true;
  const cos = (a.x * b.x + a.y * b.y) / (la * lb);
  return cos < 0;
}

/* ═══════════════════════════ NOTCH ═══════════════════════════ */

/** Chekkadagi notch indekslari (anchor indeksi) */
export function chekkaNotchlari(piece: PatternPiece, edge: { a: number; b: number }): number[] {
  const n = piece.anchors.length;
  const { a, b } = edge;
  if (a === b) return [];

  const natija: number[] = [];
  let i = a;
  let himoya = 0;
  while (himoya++ < n + 1) {
    /* Boshlanish nuqtasidagi notch ham hisobga olinadi */
    if (piece.anchors[i]?.notch) natija.push(i);
    if (i === b) break;
    i = (i + 1) % n;
  }
  return natija;
}

/**
 * Notch juftlarini topish.
 *
 * Ikki chekkada notch bo'lsa, ularning **nisbiy joylashuvi** (chekka
 * bo'ylab % da) solishtiriladi. Sanoatda notch'lar tikuvchiga
 * «qaysi yer qaysiga to'g'ri keladi» ni aytadi.
 *
 * Qaytaradi: juft joylashuvi va farq (%). 6% dan ko'p farq — shubhali.
 */
export function notchJoylashuvi(
  piece: PatternPiece,
  edge: { a: number; b: number },
  notchIdx: number,
): number {
  const nuqtalar = chekkaNuqtalari(piece, edge);
  const jami = zanjirUzunligi(nuqtalar);
  if (jami < 1e-6) return 0;

  const segs = chekkaSegmentlari(piece, edge);
  const n = piece.anchors.length;
  let yurilgan = 0;
  for (const [p1, p2] of segs) {
    if (p1.id === piece.anchors[notchIdx]?.id) break;
    yurilgan += zanjirUzunligi(segmentNuqtalari(p1, p2));
    /* `b` ga yetdik — to'xtaymiz */
    const idx = piece.anchors.findIndex((x) => x.id === p2.id);
    if (idx === edge.b || (n && idx === edge.b)) break;
  }
  return yurilgan / jami;
}

/* ═══════════════════════════ GRAF ═══════════════════════════ */

/**
 * Bo'lakdan avtomatik chekkalar yasash.
 *
 * Har juft qo'shni anchor — bitta chekka. Notch yoki uzun segmentlar
 * tabiiy bo'linish nuqtalari bo'ladi.
 */
export function bolakChekkalari(piece: PatternPiece): SeamEdge[] {
  const n = piece.anchors.length;
  if (n < 2) return [];
  const chekkalar: SeamEdge[] = [];
  const soni = piece.closed ? n : n - 1;
  for (let i = 0; i < soni; i++) {
    chekkalar.push({
      id: `${piece.id}:${i}`,
      pieceId: piece.id,
      a: i,
      b: (i + 1) % n,
    });
  }
  return chekkalar;
}

/**
 * Ikki nur (ray) orasidagi masofa — chekka markazlari orasidagi.
 * Ya'ni ikki chekka qanchalik yaqin joylashgan (bo'lak sahna'da).
 */
function chekkaMarkaziMasofasi(
  p1: PatternPiece,
  e1: { a: number; b: number },
  p2: PatternPiece,
  e2: { a: number; b: number },
): number {
  const n1 = chekkaNuqtalari(p1, e1);
  const n2 = chekkaNuqtalari(p2, e2);
  if (!n1.length || !n2.length) return Infinity;
  const m1 = n1[Math.floor(n1.length / 2)];
  const m2 = n2[Math.floor(n2.length / 2)];
  return Math.hypot(
    m1.x + p1.ox - (m2.x + p2.ox),
    m1.y + p1.oy - (m2.y + p2.oy),
  );
}

/**
 * Chok juftliklarini AVTOMATIK taxmin qilish.
 *
 * Bu «aqlli taxmin» — u faqat eng yaqin va uzunligi mos chekkalarni
 * juftlaydi. Foydalanuvchi keyin qo'lda tuzatishi mumkin.
 *
 * Qoidalar:
 *   1. Faqat turli bo'laklar;
 *   2. Uzunlik farqi ≤ 15% (ease bilan);
 *   3. Markazlar orasidagi masofa ≤ `radius` (mm);
 *   4. Bir chekka faqat bir marta juftlanadi.
 */
export function avtoChokJuftlari(
  pieces: PatternPiece[],
  radius = 400,
  minIshonch = 0.55,
): SeamPair[] {
  interface Nomzod {
    a: SeamEdge;
    b: SeamEdge;
    masofa: number;
    farq: number;
    ishonch: number;
  }

  const nomzodlar: Nomzod[] = [];

  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      const p1 = pieces[i];
      const p2 = pieces[j];
      if (p1.hidden || p2.hidden) continue;

      const e1 = bolakChekkalari(p1);
      const e2 = bolakChekkalari(p2);

      for (const a of e1) {
        const la = chekkaUzunligi(p1, a);
        if (la < 20) continue; // juda qisqa — ma'nosiz

        for (const b of e2) {
          const lb = chekkaUzunligi(p2, b);
          if (lb < 20) continue;

          const masofa = chekkaMarkaziMasofasi(p1, a, p2, b);
          if (masofa > radius) continue;

          const farq = Math.abs(la - lb) / Math.max(la, lb);
          if (farq > 0.10) continue;

          /* Ishonch: uzunlik mosligi (asosiy) + yaqinlik.
             Ikkalasi ham yaxshi bo'lsa — 1.0 ga yaqin. */
          const uzunlikIshonch = Math.max(0, 1 - farq / 0.08);   // 8% da 0
          const masofaIshonch = Math.max(0, 1 - masofa / radius);
          const ishonch = uzunlikIshonch * 0.65 + masofaIshonch * 0.35;

          nomzodlar.push({ a, b, masofa, farq, ishonch });
        }
      }
    }
  }

  /* Eng yaxshi nomzodlarni tanlash — masofa + uzunlik farqi bo'yicha */
  nomzodlar.sort((x, y) => (x.masofa + x.farq * 2000) - (y.masofa + y.farq * 2000));

  const ishlatilgan = new Set<string>();
  const juftlar: SeamPair[] = [];

  for (const n of nomzodlar) {
    const ka = `${n.a.pieceId}:${n.a.a}-${n.a.b}`;
    const kb = `${n.b.pieceId}:${n.b.a}-${n.b.b}`;
    if (ishlatilgan.has(ka) || ishlatilgan.has(kb)) continue;

    /* Zaif taxminlarni umuman qo'shmaymiz — ular faqat shovqin.
       Foydalanuvchi kerak bo'lsa qo'lda juftlaydi. */
    if (n.ishonch < minIshonch) continue;

    ishlatilgan.add(ka);
    ishlatilgan.add(kb);
    juftlar.push({
      id: `seam_${juftlar.length + 1}`,
      a: n.a,
      b: n.b,
      ease: 0,
      tolerance: Math.max(3, Math.round(n.farq * 100)),
      confidence: Math.round(n.ishonch * 100) / 100,
    });
  }

  return juftlar;
}

/* ═══════════════════════════ WALKING ═══════════════════════════ */

export interface WalkNatija {
  /** Chok juftligi ID */
  pairId: string;
  /** A chekka uzunligi (mm) */
  uzunlikA: number;
  /** B chekka uzunligi (mm) */
  uzunlikB: number;
  /** Farq (mm) — b - a */
  farq: number;
  /** Ease hisobga olingan holda ruxsat ichidami */
  mos: boolean;
  /** Notch juftliklari (a%, b%) */
  notclar: { aIdx: number; bIdx: number; aPct: number; bPct: number; farq: number }[];
  /** Yo'nalish mosmi */
  yonalishOk: boolean;
  /** Umumiy ogohlantirish matni */
  xabar?: string;
}

/**
 * Chok juftliklarini «yurib» tekshirish — sanoatning asosiy usuli.
 *
 * Natija har juftlik uchun:
 *   - uzunliklar va farq;
 *   - ease hisobga olingan holda norma ichidami;
 *   - notch mosligi;
 *   - yo'nalish mosligi.
 */
export function choklarniYurish(
  pieces: PatternPiece[],
  graph: SeamGraph,
): WalkNatija[] {
  const xarita = new Map(pieces.map((p) => [p.id, p]));
  const natijalar: WalkNatija[] = [];

  for (const pair of graph.pairs) {
    const pa = xarita.get(pair.a.pieceId);
    const pb = xarita.get(pair.b.pieceId);
    if (!pa || !pb) continue;

    const uzunlikA = chekkaUzunligi(pa, pair.a);
    const uzunlikB = chekkaUzunligi(pb, pair.b);
    const farq = uzunlikB - uzunlikA;

    /* Ease: b chekkasi a dan `ease` mm ortiq bo'lishi mumkin (normal).
       Farq ease ± tolerance ichida bo'lishi kerak. */
    const mos = Math.abs(farq - pair.ease) <= pair.tolerance;

    /* Notch juftligi */
    const nA = chekkaNotchlari(pa, pair.a);
    const nB = chekkaNotchlari(pb, pair.b);
    const notclar: WalkNatija["notclar"] = [];

    const soni = Math.min(nA.length, nB.length);
    for (let i = 0; i < soni; i++) {
      const aPct = notchJoylashuvi(pa, pair.a, nA[i]);
      const bPct = notchJoylashuvi(pb, pair.b, nB[i]);
      notclar.push({
        aIdx: nA[i],
        bIdx: nB[i],
        aPct,
        bPct,
        farq: Math.abs(aPct - bPct),
      });
    }

    const yonalishOk = yonalishMos(
      chekkaYonalishi(pa, pair.a),
      chekkaYonalishi(pb, pair.b),
    );

    let xabar: string | undefined;
    if (nA.length !== nB.length) {
      xabar = `Notch soni har xil: ${nA.length} ≠ ${nB.length}`;
    } else if (notclar.some((n) => n.farq > 0.06)) {
      xabar = "Notch joylashuvi mos emas (>6%)";
    } else if (!mos) {
      xabar = `Uzunlik farqi ${Math.round(farq)} mm — ease ${pair.ease}±${pair.tolerance} dan tashqarida`;
    }

    natijalar.push({
      pairId: pair.id,
      uzunlikA,
      uzunlikB,
      farq,
      mos,
      notclar,
      yonalishOk,
      xabar,
    });
  }

  return natijalar;
}

/**
 * Bo'lakning umumiy chok cheti uzunligi — ishlab chiqarish uchun.
 * (Tikuvchi necha metr chok tikishini biladi.)
 */
export function bolakChokUzunligi(piece: PatternPiece): number {
  const chekkalar = bolakChekkalari(piece);
  return chekkalar.reduce((s, e) => s + chekkaUzunligi(piece, e), 0);
}

/** Butun andozaning chok uzunligi (mm) */
export function andozaChokUzunligi(pieces: PatternPiece[]): number {
  return pieces.reduce((s, p) => s + bolakChokUzunligi(p), 0);
}
