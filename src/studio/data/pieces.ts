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

/**
 * Jaket old paneli.
 *
 * `kengaytir` — puffer uchun. Puffer jaket kesimi ataylab KENG: kameralar
 * havo bilan to'ldiriladi, shuning uchun kokrak aylanasi oddiy jaketdan
 * bir necha santimetr kattaroq bo'ladi. Koeffitsiyent panel enini
 * markazdan tashqariga surib, balandlikni ham biroz oshiradi.
 */
function jaketOld(taraf: "L" | "R", kengaytir = 1.0): PatternPiece {
  const nomTaraf = taraf === "L" ? "CHAP" : "O'NG";
  /* Joylashuv ataylab: CHAP OLD | ORQA | O'NG OLD.
       Orqa panel — markaziy bo'lak; uning chap chekkasi chap oldga,
       o'ng chekkasi o'ng oldga tikiladi. Boshqa tartibda (old|old|orqa)
       orqa panel faqat bitta old panelga yaqin bo'lib, ikkinchi yon
       chok geometrik jihatdan topilmaydi. */
  const xOffset = taraf === "L" ? 60 : 1332;
  const k = kengaytir;
  /* Markaziy o'q: panel eni 20..240. Kengaytirish shu o'qdan tashqariga. */
  const mx = 130;
  const kx = (x: number) => Math.round(mx + (x - mx) * k);
  return {
    id: `front_${taraf.toLowerCase()}`, label: `${nomTaraf} OLD`, closed: true,
    fill: "rgba(15,76,92,0.08)", ox: xOffset, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: kx(180), y: 30 },
      { id: uid("a"), x: kx(60), y: 55, cpOut: { x: kx(40), y: 80 } },
      { id: uid("a"), x: kx(20), y: 180, cpIn: { x: kx(30), y: 130 } },
      { id: uid("a"), x: kx(40), y: 300, notch: true },
      { id: uid("a"), x: kx(70), y: 290 },
      { id: uid("a"), x: kx(60), y: 650 },
      { id: uid("a"), x: kx(50), y: 800 },
      { id: uid("a"), x: kx(230), y: 800 },
      { id: uid("a"), x: kx(220), y: 650 },
      { id: uid("a"), x: kx(210), y: 290 },
      { id: uid("a"), x: kx(230), y: 300, notch: true },
      { id: uid("a"), x: kx(240), y: 180, cpIn: { x: kx(232), y: 130 } },
      { id: uid("a"), x: kx(200), y: 55, cpOut: { x: kx(220), y: 80 } },
    ],
  };
}

/** Jaket orqa paneli. `kengaytir` — puffer uchun (jaketOld bilan bir xil). */
function jaketOrqa(kengaytir = 1.0): PatternPiece {
  const k = kengaytir;
  const mx = 230;   // panel markazi (20..440)
  const kx = (x: number) => Math.round(mx + (x - mx) * k);
  return {
    id: "back", label: "ORQA PANEL", closed: true,
    fill: "rgba(22,105,122,0.08)", ox: 596, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: kx(230), y: 30 },
      { id: uid("a"), x: kx(60), y: 55 },
      { id: uid("a"), x: kx(20), y: 180 },
      { id: uid("a"), x: kx(40), y: 300, notch: true },
      { id: uid("a"), x: kx(60), y: 800 },
      { id: uid("a"), x: kx(400), y: 800 },
      { id: uid("a"), x: kx(420), y: 300, notch: true },
      { id: uid("a"), x: kx(440), y: 180 },
      { id: uid("a"), x: kx(400), y: 55 },
      { id: uid("a"), x: kx(250), y: 30 },
    ],
  };
}

/**
 * ESKI ASTAR — 230 × 740 to'g'ri to'rtburchak.
 *
 * ISHLATILMAYDI: jaketda `jaketAstari()` bor (asosiy panelning 2 mm
 * kichraytirilgan nusxasi, `fabric: "lining"`). To'rtburchak astar tana
 * shakliga mos kelmasdi — jaket ichida yig'ilib qolardi.
 *
 * Chizma saqlanadi: boshqa kiyim turiga kerak bo'lsa, tayyor.
 */
