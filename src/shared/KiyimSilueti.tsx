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

/** Puffer jaket — hajmli, stoyka yoqa, kvolt chiziqlari, etak bog'ichi */
/**
 * PUFFER SILUETI — puffer jaket o'chirilgan (foydalanuvchi buyrug'i:
 * «puffer jacketni hamma joydan delete qil»). Chizma saqlanadi:
 * kelajakda model qaytsa, tayyor. Eksport qilingan — ishlatilmasa ham
 * `noUnusedLocals` shikoyat qilmaydi.
 */
export const PUFFER_SILUETI: Silvaet = {
  yol: [
    "M44 18 L28 24 L12 48 L22 57 L34 40 L34 94 L86 94 L86 40 L98 57 " +
      "L108 48 L92 24 L76 18 Z",
    "M44 18 L44 11 L76 11 L76 18 Q60 27 44 18 Z",   // stoyka yoqa
  ],
  chiziq: [
    "M34 34 H86",   // kvolt
    "M34 46 H86",
    "M34 58 H86",
    "M34 70 H86",
    "M34 82 H86",
    "M60 18 L60 94", // zamok
    "M34 88 H86",    // etak bog'ichi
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

/** Kechki libos (1894) — tor lif, bel pantalon, pastga kengaygan uzun yubka */
const KECHKI: Silvaet = {
  yol: [
    /* Qiyshiq yelka → tor lif → bel → A-silhouette yubka → pol */
    "M46 12 L34 18 L38 34 L50 40 L50 62 L46 78 L32 128 L88 128 L74 78 " +
      "L70 62 L70 40 L82 34 L86 18 L74 12 L60 26 Z",
  ],
  chiziq: [
    "M40 72 H80",              // bel pantalon (tepa)
    "M40 78 H80",              // bel pantalon (past)
    "M50 40 L50 74",           // lif o'rta chok
    "M70 40 L70 74",
    "M60 78 L60 128",          // yubka o'rta chok
    "M46 18 Q42 24 38 30",     // puf yeng (chap)
    "M74 18 Q78 24 82 30",     // puf yeng (o'ng)
    "M36 122 Q60 118 84 122",  // etak qiyshiq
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
  const hajmli = tur === "jacket";
  const burchak = hajmli ? "160deg" : "140deg";
  const oxir = hajmli ? "8f" : "b8";
  return `linear-gradient(${burchak}, ${rang}f2 0%, ${rang}cc 48%, ${rang}${oxir} 100%)`;
}
