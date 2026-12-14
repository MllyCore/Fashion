/**
 * ATELIER.OS — Standart Lekalo Bloklari (parametric block library)
 * ================================================================
 * Nega qayta yozildi
 * ------------------
 * Ilgari bu faylda faqat **ikkita** haqiqiy andixa bor edi: futbolka
 * old/orqa paneli va jaket old/orqa paneli. Qolgan kiyimlar ularni
 * qayta ishlatardi:
 *
 *     puffer_jacket  -> futbolkaOld(), futbolkaOrqa()
 *     shorts_chain   -> futbolkaOld(), futbolkaOrqa(), YOQA (?)
 *     v_neck_sweater -> futbolkaOld(), futbolkaOrqa()
 *
 * Ya'ni shortga yoqa qo'yilgan, puffer esa futbolka andixasida
 * kesilgan. Shu sabab "hamma loyihada bitta andixa" ko'rinardi.
 *
 * Endi har bir kiyim o'z **konstruktiv bloklari** bilan quriladi:
 * o'lchamlar — parametr, shakl — kiyim turiga xos (puffer keng va
 * qisqa, sviter toraygan va uzun, short krotka egri chizig'i bilan,
 * ko'ylak koketka/plashka/manjet bilan).
 *
 * ══════════════ Nega har bir egri juftlik bilan beriladi ══════════════
 * `draw.ts` dagi `tracePath` Bezier'ni faqat **oldingi** nuqtada
 * `cpOut` va **keyingi** nuqtada `cpIn` bo'lganda chizadi, aks holda
 * to'g'ri chiziq tashlaydi. Qo'lda yozilganda bittasi unutilishi
 * oson — natijada bo'yinning bir yarmi egri, bir yarmi to'g'ri
 * chiqadi (buni oldingi versiyada ko'rdik).
 *
 * Shuning uchun bu yerda egri chiziq **segment darajasida** beriladi:
 *
 *     egri: { 3: [chiqishNuqtasi, kirishNuqtasi] }
 *
 * `yasa()` esa `cpOut` va `cpIn` ni o'zi juftlab qo'yadi. Yarim
 * egri chiziq (buzilgan Bezier) endi **strukturaviy jihatdan
 * imkonsiz**.
 *
 * Koordinatalar: millimetr, sahna 1800 × 1100 (`config.ts` CW/CH).
 * Panelning lokal markazi `LCX` da — bbox hisoblari musbat chiqadi.
 */

import type { AnchorPoint, PatternPiece, GarmentType, Vec2 } from "../../shared/types.ts";

let _uid = 1;
const uid = () => `a_${_uid++}`;

/** Panelning lokal markazi (barcha andixalar musbat koordinatada) */
const LCX = 200;

const FILL = {
  old: "rgba(15,76,92,0.08)",
  orqa: "rgba(22,105,122,0.08)",
  yeng: "rgba(217,119,6,0.08)",
  yoqa: "rgba(100,116,139,0.09)",
  astar: "rgba(148,163,184,0.06)",
  tasma: "rgba(180,83,9,0.07)",
  cho: "rgba(126,34,206,0.06)",
  detal: "rgba(5,150,105,0.07)",
} as const;

/* ─────────────────── Konstruktor yadrosi ─────────────────── */

interface Tugun {
  x: number;
  y: number;
  notch?: boolean;
}

/** segment indeksi → [chiquvchi nazorat, kiruvchi nazorat] */
type Egrilar = Record<number, [Vec2, Vec2]>;

/**
 * Tugunlar + segment egrilari → anchor ro'yxati.
 *
 * `egri[i]` — `i` dan `i+1` gacha bo'lgan segment. `i` oxirgi tugun
 * bo'lsa, segment `0` tugunga yopiladi (kontur yopiq bo'lgani uchun).
 * Ikkala nazorat nuqtasi ham shu yerda beriladi — juftlik doim to'g'ri.
 */
function yasa(tugunlar: Tugun[], egri: Egrilar = {}): AnchorPoint[] {
  const n = tugunlar.length;
  const natija = tugunlar.map((t, i) => {
    const a: AnchorPoint = { id: uid(), x: t.x, y: t.y };
    if (t.notch) a.notch = true;

    /* Kiruvchi: oldingi segmentning ikkinchi nazorati */
    const kir = egri[(i - 1 + n) % n];
    if (kir) a.cpIn = { x: kir[1].x, y: kir[1].y };

    /* Chiquvchi: shu segmentning birinchi nazorati */
    const chiq = egri[i];
    if (chiq) a.cpOut = { x: chiq[0].x, y: chiq[0].y };

    return a;
  });

  return togriYo(natija);
}