export function astar(): PatternPiece {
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

/**
 * PUFFER KVOLT PANELI — puffer jaketning o'ziga xos belgisi.
 *
 * Puffer tikuvda mato ikki qatlam orasiga "kvolt" (quilt) chiziqlari bilan
 * bo'linadi — havo kameralari hosil bo'ladi. Bu panel o'sha chiziqlarni
 * ko'rsatadi. Boshqa kiyimlarda uchramaydi, shuning uchun puffer'ning
 * bo'laklar to'plami boshqalardan aniq farq qiladi.
 */
/**
 * PUFFER KVOLT PANELI — puffer jaket o'chirilgan (foydalanuvchi
 * buyrug'i). Chizma saqlanadi: model qaytsa, tayyor. Eksport —
 * `noUnusedLocals` shikoyat qilmasin.
 */
export function pufferKvoltAndoza(): PatternPiece {
  return {
    id: "quilt", label: "KVOLT PANEL", closed: true,
    fill: "rgba(251,191,36,0.10)", ox: 1300, oy: 60,
    rotation: 0, seamAllowance: 8, grainAngle: 90,
    anchors: [
      /* 6 ta gorizontal kamerani bildiruvchi zinapoya konturi */
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 240, y: 0 },
      { id: uid("a"), x: 240, y: 110 },
      { id: uid("a"), x: 0, y: 110 },
      { id: uid("a"), x: 0, y: 130 },
      { id: uid("a"), x: 240, y: 130 },
      { id: uid("a"), x: 240, y: 240 },
      { id: uid("a"), x: 0, y: 240 },
      { id: uid("a"), x: 0, y: 260 },
      { id: uid("a"), x: 240, y: 260 },
      { id: uid("a"), x: 240, y: 370 },
      { id: uid("a"), x: 0, y: 370 },
    ],
  };
}

/**
 * SHORT PANELI — shortning o'ziga xos qisqa oyoq bo'lagi.
 * Uzunligi tizzadan yuqori (420 mm), futbolka panelidan (695 mm) ancha qisqa.
 */
function shortPanel(taraf: "L" | "R", qism: "old" | "orqa" = "old"): PatternPiece {
  /* ID `front_*` / `back_*` bilan boshlanadi — `panelTuri()` shu prefiks
     bo'yicha old/orqa panelni taniydi (kiyim2d.ts). Boshqa shaklda 3D
     andoza old/orqa topa olmaydi. */
  return {
    id: qism === "old" ? `front_short_${taraf.toLowerCase()}` : `back_short_${taraf.toLowerCase()}`,
    label: `${qism === "old" ? "OLD" : "ORQA"} SHORT · ${taraf === "L" ? "CHAP" : "O'NG"}`,
    closed: true,
    fill: qism === "old"
      ? (taraf === "L" ? "rgba(56,189,248,0.08)" : "rgba(14,165,233,0.08)")
      : (taraf === "L" ? "rgba(45,170,220,0.08)" : "rgba(10,140,200,0.08)"),
    /* Panellar sahna'da YAQIN turishi kerak: avto-chok juftlash
       radiusi (400 mm) ichida bo'lmasa chok topilmaydi va short
       tikuvsiz qoladi. Ilgari orqa panel 460 mm pastda edi. */
    ox: taraf === "L" ? 60 : 490,
    oy: qism === "old" ? 60 : 400,
    rotation: 0, seamAllowance: 10, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 180, y: 30 },
      { id: uid("a"), x: 60, y: 55, cpOut: { x: 45, y: 80 } },
      { id: uid("a"), x: 30, y: 180, cpIn: { x: 38, y: 130 } },
      { id: uid("a"), x: 44, y: 420 },
      { id: uid("a"), x: 316, y: 420 },
      { id: uid("a"), x: 330, y: 180, cpIn: { x: 322, y: 130 } },
      { id: uid("a"), x: 300, y: 55, cpOut: { x: 315, y: 80 } },
      { id: uid("a"), x: 196, y: 30 },
    ],
  };
}

/**
 * Panelni markazga nisbatan toraytiradi (trikotaj uchun).
 * `foiz` 1.0 = o'zgarishsiz, 0.92 = 8% tor.
 */
/**
 * Panelni markazga tortish. **Hozir ishlatilmaydi** — sviter andozasi
 * endi GLB'dan o'lchangan (`sviterOld`/`sviterOrqa`). Zaxira sifatida
 * saqlanadi: boshqa kiyimda torroq kesim kerak bo'lsa.
 */
