/**
 * ATELIER.OS Studio — Razmerlar gradatsiyasi (grading engine)
 * ===========================================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Sanoatda andoza **bitta bazaviy razmerdan** quriladi (masalan M), qolgan
 * razmerlar esa **gradatsiya** bilan hosil qilinadi. Har razmerni noldan
 * chizish 6 barobar ko'p ish va ular orasida moslik kafolatlanmaydi.
 *
 * Lectra Modaris, Gerber AccuMark, Optitex — hammasi shu tamoyilda ishlaydi:
 * bazaviy andoza + har nuqtaga qoida → boshqa razmerlar.
 *
 * USUL — NEGA AYNAN SHU
 * ---------------------
 * Birinchi urinishda qoidalar **bbox chetiga yaqinlikka** bog'langan edi
 * («chetdan 8% ichkarida bo'lsa — markaz»). Bu noto'g'ri chiqdi: to'liq
 * (buklamasiz) panelda chetga yaqin nuqtalar — bu **yon choklar**, ular
 * aynan eng ko'p siljishi kerak. Natijada panel kengligi umuman
 * o'zgarmasdi.
 *
 * To'g'ri yondashuv — **nisbiy o'rin bo'yicha chiziqli taqsimot**:
 *
 *     s = (x − x0) / w        0 = chap chet, 1 = o'ng chet
 *     t = (y − y0) / h        0 = yuqori chet, 1 = pastki chet
 *
 *     dx = dxYon · (2s − 1)    chap chet −dxYon, o'ng chet +dxYon
 *     dy = dUzunlik · t        yuqori chet qotib turadi, etak suriladi
 *
 * Bu o'z-o'zidan to'g'ri natija beradi:
 *   · bo'yin (s ≈ 0,5) — deyarli qimirlamaydi (sanoatda ham shunday);
 *   · yelka (s ≈ 0,15 / 0,85) — yelka kengayadi;
 *   · yon chok (s = 0 / 1) — to'liq qadam;
 *   · etak (t = 1) — uzunlik to'liq qo'llanadi.
 *
 * Qadamlar **o'lchov jadvalidan** (`RAZMER_JADVALI`) olinadi — qo'lda
 * yozilgan mm emas. Ko'krak 88→94 bo'lsa, old panel kengligi 30 mm o'sadi
 * (aylana +60 mm, old panel = aylananing yarmi).
 *
 * HALOL CHEGARA: bu **avtomatik gradatsiya**. Haqiqiy Modaris'da texnolog
 * har nuqtaga qo'lda qoida yozadi (rule set), chunki real andozada
 * qo'ltiq chuqurligi, yelka qiyaligi va boshqa qadamlar brend bo'yicha
 * farq qiladi. Bu yerda — jadvalga asoslangan standart taqsimot.
 *
 * XAVFSIZLIK: sof funksiya, tashqi so'rov yo'q.
 */

import type { AnchorPoint, PatternPiece, SizeKey } from "../../shared/types.ts";
import { RAZMER_JADVALI, SIZE_KEYS } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";

/* ═══════════════════════ QADAM HISOBLASH ═══════════════════════ */

/**
 * Ikki razmer orasidagi gradatsiya qadamlari — mm.
 * Manba: `RAZMER_JADVALI` (GOST 25295 / EN 13402 taxminiy qiymatlari).
 */
export interface GradatsiyaQadam {
  /** Yon chok siljishi (mm) — panelning bir tomoniga */
  dxYon: number;
  /** Uzunlik siljishi (mm) — etakka */
  dUzunlik: number;
  /** Ko'krak aylanasi farqi (sm) */
  dKokrak: number;
  /** Nisbiy kengayish (1.0 = o'zgarmagan) */
  nisbat: number;
  /** Razmerlar orasidagi qadam soni */
  qadam: number;
}

/**
 * Qadamni o'lchov jadvalidan hisoblash.
 *
 * `dxYon` — old panelning **bir** yon choki qancha siljiydi:
 *   aylana farqi / 4  (panel = aylananing yarmi, chet = yarmining yarmi)
 *
 * Masalan M(88) → L(94):  (94−88) sm / 4 = 15 mm.
 * Panel kengligi esa 30 mm o'sadi — bu sanoatda kutilgan qiymat.
 */