/**
 * Konturni soat miliga teskari (musbat yuza) holatga keltiradi.
 * Oynalash yo'nalishni teskari qiladi — shuning uchun oynadan keyin
 * qayta chaqiriladi.
 */
function togriYo(anchors: AnchorPoint[]): AnchorPoint[] {
  const n = anchors.length;
  let yuza = 0;
  for (let i = 0; i < n; i++) {
    const a = anchors[i], b = anchors[(i + 1) % n];
    yuza += a.x * b.y - b.x * a.y;
  }
  if (yuza >= 0) return anchors;

  /* Teskari: tartibni almashtiramiz, cpIn ↔ cpOut juftligini ham */
  return anchors
    .slice()
    .reverse()
    .map((a) => ({
      ...a,
      cpIn: a.cpOut ? { ...a.cpOut } : undefined,
      cpOut: a.cpIn ? { ...a.cpIn } : undefined,
    }));
}

/* ─────────────────── 1. Tana paneli ───────────────────
   Yelka → qo'ltiq teshigi → bel → etak. Bo'yin kesimi turi bilan
   ("yumaloq" yoki "v") — shuning uchun bitta generatordan futbolka,
   sviter, puffer va ko'ylak oldi chiqadi. */

interface TanaOpts {
  id: string;
  label: string;
  fill?: string;
  ox: number;
  oy: number;
  yelka: number;   // yelka yarmi kengligi
  kokrak: number;  // ko'krak yarmi kengligi
  bel: number;     // bel yarmi kengligi
  etak: number;    // etak yarmi kengligi
  uzunlik: number; // old/yon uzunligi
  boyinKeng: number;
  boyinChuqur: number;
  boyinTuri?: "yumaloq" | "v";
  qoK?: number;    // qo'ltiq teshigi chuqurligi
  seamAllowance?: number;
  grainAngle?: number;
}

function tana(o: TanaOpts): PatternPiece {
  const cx = LCX;
  const qoK = o.qoK ?? Math.round(o.uzunlik * 0.27);
  const belY = Math.round(o.uzunlik * 0.6);
  const v = o.boyinTuri === "v";
  const bw = o.boyinKeng;
  const bd = o.boyinChuqur;

  /* Kontur tartibi (soat mili bo'yicha, yuqori chapdan):
     0 bo'yin chap → 1 bo'yin markazi → 2 bo'yin o'ng → 3 o'ng yelka →
     4 o'ng qo'ltiq → 5 o'ng bel → 6 o'ng etak → 7 chap etak →
     8 chap bel → 9 chap qo'ltiq → 10 chap yelka → (yopiladi) */
  const tugunlar: Tugun[] = [
    { x: cx - bw, y: 0 },
    ...(bd > 2 ? [{ x: cx, y: bd }] : []),
    { x: cx + bw, y: 0 },
    { x: cx + o.yelka, y: 26 },
    { x: cx + o.kokrak, y: qoK },
    { x: cx + o.bel, y: belY },
    { x: cx + o.etak, y: o.uzunlik },
    { x: cx - o.etak, y: o.uzunlik },
    { x: cx - o.bel, y: belY },
    { x: cx - o.kokrak, y: qoK },
    { x: cx - o.yelka, y: 26 },
  ];

  /* Mantiqiy indeks massiv indeksiga TENG: bo'yin markazi qo'shilganda
     ham tartib saqlanadi (0 chap, 1 markaz, 2 o'ng, 3 yelka ...).
     Ilgari bu yerda +1 siljish bor edi — natijada egri chiziqlar
     qo'shni tugunlarga bog'lanib, kontur o'zini kesib o'tardi. */
  const j = (i: number) => i;

  const egri: Egrilar = {};

  /* Bo'yin: chorak ellips juftligi (yumaloq) yoki to'g'ri chiziq (V) */
  if (bd > 2 && !v) {
    egri[j(0)] = [
      { x: cx - bw, y: bd * 0.55 },
      { x: cx - bw * 0.45, y: bd },
    ];
    egri[j(1)] = [
      { x: cx + bw * 0.45, y: bd },
      { x: cx + bw, y: bd * 0.55 },
    ];
  }

  /* O'ng qo'ltiq: yelka → qo'ltiq nuqtasi (ichkariga botiq) */
  egri[j(3)] = [
    { x: cx + o.yelka - 4, y: 26 + (qoK - 26) * 0.52 },
    { x: cx + o.kokrak - 12, y: qoK - (qoK - 26) * 0.14 },
  ];

  /* O'ng yon: qo'ltiq → bel (yumshoq) */
  egri[j(4)] = [
    { x: cx + o.kokrak, y: qoK + 34 },
    { x: cx + o.bel, y: belY - 46 },
  ];

  /* O'ng bel → etak (yumshoq) */
  egri[j(5)] = [
    { x: cx + o.bel, y: belY + 70 },
    { x: cx + o.etak, y: o.uzunlik - 70 },
  ];

  /* Chap etak → chap bel */
  egri[j(7)] = [
    { x: cx - o.etak, y: o.uzunlik - 70 },
    { x: cx - o.bel, y: belY + 70 },
  ];

  /* Chap bel → chap qo'ltiq */
  egri[j(8)] = [
    { x: cx - o.bel, y: belY - 46 },
    { x: cx - o.kokrak, y: qoK + 34 },
  ];

  /* Chap qo'ltiq → chap yelka */
  egri[j(9)] = [
    { x: cx - o.kokrak + 12, y: qoK - (qoK - 26) * 0.14 },
    { x: cx - o.yelka + 4, y: 26 + (qoK - 26) * 0.52 },
  ];

  return {
    id: o.id,
    label: o.label,
    closed: true,
    fill: o.fill ?? FILL.old,
    ox: o.ox,
    oy: o.oy,
    rotation: 0,
    seamAllowance: o.seamAllowance ?? 10,
    grainAngle: o.grainAngle ?? 0,
    anchors: yasa(tugunlar, egri),
  };
}