export function torPanel(p: PatternPiece, foiz: number): PatternPiece {
  if (!p.anchors.length) return p;
  const xs = p.anchors.map((a) => a.x);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const s = (x: number) => Math.round(mx + (x - mx) * foiz);
  return {
    ...p,
    anchors: p.anchors.map((a) => ({
      ...a,
      x: s(a.x),
      cpIn: a.cpIn ? { x: s(a.cpIn.x), y: a.cpIn.y } : undefined,
      cpOut: a.cpOut ? { x: s(a.cpOut.x), y: a.cpOut.y } : undefined,
    })),
  };
}

/** TRIKOTAJ ETAGI — sviterning o'ziga xos ribbed (qovurg'ali) etagi. */
/**
 * ESKI RIB ETAGI (420 × 90). **Hozir ishlatilmaydi** — `sviterEtagi()`
 * GLB'dan o'lchangan (428 × 68). Saqlanadi: zaxira.
 */
export function trikotajEtagi(): PatternPiece {
  return {
    id: "ribbed_hem", label: "RIB ETAGI", closed: true,
    fill: "rgba(129,140,248,0.10)", ox: 1300, oy: 60,
    rotation: 0, seamAllowance: 6, grainAngle: 90,
    anchors: [
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 420, y: 0 },
      { id: uid("a"), x: 420, y: 90 },
      { id: uid("a"), x: 0, y: 90 },
    ],
  };
}

/** V-YOQA — sviterning o'ziga xos V shaklidagi yoqasi (boshqa yoqadan farq qiladi). */
/**
 * ESKI UCHBURCHAK V-YOQA. **Hozir ishlatilmaydi** — `sviterVYoqa()`
 * egri tasma ishlatiladi (uchburchak 3D da ichkariga buklanardi).
 * Saqlanadi: zaxira.
 */
export function vYoqa(): PatternPiece {
  return {
    id: "v_collar", label: "V-YOQA", closed: true,
    fill: "rgba(167,139,250,0.10)", ox: 1760, oy: 60,
    rotation: 0, seamAllowance: 8, grainAngle: 45,
    /* V-yoqa — uchburchak. OXIRGI anchor TAKRORLANMAYDI: yopiq
       konturda birinchi nuqta avtomatik ulanadi. Ilgari bu yerda
       (0,0) takrorlanardi va nol uzunlikdagi segment konturni
       o'zini kesib o'tkazardi → E05 bloklovchi xato. */
    anchors: [
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 300, y: 0 },
      { id: uid("a"), x: 150, y: 210 },
    ],
  };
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
      { id: uid("a"), x: 150, y: 0 },                       // bo'yin markazi
      { id: uid("a"), x: 30, y: 40, cpIn: { x: 80, y: 0 } }, // qiyshiq yelka
      { id: uid("a"), x: 0, y: 140, cpIn: { x: 0, y: 80 } }, // qo'ltiq
      { id: uid("a"), x: 10, y: 300 },                       // bel
      { id: uid("a"), x: 290, y: 300 },
      { id: uid("a"), x: 300, y: 140, cpIn: { x: 300, y: 80 } },
      { id: uid("a"), x: 270, y: 40, cpOut: { x: 220, y: 0 } },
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
      { id: uid("a"), x: 120, y: 0 },
      { id: uid("a"), x: 300, y: 0 },
      { id: uid("a"), x: 420, y: 1100, cpIn: { x: 400, y: 600 } },
      { id: uid("a"), x: 0, y: 1100, cpIn: { x: 20, y: 600 } },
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
      { id: uid("a"), x: 90, y: 0 },
      { id: uid("a"), x: 200, y: 90, cpOut: { x: 230, y: 30 } },
      { id: uid("a"), x: 180, y: 220, cpIn: { x: 220, y: 170 } },
      { id: uid("a"), x: 60, y: 260, cpIn: { x: 100, y: 260 } },
      { id: uid("a"), x: 10, y: 130, cpIn: { x: -20, y: 90 } },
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
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 300, y: 0 },
      { id: uid("a"), x: 300, y: 60 },
      { id: uid("a"), x: 0, y: 60 },
    ],
  };
}

/* ─────────────────── Asosiy eksport funksiyasi ─────────────────── */