export function qadamHisobla(bazaviy: SizeKey, maqsad: SizeKey): GradatsiyaQadam {
  const iBaza = SIZE_KEYS.indexOf(bazaviy);
  const iMaqsad = SIZE_KEYS.indexOf(maqsad);
  const qadam = iMaqsad - iBaza;

  const baza = RAZMER_JADVALI[bazaviy];
  const maqsadJ = RAZMER_JADVALI[maqsad];

  if (!baza || !maqsadJ) {
    return { dxYon: 0, dUzunlik: 0, dKokrak: 0, nisbat: 1, qadam };
  }

  const dKokrak = maqsadJ.kokrak - baza.kokrak;             // sm
  const dUzunlik = (maqsadJ.orqaUzunlik - baza.orqaUzunlik) * 10; // mm

  return {
    dxYon: (dKokrak * 10) / 4,        // sm → mm, /4
    dUzunlik,
    dKokrak,
    nisbat: baza.kokrak > 0 ? maqsadJ.kokrak / baza.kokrak : 1,
    qadam,
  };
}

/* ═══════════════════════ ROL ANIQLASH (diagnostika) ═══════════════════════ */

/**
 * Nuqta roli — hisobot va tekshiruv uchun.
 * Siljish hisobiga **ta'sir qilmaydi**: u (s, t) dan kelib chiqadi.
 * Rol faqat izoh va ogohlantirish uchun.
 */
export type NuqtaRoli =
  | "yelka" | "boyin" | "qoltig" | "bel" | "etak"
  | "yon" | "markaz" | "yeng-uchi" | "yeng-boshi" | "boshqa";

export function rolniAniqla(
  a: AnchorPoint,
  b: { x0: number; y0: number; x1: number; y1: number; w: number; h: number },
  p: PatternPiece,
): NuqtaRoli {
  if (b.h <= 0 || b.w <= 0) return "boshqa";

  const t = (a.y - b.y0) / b.h;
  const s = (a.x - b.x0) / b.w;
  const nom = (p.label || "").toLowerCase();

  if (/yeng|sleeve/i.test(nom)) {
    if (t < 0.18) return "yeng-boshi";
    if (t > 0.82) return "yeng-uchi";
    return "yon";
  }

  /* Bo'yin — yuqori zonada o'rtaga yaqin */
  if (t < 0.14 && Math.abs(s - 0.5) < 0.18) return "boyin";

  /* Yuqori zona — yelka chizig'i */
  if (t < 0.14) return "yelka";

  /* Pastki zona — etak */
  if (t > 0.88) return Math.abs(s - 0.5) < 0.06 ? "markaz" : "etak";

  /* Yon chok — chetga yaqin */
  if (s < 0.10 || s > 0.90) {
    return t < 0.45 ? "qoltig" : "yon";
  }

  if (t < 0.45) return "qoltig";
  return "bel";
}

/* ═══════════════════════ GRADATSIYA ═══════════════════════ */

export interface GradatsiyaNatija {
  size: SizeKey;
  qadam: number;
  /** Qadam qiymatlari (mm) */
  olchov: GradatsiyaQadam;
  pieces: PatternPiece[];
  ogoh: string[];
}

/**
 * Andozani boshqa razmerga gradatsiya qilish.
 *
 * @param pieces  Bazaviy razmer bo'laklari
 * @param bazaviy Bazaviy razmer (masalan "M")
 * @param maqsad  Maqsad razmer (masalan "L")
 */
export function gradatsiyaQil(
  pieces: PatternPiece[],
  bazaviy: SizeKey,
  maqsad: SizeKey,
): GradatsiyaNatija {
  const olchov = qadamHisobla(bazaviy, maqsad);
  const { dxYon, dUzunlik, qadam } = olchov;
  const ogoh: string[] = [];

  if (SIZE_KEYS.indexOf(bazaviy) < 0 || SIZE_KEYS.indexOf(maqsad) < 0) {
    return { size: maqsad, qadam, olchov, pieces, ogoh: ["Noma'lum razmer"] };
  }

  if (qadam === 0) {
    return { size: maqsad, qadam: 0, olchov, pieces: pieces.map((p) => ({ ...p, size: maqsad })), ogoh: [] };
  }

  const yangi = pieces.map((p) => {
    /* Ochiq kontur, kam nuqta, yashirilgan — tegilmaydi */
    if (!p.closed || p.anchors.length < 3) return { ...p, size: maqsad };

    const b = bbox(p);
    if (b.w <= 0 || b.h <= 0) return { ...p, size: maqsad };

    const anchors = p.anchors.map((a) => {
      /* Nisbiy o'rin: 0..1 */
      const s = (a.x - b.x0) / b.w;
      const t = (a.y - b.y0) / b.h;

      /* Gorizontal: chapga −, o'ngga +, o'rtada 0 */
      const dx = dxYon * (2 * s - 1);
      /* Vertikal: yuqori chet qotib turadi, pastga qarab ortadi */
      const dy = dUzunlik * t;

      const y = { ...a, x: a.x + dx, y: a.y + dy };
      if (a.cpIn) y.cpIn = { x: a.cpIn.x + dx, y: a.cpIn.y + dy };
      if (a.cpOut) y.cpOut = { x: a.cpOut.x + dx, y: a.cpOut.y + dy };
      return y;
    });

    /* Natija buzilmaganini tekshirish */
    const b2 = bbox({ ...p, anchors });
    if (b2.w <= 0 || b2.h <= 0) {
      ogoh.push(`«${p.label}» gradatsiyada buzildi — o'zgartirilmadi`);
      return { ...p, size: maqsad };
    }

    return { ...p, anchors, size: maqsad };
  });

  return { size: maqsad, qadam, olchov, pieces: yangi, ogoh };
}