/* ─────────────────── 1b. Yarim tana paneli ───────────────────
   Jaket kabi markaziy chok bilan ochiladigan kiyimlar uchun.
   Panel — markaziy chok chizig'idan yon chokgacha. O'ng va chap
   bo'laklar bir-birining oynasi (`taraf`), shu sabab ular ustma-ust
   tushmaydi va jaket ikki bo'lakdan qurilgani ko'rinadi. */

interface YarimOpts {
  id: string;
  label: string;
  fill?: string;
  ox: number;
  oy: number;
  taraf: "L" | "R";
  yelka: number;
  kokrak: number;
  bel: number;
  etak: number;
  uzunlik: number;
  boyinKeng: number;
  boyinChuqur: number;
  qoK?: number;
  seamAllowance?: number;
}

function tanaYarim(o: YarimOpts): PatternPiece {
  const cx = LCX;
  const qoK = o.qoK ?? Math.round(o.uzunlik * 0.25);
  const belY = Math.round(o.uzunlik * 0.6);
  const U = o.uzunlik;

  /* Panel HAR DOIM "L" yo'nalishida quriladi (markaziy chok chapda),
     so'ng "R" uchun oynalanadi. Ilgari shoxlar `t` bilan ichkariga
     yasalardi — natijada oxirgi tugundan birinchisiga o'tishda kontur
     sakrab, yuza manfiy chiqardi. */
  const tugunlar: Tugun[] = [
    { x: cx, y: o.boyinChuqur },
    { x: cx + o.boyinKeng, y: 0 },
    { x: cx + o.yelka, y: 26 },
    { x: cx + o.kokrak, y: qoK },
    { x: cx + o.bel, y: belY },
    { x: cx + o.etak, y: U },
    { x: cx, y: U },
  ];

  const egri: Egrilar = {
    /* Bo'yin yoyi: markaziy chokdan yelkaga */
    0: [
      { x: cx + o.boyinKeng * 0.5, y: o.boyinChuqur },
      { x: cx + o.boyinKeng, y: o.boyinChuqur * 0.46 },
    ],
    /* Yelka → qo'ltiq (ichkariga botiq) */
    2: [
      { x: cx + o.yelka - 4, y: 26 + (qoK - 26) * 0.52 },
      { x: cx + o.kokrak - 12, y: qoK - (qoK - 26) * 0.14 },
    ],
    /* Qo'ltiq → bel */
    3: [
      { x: cx + o.kokrak, y: qoK + 34 },
      { x: cx + o.bel, y: belY - 46 },
    ],
    /* Bel → etak */
    4: [
      { x: cx + o.bel, y: belY + 70 },
      { x: cx + o.etak, y: U - 70 },
    ],
  };

  let anchors = yasa(tugunlar, egri);

  if (o.taraf === "R") {
    /* Markaziy chok chizig'i (x = cx) atrofida oynalash.
       Oynalash o'ralish yo'nalishini teskari qiladi — `togriYo`
       bilan qayta normallashtiramiz, aks holda yuza manfiy bo'ladi. */
    anchors = togriYo(
      anchors.map((a) => ({
        ...a,
        x: 2 * cx - a.x,
        cpIn: a.cpIn ? { x: 2 * cx - a.cpIn.x, y: a.cpIn.y } : undefined,
        cpOut: a.cpOut ? { x: 2 * cx - a.cpOut.x, y: a.cpOut.y } : undefined,
      }))
    );
  }

  return {
    id: o.id,
    label: o.label,
    closed: true,
    fill: o.fill ?? FILL.old,
    ox: o.ox,
    oy: o.oy,
    rotation: 0,
    seamAllowance: o.seamAllowance ?? 12,
    grainAngle: 0,
    anchors,
  };
}