/**
 * Kiyim turi bo'yicha standart lekalo bo'laklarini qaytaradi.
 * Lectra Modaris kutubxonasiga o'xshash.
 */

/* ─────────────────── Jaket: yoqa va astar ─────────────────── */

/**
 * JAKET QUROLLI YOQASI (lapel) — yuqori yoqa + qaytarma.
 *
 * NEGA ALOHIDA: `yoqa()` — futbolka/ko'ylakning yumaloq yoqasi
 * (200 × 55 mm, burchaklari yumaloq lenta). Jaketda u noto'g'ri:
 * jaketda **qaytarma (lapel)** bo'ladi — old tomondan ikki tomonga
 * ochiladi va orqa tomonda tik turadi. Shakli ham, o'lchami ham
 * boshqa.
 *
 * Tuzilishi (bir bo'lak, ochiq kontur):
 *   - o'ng yarim: uchidan orqaga burilish nuqtasi;
 *   - yoqa tik turuvchi qismi (orqa bo'yin);
 *   - chap yarim — o'ngning oynasi.
 *
 * O'lcham (M razmer): uzunlik ~ 420 mm, balandlik ~ 120 mm.
 */
function jaketYoqasi(): PatternPiece {
  return {
    id: "lapel",
    label: "QUROLLI YOQA",
    closed: true,
    fill: "rgba(139,92,246,0.10)",
    ox: 60, oy: 1820,
    rotation: 0,
    seamAllowance: 8,
    grainAngle: 0,
    anchors: [
      /* ── chap qaytarma uchi ── */
      { id: uid("a"), x: 0, y: 118 },
      { id: uid("a"), x: 26, y: 96, cpIn: { x: 8, y: 110 } },
      { id: uid("a"), x: 96, y: 88, cpIn: { x: 58, y: 92 } },
      { id: uid("a"), x: 150, y: 96 },
      /* ── yoqa o'rtasi (orqa bo'yin) — eng baland nuqta ── */
      { id: uid("a"), x: 210, y: 74, notch: true },
      { id: uid("a"), x: 268, y: 96 },
      /* ── o'ng qaytarma uchi (oyna) ── */
      { id: uid("a"), x: 322, y: 88, cpOut: { x: 360, y: 92 } },
      { id: uid("a"), x: 394, y: 96, cpOut: { x: 412, y: 110 } },
      { id: uid("a"), x: 420, y: 118 },
      /* ── pastki ichki chiziq — bo'yin tikuv chizig'i ── */
      { id: uid("a"), x: 394, y: 132, cpIn: { x: 410, y: 126 } },
      { id: uid("a"), x: 268, y: 124 },
      { id: uid("a"), x: 210, y: 142, notch: true },
      { id: uid("a"), x: 150, y: 124 },
      { id: uid("a"), x: 26, y: 132, cpOut: { x: 10, y: 126 } },
    ],
  };
}

/**
 * JAKET ASTARI — old yoki orqa.
 *
 * NEGA ALOHIDA: ilgari `astar()` — 230 × 740 **to'g'ri to'rtburchak**
 * edi. U hech qanday tana shakliga mos kelmaydi: jaket astari asosiy
 * panelning ichki nusxasi bo'lishi shart (qo'ltiq, yelka, etak aynan
 * takrorlanadi), aks holda astar mato ichida yig'ilib qoladi.
 *
 * Bu funksiya asosiy panelning konturini oladi, uni **2 mm** kichraytiradi
 * (astar asosiy matodan kichik bo'lishi — sanoat qoidasi) va
 * `fabric: "lining"` belgisini qo'yadi.
 */
