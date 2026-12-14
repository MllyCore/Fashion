/**
 * ATELIER.OS — Kiyim siluetlari (SVG)
 * ==================================
 * Nega bu fayl bor
 * ----------------
 * Loyiha kartalarida va kiyim galereyasida **bir xil** futbolka silueti
 * turardi — puffer jaket ham, short ham, sviter ham bir xil ko'rinardi.
 * Bu "hammasi bitta model" degan taassurot tug'dirardi.
 *
 * Endi har bir kiyim turi o'z chizmasiga ega: shakl, yeng, yoqa va
 * detallar (zamok, kvolt chiziqlari, zanjir, V kesim) shu kiyimga xos.
 *
 * Geometriya: `viewBox="0 0 120 100"`, faqat kontur (stroke) — rang va
 * fon kartadan keladi, shuning uchun siluet har qanday muqovada o'qiladi.
 */

import type { GarmentType } from "./types.ts";

/* ─────────────────── Har kiyim chizmasi ───────────────────
   `yol`    — asosiy kontur. Har bir yo'l `M` bilan boshlanadi va `Z`
   bilan yopiladi: SVG da `M`siz yo'l tushib qoladi (oldingi versiyada
   aynan shu xato bo'lgan — bo'yin chizig'i ko'rinmagan).
   `chiziq` — ingichka ichki detallar (chok, zamok, zanjir). */

interface Silvaet {
  yol: string[];
  chiziq?: string[];
}

/** Futbolka — qisqa yeng, yumaloq bo'yin, tekis etak */
const TSHRT: Silvaet = {
  yol: [
    "M45 14 L30 20 L14 44 L24 54 L36 36 L36 92 L84 92 L84 36 L96 54 " +
      "L106 44 L90 20 L75 14 Q60 30 45 14 Z",
  ],
  chiziq: ["M36 86 H84"],   // etak choki
};

/** Ko'ylak — stoyka yoqa, plashka, uzun yeng, manjet */
const SHIRT: Silvaet = {
  yol: [
    "M46 16 L32 20 L18 46 L27 55 L37 38 L37 94 L83 94 L83 38 L93 55 " +
      "L102 46 L88 20 L74 16 Q60 30 46 16 Z",
    "M46 16 L52 11 L60 16 L68 11 L74 16 Q60 30 46 16 Z",   // stoyka yoqa
  ],
  chiziq: [
    "M60 24 L60 94",        // plashka
    "M37 80 H38 M82 80 H83", // manjet
    "M37 88 H38 M82 88 H83",
  ],
};

/** Jaket — ochiq old, qaytarma yoqa, zamok */
const JACKET: Silvaet = {
  yol: [
    "M46 14 L30 20 L14 44 L24 54 L36 36 L36 92 L56 92 L56 44 L60 52 " +
      "L64 44 L64 92 L84 92 L84 36 L96 54 L106 44 L90 20 L74 14 " +
      "L66 24 L60 32 L54 24 Z",
  ],
  chiziq: [
    "M56 44 L60 52 L64 44",   // lapel uchi
    "M36 86 H56 M64 86 H84",  // etak
    "M46 14 L54 24 M74 14 L66 24", // yoqa chetlari
  ],
};

/** Kechki libos — 1894 bestido: tor lif, to'la yubka, puf yeng */
const KECHKI: Silvaet = {
  yol: [
    /* lif + yubka birga: beldan pastga kengayadi */
    "M44 14 L36 18 L34 34 L36 46 L30 52 L18 92 L102 92 L90 52 L84 46 " +
      "L86 34 L84 18 L76 14 Q60 22 44 14 Z",
    /* puf yeng (chap) */
    "M36 20 L22 26 L14 40 Q20 46 26 42 L34 32 Z",
    /* puf yeng (o'ng) */
    "M84 20 L98 26 L106 40 Q100 46 94 42 L86 32 Z",
  ],
  chiziq: [
    "M60 22 L60 50",          // old ochilish (lif)
    "M36 50 Q60 56 84 50",    // bel chizig'i (pantalon)
    "M60 56 L60 92",          // yubka markaziy chok
    "M42 56 L30 92",          // yubka qatlami (chap)
    "M78 56 L90 92",          // yubka qatlami (o'ng)
    "M20 86 Q60 90 100 86",   // etak
  ],
};

/** V-bo'yin sviter — chuqur V, rezinka etak, toraygan yeng */
const VNECK: Silvaet = {
  yol: [
    "M45 14 L30 20 L15 44 L25 54 L36 36 L36 90 L84 90 L84 36 L95 54 " +
      "L105 44 L90 20 L75 14 L60 48 Z",
  ],
  chiziq: [
    "M48 16 L60 50 L72 16",  // V rezinka
    "M36 82 H84",            // etak rezinkasi
    "M36 76 H84",
  ],
};