/* ─────────────────── 2. Yeng ───────────────────
   Yeng boshi (cap) + konus. `pastKeng` kichik bo'lsa yeng pastga
   torayadi (sviter), katta bo'lsa kengayadi (puffer). */

interface YengOpts {
  id: string;
  label: string;
  ox: number;
  oy: number;
  yuqoriKeng: number;
  pastKeng: number;
  uzunlik: number;
  boshBalandlik?: number;
  seamAllowance?: number;
}

function yeng(o: YengOpts): PatternPiece {
  const cx = 110;
  const bb = o.boshBalandlik ?? Math.round(o.yuqoriKeng * 0.58);
  const yu = o.yuqoriKeng / 2;
  const pa = o.pastKeng / 2;

  /* 0 bosh tepa → 1 o'ng qo'ltiq → 2 o'ng etak → 3 chap etak → 4 chap qo'ltiq */
  const tugunlar: Tugun[] = [
    { x: cx, y: 0 },
    { x: cx + yu, y: bb },
    { x: cx + pa, y: o.uzunlik },
    { x: cx - pa, y: o.uzunlik },
    { x: cx - yu, y: bb },
  ];

  const egri: Egrilar = {
    /* Bosh o'ng yarmi */
    0: [
      { x: cx + yu * 0.58, y: 0 },
      { x: cx + yu - 3, y: bb * 0.56 },
    ],
    /* O'ng yon chok */
    1: [
      { x: cx + yu, y: bb + 34 },
      { x: cx + pa, y: o.uzunlik - 48 },
    ],
    /* Chap yon chok (3 → 4 yo'nalishida teskari yoziladi) */
    3: [
      { x: cx - pa, y: o.uzunlik - 48 },
      { x: cx - yu, y: bb + 34 },
    ],
    /* Bosh chap yarmi */
    4: [
      { x: cx - yu + 3, y: bb * 0.56 },
      { x: cx - yu * 0.58, y: 0 },
    ],
  };

  return {
    id: o.id,
    label: o.label,
    closed: true,
    fill: FILL.yeng,
    ox: o.ox,
    oy: o.oy,
    rotation: 0,
    seamAllowance: o.seamAllowance ?? 8,
    grainAngle: 0,
    anchors: yasa(tugunlar, egri),
  };
}

/* ─────────────────── 3. Tasma ───────────────────
   Yoqa, manjet, belbog', etak bog'ichi, plashka, zamok — hammasi
   shu generator bilan. `vShakl` — V-bo'yin rezinkasi. */

interface TasmaOpts {
  id: string;
  label: string;
  fill?: string;
  ox: number;
  oy: number;
  kenglik: number;
  balandlik: number;
  seamAllowance?: number;
  grainAngle?: number;
  vShakl?: boolean;
  yumaloq?: boolean;
}