function jaketAstari(asosiy: PatternPiece, qism: "old" | "orqa"): PatternPiece {
  /* Kontur markazi — kichraytirish shu nuqtadan */
  const xs = asosiy.anchors.map((a) => a.x);
  const ys = asosiy.anchors.map((a) => a.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;

  /* 2 mm ichkariga — har bir anchor markazga suriladi */
  const ichkariga = (x: number, y: number) => {
    const burchak = Math.atan2(y - cy, x - cx);
    const surish = Math.hypot(x - cx, y - cy) > 0 ? 2 : 0;
    return {
      x: Math.round(x - Math.cos(burchak) * surish),
      y: Math.round(y - Math.sin(burchak) * surish),
    };
  };

  const anchors = asosiy.anchors.map((a) => {
    const p = ichkariga(a.x, a.y);
    return {
      ...a,
      x: p.x,
      y: p.y,
      cpIn: a.cpIn ? { ...a.cpIn, ...ichkariga(a.cpIn.x, a.cpIn.y) } : undefined,
      cpOut: a.cpOut ? { ...a.cpOut, ...ichkariga(a.cpOut.x, a.cpOut.y) } : undefined,
    };
  });

  return {
    ...asosiy,
    id: qism === "old" ? "lining_front" : "lining_back",
    label: qism === "old" ? "ASTAR · OLD" : "ASTAR · ORQA",
    anchors,
    fill: "rgba(148,163,184,0.07)",
    /* Astar — asosiy mato emas */
    fabric: "lining",
    /* Astar chok payi asosiy matodan kichik (sanoat qoidasi) */
    seamAllowance: 8,
    /* Sahna'da alohida joy — asosiy panellarga ustma-ust tushmasin */
    ox: asosiy.ox + 300,
    oy: asosiy.oy + 900,
  };
}


/* ─────────────── Sviter (GLB dan o'lchangan) ─────────────── */

/**
 * SVITER ANDOZASI — `v_neck_sweater.glb` dan O'LCHANGAN.
 *
 * MANBA: Drive'dagi `men_chest_printed_raglan_sweatshirt_with_a_pose.glb`
 * (Sketchfab, 9 mesh, 8 649 vertex, 4 tekstura).
 *
 * GLB birliklaridan mm ga o'tish
 * ------------------------------
 * Model eksporti: etak Y=39.89, yoqa Y=64.64 → **balandlik 24.75**
 * (yelka–etak). M razmer sviter uchun bu 700 mm.
 *
 *   k = 700 / 24.75 = 28.28 mm/birlik
 *
 * Olingan haqiqiy o'lchamlar:
 *
 *   | Element            | GLB birlik | mm    |
 *   |--------------------|-----------|-------|
 *   | Yelka–etak         | 24.75     | 700   |
 *   | Tana kengligi      | 15.13     | 428   |
 *   | Yelka + yeng (yoy) | 45.89     | 1298  |
 *   | Chuqurlik (old↔orqa)| 10.68    | 302   |
 *   | Raglan yeng uz.    | ~12.5     | 353   |
 *   | Rib etak balandligi| 2.41      | 68    |
 *   | V-yoqa chuqurligi  | ~6.0      | 170   |
 *
 * DIZAYN XUSUSIYATLARI (modeldan)
 * -------------------------------
 *   • **Raglan yeng** — yelka choki yo'q: yeng bo'yindan boshlanadi
 *     (raglan sviterning belgisi, model nomida ham `raglan` bor).
 *   • **V-bo'yin** — old tomonda V shaklida ochiladi.
 *   • **Rib etak** — pastda qovurg'ali trikotaj etak (68 mm).
 *   • **Ko'krak printi** — old panelda bosma naqsh (teksturada).
 */

/**
 * GLB birlik → mm koeffitsiyenti: 700 mm / 24.75 birlik = 28.28.
 * Quyidagi o'lchamlar shu koeffitsiyent bilan hisoblangan.
 */
export const SVITER_K = 28.28;

/**
 * Sviter OLD paneli — V-bo'yinli, raglan.
 *
 * Old panelning bo'yin chizig'i **V shaklida**: o'rta chiziqdan pastga
 * 170 mm tushadi, so'ng yelka tomon ko'tariladi. Bu modelning asosiy
 * belgisi va yoqa bo'lagi aynan shu V ga tikiladi.
 */
function sviterOld(): PatternPiece {
  const yelka = Math.round(428 / 2);          // 214 — tana yarmi
  const boyin = Math.round(170);              // V chuqurligi
  const etak = 700;
  return {
    id: "front",
    label: "OLD PANEL (V)",
    closed: true,
    fill: "rgba(45,212,191,0.10)",
    ox: 60, oy: 60,
    rotation: 0,
    seamAllowance: 10,
    grainAngle: 0,
    anchors: [
      /* ── V-bo'yin: chap yelka → V uchi → o'ng yelka ── */
      { id: uid("a"), x: 30, y: 0, notch: true },
      { id: uid("a"), x: yelka, y: 0 },
      { id: uid("a"), x: yelka, y: boyin, cpIn: { x: yelka - 30, y: boyin - 40 } },
      { id: uid("a"), x: yelka - 24, y: boyin + 60 },
      /* ── qo'ltiq (raglan: yeng tikuv chizig'i) ── */
      { id: uid("a"), x: yelka + 22, y: 300, cpIn: { x: yelka + 26, y: 200 } },
      /* ── yon chok ── */
      { id: uid("a"), x: yelka + 14, y: etak - 68 },
      /* ── etak ── */
      { id: uid("a"), x: yelka + 6, y: etak },
      { id: uid("a"), x: 34, y: etak },
      /* ── chap yon ── */
      { id: uid("a"), x: 30, y: etak - 68 },
      { id: uid("a"), x: 22, y: 300, cpOut: { x: 18, y: 440 } },
      { id: uid("a"), x: 30, y: boyin + 60, cpOut: { x: 20, y: 400 } },
    ],
  };
}

/**
 * Sviter ORQA paneli — V yo'q, yumaloq bo'yin (orqa tomonda V bo'lmaydi).
 */
function sviterOrqa(): PatternPiece {
  const yelka = Math.round(428 / 2);
  const etak = 700;
  return {
    id: "back",
    label: "ORQA PANEL",
    closed: true,
    fill: "rgba(20,184,166,0.08)",
    ox: 520, oy: 60,
    rotation: 0,
    seamAllowance: 10,
    grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 44, y: 0, notch: true },
      { id: uid("a"), x: yelka, y: 0 },
      { id: uid("a"), x: yelka, y: 83, cpIn: { x: yelka - 10, y: 46 } },
      { id: uid("a"), x: yelka + 22, y: 300, cpIn: { x: yelka + 26, y: 200 } },
      { id: uid("a"), x: yelka + 14, y: etak - 68 },
      { id: uid("a"), x: yelka + 6, y: etak },
      { id: uid("a"), x: 34, y: etak },
      { id: uid("a"), x: 30, y: etak - 68 },
      { id: uid("a"), x: 22, y: 300, cpOut: { x: 18, y: 440 } },
      { id: uid("a"), x: 44, y: 83, cpOut: { x: 54, y: 46 } },
    ],
  };
}