/** Short + zanjir — belbog', ikki oyoq, krotka, cho'ntak, zanjir */
const SHORTS: Silvaet = {
  yol: [
    "M34 18 L86 18 L88 52 L86 92 L64 92 L60 58 L56 92 L34 92 L32 52 Z",
  ],
  chiziq: [
    "M33 28 H87",              // belbog'
    "M40 32 L36 54",           // chap cho'ntak
    "M80 32 L84 54",           // o'ng cho'ntak
    "M60 62 L60 92",           // ichki chok
    "M38 32 Q39 46 47 50",     // zanjir (chap)
    "M82 32 Q81 46 73 50",     // zanjir (o'ng)
    "M44 50 a3 3 0 1 0 0.1 0", // zanjir halqasi
    "M76 50 a3 3 0 1 0 0.1 0",
  ],
};

const SILUETLAR: Record<GarmentType, Silvaet> = {
  tshirt: TSHRT,
  shirt: SHIRT,
  jacket: JACKET,
  v_neck_sweater: VNECK,
  shorts_chain: SHORTS,
  evening_dress: KECHKI,
};

/**
 * Kiyim siluetini SVG sifatida qaytaradi.
 *
 * @param tur      Kiyim turi
 * @param rang     Chiziq rangi (odatda `#ffffff` yoki `#000000`)
 * @param opasiti  Shaffoflik (karta foniga qarab 0.2–0.42)
 * @param className SVG uchun CSS klass
 */
export function KiyimSilueti({
  tur,
  rang = "#ffffff",
  opasiti = 0.26,
  toldirish,
  className = "h-full w-full p-3",
}: {
  /**
   * Kiyim turi. Eski loyihalarda bu maydon `undefined` bo'lishi mumkin
   * (06acc35 dan oldin saqlangan). Bunday holatda komponent **yiqilmaydi**
   * — `tshirt` chizig'i ko'rsatiladi. Lekin kartalar buni oldini olish
   * uchun turni `korsatishMaydonlari()` orqali normallashtiradi.
   */
  tur?: GarmentType | string;
  rang?: string;
  opasiti?: number;
  /** Ichini bo'yash (muqova kartalari uchun). Berilmasa — faqat kontur. */
  toldirish?: string;
  className?: string;
}) {
  const kalit = (tur && tur in SILUETLAR ? tur : "tshirt") as GarmentType;
  const sil = SILUETLAR[kalit];

  return (
    <svg
      viewBox="0 0 120 100"
      data-kiyim={kalit}
      className={className}
      style={{ opacity: opasiti }}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
    >
      {sil.yol.map((d, i) => (
        <path
          key={`p${i}`}
          d={d}
          fill={toldirish ?? "none"}
          stroke={rang}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
      {(sil.chiziq ?? []).map((d, i) => (
        <path
          key={`c${i}`}
          d={d}
          fill="none"
          stroke={rang}
          strokeWidth="1.1"
          strokeLinejoin="round"
          strokeLinecap="round"
          opacity="0.75"
        />
      ))}
    </svg>
  );
}

/** Rang qorong'imi — siluet rangini tanlash uchun */
export function qorongRang(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  /* WCAG nisbiy yorqinlik */
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.55;
}

/** Kiyim turiga mos muqova foni (gradient) */
export function muqovaFoni(hex: string | undefined, tur?: GarmentType | string): string {
  /* Noto'g'ri/yo'q rang — neytral kulrang. `undefined` bilan
     "undefinedf2" kabi YAROQSIZ CSS chiqmasligi kerak: brauzer uni
     rad etadi va karta foni oq qoladi (barcha kartalar bir xil). */
  const rang = typeof hex === "string" && /^#?[0-9a-f]{6}$/i.test(hex)
    ? (hex.startsWith("#") ? hex : `#${hex}`)
    : "#8b9dc3";

  /* Hajmli kiyimlar uchun yumshoqroq gradient, ingichkalar uchun
     tekisroq — kartalar bir xil ko'rinmasin. */
  const hajmli = tur === "jacket" || tur === "evening_dress";
  const burchak = hajmli ? "160deg" : "140deg";
  const oxir = hajmli ? "8f" : "b8";
  return `linear-gradient(${burchak}, ${rang}f2 0%, ${rang}cc 48%, ${rang}${oxir} 100%)`;
}