function tasma(o: TasmaOpts): PatternPiece {
  const { kenglik: w, balandlik: h } = o;
  let tugunlar: Tugun[];
  let egri: Egrilar = {};

  if (o.vShakl) {
    /* Chevron: ikki oyoq V ga uchraydi */
    const t = Math.max(20, Math.round(w * 0.2));
    tugunlar = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: w / 2 + t, y: h * 1.9 },
      { x: w / 2, y: h * 2.4 },
      { x: w / 2 - t, y: h * 1.9 },
      { x: 0, y: h },
    ];
    egri = {
      /* Ichki V uchi — yumshoq */
      2: [
        { x: w, y: h + 14 },
        { x: w / 2 + t + 4, y: h * 1.9 - 10 },
      ],
      3: [
        { x: w / 2 + t - 6, y: h * 2.16 },
        { x: w / 2 + 4, y: h * 2.4 },
      ],
      4: [
        { x: w / 2 - 4, y: h * 2.4 },
        { x: w / 2 - t + 6, y: h * 2.16 },
      ],
      5: [
        { x: w / 2 - t - 4, y: h * 1.9 - 10 },
        { x: 0, y: h + 14 },
      ],
    };
  } else if (o.yumaloq) {
    /* Uch yumaloq — yarim ellips (k = 0.5523 — kubik Bezier'ning
       aylana uchun standart yaqinlashuvi). Ilgari nazorat nuqtalari
       qo'lda "ko'z bilan" qo'yilgan edi va uchi ichkariga botib,
       tishli ko'rinardi. */
    const k = 0.5523;
    const rx = Math.min(h / 2, w * 0.3);
    const ry = h / 2;
    const xc = w - rx;   // yarim ellips markazi (markaz chizig'i)

    tugunlar = [
      { x: 0, y: 0 },
      { x: xc, y: 0 },
      { x: w, y: h / 2 },
      { x: xc, y: h },
      { x: 0, y: h },
    ];
    egri = {
      /* yuqori o'ng chorak: (xc,0) → (w, h/2) */
      1: [
        { x: xc + k * rx, y: 0 },
        { x: w, y: h / 2 - k * ry },
      ],
      /* pastki o'ng chorak: (w, h/2) → (xc, h) */
      2: [
        { x: w, y: h / 2 + k * ry },
        { x: xc + k * rx, y: h },
      ],
    };
  } else {
    tugunlar = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  }

  return {
    id: o.id,
    label: o.label,
    closed: true,
    fill: o.fill ?? FILL.yoqa,
    ox: o.ox,
    oy: o.oy,
    rotation: 0,
    seamAllowance: o.seamAllowance ?? 6,
    grainAngle: o.grainAngle ?? 90,
    anchors: yasa(tugunlar, egri),
  };
}

/* ─────────────────── 4. Short paneli ───────────────────
   Krotka (crotch) egri chizig'i va ichki chok bilan — futbolka
   panelidan butunlay boshqa konstruksiya. */

interface ShimOpts {
  id: string;
  label: string;
  fill?: string;
  ox: number;
  oy: number;
  belKeng: number;
  sonKeng: number;
  etakKeng: number;
  uzunlik: number;
  krotka?: number;
  ichkiKeng: number;
  seamAllowance?: number;
}

function shim(o: ShimOpts): PatternPiece {
  const L = o.uzunlik;
  const kro = o.krotka ?? Math.round(L * 0.55);
  const yonY = Math.round(L * 0.56);

  /* 0 old markaz bel → 1 yon bel → 2 son → 3 etak yon →
     4 etak ichki → 5 krotka uchi → 6 old markaz krotka */
  const tugunlar: Tugun[] = [
    { x: 0, y: 0 },
    { x: o.belKeng, y: 0 },
    { x: o.sonKeng, y: yonY },
    { x: o.etakKeng, y: L },
    { x: o.ichkiKeng, y: L },
    { x: o.ichkiKeng + 26, y: kro },
    { x: 0, y: kro - 56 },
  ];

  const egri: Egrilar = {
    /* Bel — oldga qarab bir oz ko'tariladi */
    0: [
      { x: o.belKeng * 0.42, y: -6 },
      { x: o.belKeng * 0.86, y: -5 },
    ],
    /* Son → etak: yon chok */
    2: [
      { x: o.sonKeng + 2, y: yonY + 46 },
      { x: o.etakKeng, y: L - 54 },
    ],
    /* Ichki chok: etakdan krotkaga */
    4: [
      { x: o.ichkiKeng, y: L - 40 },
      { x: o.ichkiKeng + 18, y: kro + 34 },
    ],
    /* Krotka: uchidan old markazga */
    5: [
      { x: o.ichkiKeng - 2, y: kro + 16 },
      { x: o.belKeng * 0.3, y: kro - 26 },
    ],
  };

  return {
    id: o.id,
    label: o.label,
    closed: true,
    fill: o.fill ?? FILL.old,
    ox: o.ox,
    oy: o.oy,
    rotation: 0,
    seamAllowance: o.seamAllowance ?? 10,
    grainAngle: 0,
    anchors: yasa(tugunlar, egri),
  };
}

/* ═══════════════════ Kiyim to'plamlari ═══════════════════
   Har bir to'plam — mustaqil konstruksiya. Birorta kiyim boshqa
   kiyimning andixasini qayta ishlatmaydi. */