/**
 * RAGLAN YENG — yelka choki yo'q.
 *
 * Oddiy yengda yuqori chok (qo'ltiq) yumaloq bo'ladi va yelka choki
 * bilan tikiladi. Raglan'da yeng **bo'yin chizig'idan** boshlanadi va
 * yon tomonga qiyshiq tushadi — shuning uchun yuqori qismi uzun egri.
 *
 * Uzunlik 353 mm (GLB'dan), kenglik qo'ltiqda 210 mm, bilakda 120 mm.
 */
function raglanYeng(taraf: "L" | "R", ox: number, oy: number): PatternPiece {
  return {
    id: `sleeve_raglan_${taraf.toLowerCase()}`,
    label: `${taraf === "L" ? "CHAP" : "O'NG"} RAGLAN YENG`,
    closed: true,
    fill: "rgba(251,146,60,0.10)",
    ox, oy,
    rotation: 0,
    seamAllowance: 8,
    grainAngle: 0,
    anchors: [
      /* ── yuqori: bo'yin chekkasi (raglan egri chizig'i) ── */
      { id: uid("a"), x: 40, y: 0, notch: true },
      { id: uid("a"), x: 124, y: 0 },
      /* ── yelka tomon qiyshiq tushish ── */
      { id: uid("a"), x: 196, y: 118, cpIn: { x: 172, y: 52 } },
      { id: uid("a"), x: 210, y: 220, notch: true },
      /* ── yon chok ── */
      { id: uid("a"), x: 186, y: 353 },
      /* ── bilak (rib manjet bilan) ── */
      { id: uid("a"), x: 34, y: 353 },
      /* ── qo'l ostki choki ── */
      { id: uid("a"), x: 18, y: 220 },
      { id: uid("a"), x: 8, y: 118, cpOut: { x: 10, y: 52 } },
    ],
  };
}

/**
 * V-YOQA tasmasi — old paneldagi V ni aylanib chiqadi.
 *
 * Uchburchak emas: V-bo'yin bo'ylab yotadigan **egri tasma** (kesimda
 * 40 mm kenglikda). Uchburchak yoqa 3D da ichkariga buklanib ketardi.
 */