/**
 * Butun razmer qatorini hosil qilish — XS..XXL («size range»).
 */
export function razmerQatori(
  pieces: PatternPiece[],
  bazaviy: SizeKey,
): Record<SizeKey, PatternPiece[]> {
  const natija = {} as Record<SizeKey, PatternPiece[]>;
  for (const s of SIZE_KEYS) {
    natija[s] = gradatsiyaQil(pieces, bazaviy, s).pieces;
  }
  return natija;
}

/* ═══════════════════════ TEKSHIRUV ═══════════════════════ */

export interface GradatsiyaTekshiruv {
  size: SizeKey;
  ok: boolean;
  /** Haqiqiy kenglik o'sishi (mm) */
  haqiqiyKenglik: number;
  /** Haqiqiy uzunlik o'sishi (mm) */
  haqiqiyUzunlik: number;
  /** O'lchov jadvali bo'yicha kutilgan kenglik o'sishi (mm) */
  kutilganKenglik: number;
  /** Kutilgan uzunlik o'sishi (mm) */
  kutilganUzunlik: number;
  /** Kenglik xatosi (mm) */
  xato: number;
  xabar?: string;
}

/**
 * Gradatsiya natijasini **o'lchov jadvaliga qarshi** tekshirish.
 *
 * Bu eng muhim tekshiruv: agar panel M→L da 30 mm o'sishi kerak bo'lsa,
 * haqiqatan 30 mm o'sdimi? Farq bo'lsa — qoida xato yoki bo'lak
 * gradatsiya qilinmayapti.
 */
export function gradatsiyaniTekshir(
  qator: Record<SizeKey, PatternPiece[]>,
  bazaviy: SizeKey,
): GradatsiyaTekshiruv[] {
  const natijalar: GradatsiyaTekshiruv[] = [];

  /* Eng katta bo'lakni tayanch sifatida olamiz */
  const engKatta = (ps: PatternPiece[]) => {
    let eng: PatternPiece | null = null;
    let engYuza = 0;
    for (const p of ps) {
      if (!p.closed || p.hidden) continue;
      const b = bbox(p);
      const yuza = b.w * b.h;
      if (yuza > engYuza) { engYuza = yuza; eng = p; }
    }
    return eng;
  };

  const bazaPiece = engKatta(qator[bazaviy]);
  if (!bazaPiece) return natijalar;
  const bazaB = bbox(bazaPiece);

  for (const s of SIZE_KEYS) {
    const p = engKatta(qator[s]);
    if (!p) continue;
    const b = bbox(p);

    const qadam = qadamHisobla(bazaviy, s);
    /* Panel kengligi = aylana farqi / 2 ; uzunlik = orqaUzunlik farqi */
    const kutilganKenglik = (qadam.dKokrak * 10) / 2;
    const kutilganUzunlik = qadam.dUzunlik;

    const haqiqiyKenglik = b.w - bazaB.w;
    const haqiqiyUzunlik = b.h - bazaB.h;
    const xato = Math.abs(haqiqiyKenglik - kutilganKenglik);

    let xabar: string | undefined;
    if (Math.abs(qadam.qadam) > 0 && xato > 2) {
      xabar = `Kenglik ${haqiqiyKenglik.toFixed(1)} mm, kutilgan ${kutilganKenglik.toFixed(1)} mm`;
    }

    natijalar.push({
      size: s,
      ok: Math.abs(qadam.qadam) === 0 || xato <= 2,
      haqiqiyKenglik: Math.round(haqiqiyKenglik * 10) / 10,
      haqiqiyUzunlik: Math.round(haqiqiyUzunlik * 10) / 10,
      kutilganKenglik: Math.round(kutilganKenglik * 10) / 10,
      kutilganUzunlik: Math.round(kutilganUzunlik * 10) / 10,
      xato: Math.round(xato * 10) / 10,
      xabar,
    });
  }

  return natijalar;
}