/** Futbolka — qisqa yeng, rezinka yoqa, tekis etak */
function futbolka(): PatternPiece[] {
  return [
    tana({
      id: "front", label: "OLD PANEL", ox: 60, oy: 60,
      yelka: 150, kokrak: 172, bel: 166, etak: 174, uzunlik: 640,
      boyinKeng: 86, boyinChuqur: 78, qoK: 176,
    }),
    tana({
      id: "back", label: "ORQA PANEL", fill: FILL.orqa, ox: 500, oy: 60,
      yelka: 150, kokrak: 172, bel: 166, etak: 174, uzunlik: 655,
      boyinKeng: 88, boyinChuqur: 26, qoK: 180,
    }),
    yeng({ id: "sleeve_l", label: "CHAP YENG", ox: 960, oy: 60, yuqoriKeng: 190, pastKeng: 168, uzunlik: 232 }),
    yeng({ id: "sleeve_r", label: "O'NG YENG", ox: 1180, oy: 60, yuqoriKeng: 190, pastKeng: 168, uzunlik: 232 }),
    tasma({ id: "collar", label: "YOQA REZINKA", ox: 1400, oy: 60, kenglik: 360, balandlik: 70, yumaloq: true }),
  ];
}

/** Ko'ylak — koketka, stoyka+qaytarma yoqa, plashka, manjet, uzun yeng */
function koylak(): PatternPiece[] {
  return [
    tana({
      id: "front", label: "OLD PANEL · PLASHKA", ox: 40, oy: 60,
      yelka: 152, kokrak: 178, bel: 170, etak: 184, uzunlik: 780,
      boyinKeng: 78, boyinChuqur: 58, qoK: 196, seamAllowance: 12,
    }),
    tana({
      id: "back", label: "ORQA PANEL", fill: FILL.orqa, ox: 480, oy: 60,
      yelka: 152, kokrak: 178, bel: 170, etak: 184, uzunlik: 795,
      boyinKeng: 80, boyinChuqur: 24, qoK: 200, seamAllowance: 12,
    }),
    tasma({ id: "yoke", label: "KOKETKA", ox: 920, oy: 60, kenglik: 400, balandlik: 110, seamAllowance: 8 }),
    yeng({ id: "sleeve_l", label: "CHAP YENG", ox: 920, oy: 220, yuqoriKeng: 186, pastKeng: 132, uzunlik: 690, boshBalandlik: 132 }),
    yeng({ id: "sleeve_r", label: "O'NG YENG", ox: 1140, oy: 220, yuqoriKeng: 186, pastKeng: 132, uzunlik: 690, boshBalandlik: 132 }),
    tasma({ id: "collar", label: "YOQA · STOYKA", ox: 1380, oy: 60, kenglik: 400, balandlik: 62, seamAllowance: 6 }),
    tasma({ id: "collar_fall", label: "YOQA QAYTARMASI", ox: 1380, oy: 170, kenglik: 400, balandlik: 92, yumaloq: true }),
    tasma({ id: "placket", label: "PLASHKA", ox: 1380, oy: 300, kenglik: 62, balandlik: 620, seamAllowance: 4 }),
    tasma({ id: "cuff_l", label: "CHAP MANJET", ox: 1480, oy: 300, kenglik: 140, balandlik: 58, seamAllowance: 4 }),
    tasma({ id: "cuff_r", label: "O'NG MANJET", ox: 1480, oy: 380, kenglik: 140, balandlik: 58, seamAllowance: 4 }),
  ];
}

/** Jaket — ikki yarim old (oyna), orqa, astar, yeng, yoqa */
function jaket(): PatternPiece[] {
  const J = {
    yelka: 126, kokrak: 190, bel: 186, etak: 196,
    uzunlik: 780, boyinKeng: 88, boyinChuqur: 96, qoK: 196,
  };
  return [
    tanaYarim({ id: "front_l", label: "CHAP OLD", ox: 40, oy: 60, taraf: "L", ...J }),
    tanaYarim({ id: "front_r", label: "O'NG OLD", ox: 450, oy: 60, taraf: "R", ...J }),
    tana({
      id: "back", label: "ORQA", fill: FILL.orqa, ox: 680, oy: 60,
      yelka: 192, kokrak: 196, bel: 192, etak: 200, uzunlik: 795,
      boyinKeng: 84, boyinChuqur: 24, qoK: 200, seamAllowance: 12,
    }),
    yeng({ id: "sleeve_l", label: "CHAP YENG", ox: 1110, oy: 60, yuqoriKeng: 200, pastKeng: 142, uzunlik: 700, boshBalandlik: 150 }),
    yeng({ id: "sleeve_r", label: "O'NG YENG", ox: 1330, oy: 60, yuqoriKeng: 200, pastKeng: 142, uzunlik: 700, boshBalandlik: 150 }),
    tanaYarim({
      id: "lining", label: "ASTAR · OLD", fill: FILL.astar, ox: 1580, oy: 60, taraf: "R",
      yelka: 118, kokrak: 186, bel: 182, etak: 190, uzunlik: 700,
      boyinKeng: 92, boyinChuqur: 104, qoK: 192, seamAllowance: 10,
    }),
    tasma({ id: "collar", label: "YOQA", ox: 1110, oy: 820, kenglik: 300, balandlik: 84, yumaloq: true, seamAllowance: 6 }),
  ];
}