function sviterVYoqa(): PatternPiece {
  return {
    id: "v_collar",
    label: "V-YOQA TASMASI",
    closed: true,
    fill: "rgba(167,139,250,0.10)",
    ox: 1040, oy: 60,
    rotation: 0,
    seamAllowance: 6,
    grainAngle: 45,
    /* Tasma — bir tomonlama siljish: tashqi chiziq ichki chiziqdan
       40 mm narida, ikkalasi ham bir xil yo'nalishda (yuqoridan V
       uchiga). Ilgari qaytish chizig'i teskari ketib, kontur o'zini
       kesib o'tardi (E05). */
    anchors: [
      /* ── tashqi chiziq: chap yelka → V uchi ── */
      { id: uid("a"), x: 0, y: 0, notch: true },
      { id: uid("a"), x: 240, y: 250, cpIn: { x: 116, y: 104 } },
      /* ── V uchi: 40 mm tasma kengligi (perpendikulyar) ── */
      { id: uid("a"), x: 274, y: 226, cpIn: { x: 272, y: 242 } },
      /* ── ichki chiziq: V uchi → chap yelka ── */
      { id: uid("a"), x: 40, y: 0, cpIn: { x: 144, y: 118 } },
    ],
  };
}

/**
 * RIB ETAGI — qovurg'ali trikotaj etak (68 mm balandlik, GLB'dan).
 *
 * Kengligi old panel etagiga teng (428 mm) — aylanada 856 mm.
 */
function sviterEtagi(): PatternPiece {
  return {
    id: "ribbed_hem",
    label: "RIB ETAGI",
    closed: true,
    fill: "rgba(129,140,248,0.10)",
    ox: 1040, oy: 460,
    rotation: 0,
    seamAllowance: 6,
    grainAngle: 90,
    anchors: [
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 428, y: 0 },
      { id: uid("a"), x: 428, y: 68 },
      { id: uid("a"), x: 0, y: 68 },
    ],
  };
}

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
    case "jacket": {
      /* Jaket to'plami — o'ziga xos bo'laklar:
         · old/orqa panellar (ikki old — tugma ochilishi uchun);
         · ikki yeng;
         · QUROLLI YOQA (lapel) — futbolka yoqasi EMAS;
         · ikki astar — asosiy panellarning ichki nusxasi (2 mm kichik),
           `fabric: "lining"`. To'g'ri to'rtburchak astar ishlatilmaydi. */
      const oldL = jaketOld("L");
      const oldR = jaketOld("R");
      const orqa = jaketOrqa();
      /* Yenglar QO'LTIQ yonida turishi shart: `yeng()` umumiy
         funksiya (futbolka/ko'ylak bilan bir xil joylashuv beradi),
         jaketda esa panellar keng — shuning uchun o'rnini bu yerda
         almashtiramiz. Chap yeng chap old va orqaga, o'ng yeng orqa
         va o'ng oldga qo'shni bo'ladi. */
      const yengL = { ...yeng("jacket", "L"), ox: 340, oy: 60 };
      const yengR = { ...yeng("jacket", "R"), ox: 1076, oy: 60 };
      return [
        oldL, yengL, orqa, yengR, oldR,
        jaketAstari(oldL, "old"), jaketAstari(orqa, "orqa"),
        jaketYoqasi(),
      ];
    }
    case "v_neck_sweater":
      /* ANDOZA — `v_neck_sweater.glb` dan o'lchangan (yuqoriga qarang).
         Futbolkadan farqi: V-bo'yin, RAGLAN yeng (yelka choki yo'q),
         alohida V-yoqa tasmasi, 68 mm rib etak. */
      return [
        sviterOld(), sviterOrqa(),
        raglanYeng("L", 60, 900), raglanYeng("R", 340, 900),
        sviterVYoqa(), sviterEtagi(),
      ];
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
    case "shorts_chain":
      /* Short: ikkita qisqa oyoq paneli + ikkita yon cho'ntak + zanjir.
         Futbolka paneli (695 mm) ISHLATILMAYDI — short 420 mm. */
      return [
        shortPanel("L", "old"), shortPanel("R", "old"),
        shortPanel("L", "orqa"), shortPanel("R", "orqa"),
        manjet("L", 700), manjet("R", 860),
      ];
  }
}