/** Short — krotka egri chizig'i, belbog', cho'ntak, zanjir */
function short(): PatternPiece[] {
  return [
    shim({ id: "front_l", label: "CHAP OLD", ox: 60, oy: 60, belKeng: 250, sonKeng: 272, etakKeng: 258, uzunlik: 380, krotka: 200, ichkiKeng: 118 }),
    shim({ id: "front_r", label: "O'NG OLD", ox: 380, oy: 60, belKeng: 250, sonKeng: 272, etakKeng: 258, uzunlik: 380, krotka: 200, ichkiKeng: 118 }),
    shim({ id: "back_l", label: "CHAP ORQA", fill: FILL.orqa, ox: 700, oy: 60, belKeng: 258, sonKeng: 288, etakKeng: 262, uzunlik: 392, krotka: 226, ichkiKeng: 124 }),
    shim({ id: "back_r", label: "O'NG ORQA", fill: FILL.orqa, ox: 1020, oy: 60, belKeng: 258, sonKeng: 288, etakKeng: 262, uzunlik: 392, krotka: 226, ichkiKeng: 124 }),
    tasma({ id: "waistband", label: "BELBOG'", ox: 1360, oy: 60, kenglik: 400, balandlik: 92, seamAllowance: 8 }),
    tasma({ id: "pocket_l", label: "CHAP CHO'NTAK", fill: FILL.cho, ox: 1360, oy: 190, kenglik: 170, balandlik: 210, seamAllowance: 6 }),
    tasma({ id: "pocket_r", label: "O'NG CHO'NTAK", fill: FILL.cho, ox: 1560, oy: 190, kenglik: 170, balandlik: 210, seamAllowance: 6 }),
    tasma({ id: "chain_l", label: "ZANJIR · CHAP", fill: FILL.detal, ox: 1360, oy: 450, kenglik: 330, balandlik: 46, seamAllowance: 2, grainAngle: 0 }),
    tasma({ id: "chain_r", label: "ZANJIR · O'NG", fill: FILL.detal, ox: 1360, oy: 540, kenglik: 330, balandlik: 46, seamAllowance: 2, grainAngle: 0 }),
  ];
}

/** V-bo'yin sviter — V kesim, toraygan uzun yeng, V-rezinka, etak rezinkasi */
function sviter(): PatternPiece[] {
  return [
    tana({
      id: "front", label: "OLD PANEL · V KESIM", ox: 60, oy: 60,
      yelka: 152, kokrak: 168, bel: 158, etak: 150, uzunlik: 700,
      boyinKeng: 84, boyinChuqur: 152, boyinTuri: "v", qoK: 182,
    }),
    tana({
      id: "back", label: "ORQA PANEL", fill: FILL.orqa, ox: 480, oy: 60,
      yelka: 152, kokrak: 168, bel: 158, etak: 150, uzunlik: 715,
      boyinKeng: 86, boyinChuqur: 24, qoK: 186,
    }),
    yeng({ id: "sleeve_l", label: "CHAP YENG", ox: 920, oy: 60, yuqoriKeng: 184, pastKeng: 122, uzunlik: 660, boshBalandlik: 128 }),
    yeng({ id: "sleeve_r", label: "O'NG YENG", ox: 1130, oy: 60, yuqoriKeng: 184, pastKeng: 122, uzunlik: 660, boshBalandlik: 128 }),
    tasma({ id: "v_rib", label: "V REZINKA", ox: 1360, oy: 60, kenglik: 210, balandlik: 116, vShakl: true, seamAllowance: 4 }),
    tasma({ id: "hem_rib", label: "ETAK REZINKA", ox: 1360, oy: 420, kenglik: 380, balandlik: 96, seamAllowance: 6 }),
  ];
}

/**
 * KECHKI LIBOS LIFI — old yoki orqa.
 * Bu tor, belga o'ralgan qism (bustier). Yelka chizig'i qiyshiq:
 * yelka tashqarisida pastroq, bo'yin tomonda balandroq.
 */
function kechkiLif(qism: "old" | "orqa"): PatternPiece {
  return {
    id: qism === "old" ? "front_bodice" : "back_bodice",
    label: qism === "old" ? "OLD LIF" : "ORQA LIF",
    closed: true,
    fill: qism === "old" ? "rgba(120,80,160,0.10)" : "rgba(100,60,140,0.10)",
    ox: qism === "old" ? 60 : 380, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid(), x: 150, y: 0 },                       // bo'yin markazi
      { id: uid(), x: 30, y: 40, cpIn: { x: 80, y: 0 } }, // qiyshiq yelka
      { id: uid(), x: 0, y: 140, cpIn: { x: 0, y: 80 } }, // qo'ltiq
      { id: uid(), x: 10, y: 300 },                       // bel
      { id: uid(), x: 290, y: 300 },
      { id: uid(), x: 300, y: 140, cpIn: { x: 300, y: 80 } },
      { id: uid(), x: 270, y: 40, cpOut: { x: 220, y: 0 } },
    ],
  };
}

/**
 * UZUN YUBKA PANELI — 1100 mm.
 *
 * Old/orqa bir xil panel (aylanma kesim), shuning uchun bitta bo'lak
 * yetarli: `front_` prefiksi bilan belgilanadi — `panelTuri()` shu
 * bo'yicha tanaydi. Pastga qarab kengayadi (A-silhouette).
 */
function kechkiYubka(): PatternPiece {
  return {
    id: "front_skirt", label: "YUBKA PANELI", closed: true,
    fill: "rgba(140,100,180,0.09)", ox: 700, oy: 60,
    rotation: 0, seamAllowance: 14, grainAngle: 0,
    anchors: [
      { id: uid(), x: 120, y: 0 },
      { id: uid(), x: 300, y: 0 },
      { id: uid(), x: 420, y: 1100, cpIn: { x: 400, y: 600 } },
      { id: uid(), x: 0, y: 1100, cpIn: { x: 20, y: 600 } },
    ],
  };
}

/** PUF YENG — 1894 uslubidagi bo'rtib turuvchi yeng. */
function pufYeng(taraf: "L" | "R"): PatternPiece {
  return {
    id: `sleeve_${taraf.toLowerCase()}`,
    label: `PUF YENG · ${taraf === "L" ? "CHAP" : "O'NG"}`,
    closed: true,
    fill: "rgba(160,120,200,0.09)",
    ox: taraf === "L" ? 60 : 380, oy: 420,
    rotation: 0, seamAllowance: 10, grainAngle: 45,
    anchors: [
      { id: uid(), x: 90, y: 0 },
      { id: uid(), x: 200, y: 90, cpOut: { x: 230, y: 30 } },
      { id: uid(), x: 180, y: 220, cpIn: { x: 220, y: 170 } },
      { id: uid(), x: 60, y: 260, cpIn: { x: 100, y: 260 } },
      { id: uid(), x: 10, y: 130, cpIn: { x: -20, y: 90 } },
    ],
  };
}

/** BEL PANTALON — lif va yubkani birlashtiruvchi tor belbog'. */
function belPantalon(): PatternPiece {
  return {
    id: "waistband", label: "BEL PANTALON", closed: true,
    fill: "rgba(90,50,130,0.12)", ox: 1200, oy: 60,
    rotation: 0, seamAllowance: 8, grainAngle: 90,
    anchors: [
      { id: uid(), x: 0, y: 0 },
      { id: uid(), x: 300, y: 0 },
      { id: uid(), x: 300, y: 60 },
      { id: uid(), x: 0, y: 60 },
    ],
  };
}

/* ─────────────── Asosiy eksport ─────────────── */

/**
 * Kiyim turi bo'yicha standart lekalo bloklarini qaytaradi.
 * Har bir tur o'z konstruksiyasiga ega — hech biri boshqasining
 * andixasini qayta ishlatmaydi.
 */
export function defaultPieces(tur: GarmentType): PatternPiece[] {
  switch (tur) {
    case "tshirt":
      return futbolka();
    case "shirt":
      return koylak();
    case "jacket":
      return jaket();
    case "shorts_chain":
      return short();
    case "v_neck_sweater":
      return sviter();
    case "evening_dress":
      /* Kechki libos (bestido, 1894): uzun yubka + lif (old/orqa) +
         puf yeng + bel pantalon. Yubka 1100 mm — futbolka panelidan
         (695 mm) ancha uzun, shuning uchun bo'laklar to'plami ham,
         uzunligi ham boshqalardan farq qiladi. */
      return [
        kechkiLif("old"), kechkiLif("orqa"),
        kechkiYubka(),
        pufYeng("L"), pufYeng("R"),
        belPantalon(),
      ];
  }
}
