/**
 * ATELIER.OS — ML bashorat (T3): sarf va tannarx
 * ================================================
 * Lekalo geometriyasidan mato sarfini va tannarxni bashorat qiladi.
 *
 * MODEL: fizika-asosidagi kalibrlangan chiziqli model (physics-calibrated).
 *   · Kirish: geometriya xususiyatlari (yuzasi, perimetri, bo'laklar,
 *     razmerlar oralig'i, mato eni)
 *   · Chiqish: sarf (m/dona), chiqindi (%), tannarx (so'm/dona)
 *
 * O'QITISH: `bashoratOqitish()` — ishlab chiqarish tarixi (haqiqiy
 * sarf qaydlari) bilan koeffitsientlar yangilanadi. Ma'lumotlar
 * faqat ichkari-da — model hech qayerga yuborilmaydi.
 *
 * XAVFSIZLIK: funksiya sof matematika — tashqi so'rov yo'q.
 */

import type { PatternPiece, SizeMap } from "../../shared/types.ts";
import { yolYasash } from "./export.ts";
import { duzlashtir } from "./cut.ts";
import { polygonArea } from "./geometry.ts";

export interface BashoratKirish {
  pieces: PatternPiece[];
  sizes: SizeMap | Record<string, number>;
  /** Mato eni (mm) */
  matoEniMm?: number;
  /** Mato narxi (so'm/metr) */
  matoNarxi?: number;
  /** Mehnat narxi (so'm/dona) */
  mehnatNarxi?: number;
}

export interface BashoratNatija {
  /** Sarf (m/dona) */
  sarfM: number;
  /** Chiqindi (%) */
  chiqindiFoiz: number;
  /** Tannarx (so'm/dona) */
  tannarx: number;
  /** Model ishonchi (0..1) */
  ishonch: number;
  /** Foydalanilgan xususiyatlar (shaffoflik uchun) */
  xususiyatlar: {
    jamiYuzaMm2: number;
    jamiPerimetrMm: number;
    bolaklarSoni: number;
    razmerOraligi: number;
  };
}

/* ═══════════ Kalibrlangan koeffitsientlar ═══════════
   Fizika asosida hisoblangan. `bashoratOqitish()` bilan
   ishlab chiqarish tarixidan yangilanadi. */

export interface Koeffitsient {
  /** Sarf = (yuzasi_k × jamiYuza + perimetr_k × jamiPerimetr × chok) / (matoEni × samaradorlik) */
  samaradorlik: number;
  /** Marker zichligi ta'siri (razmer oralig'i kattalashganda chiqindi ko'payadi) */
  chiqindiBaza: number;
  chiqindiOralikK: number;
  /** Sarf tafovuti tuzatishi */
  tuzatish: number;
}

export const STANDART_KOEFFITSIENT: Koeffitsient = {
  samaradorlik: 0.8,
  chiqindiBaza: 5.0,
  chiqindiOralikK: 0.25,
  tuzatish: 1.0,
};

let joriyKoeff: Koeffitsient = { ...STANDART_KOEFFITSIENT };

/**
 * Ishlab chiqarish tarixidan o'qitish (oddiy gradient usuli).
 * @param tarix — haqiqiy qaydlar: {features..., haqiqiySarf}
 */
export function bashoratOqitish(
  tarix: { jamiYuzaMm2: number; jamiPerimetrMm: number; matoEniMm: number; haqiqiySarf: number }[],
  qadamlar = 200,
): Koeffitsient {
  if (!tarix.length) return joriyKoeff;
  let k = { ...joriyKoeff };
  const qadam = 0.002;
  for (let s = 0; s < qadamlar; s++) {
    let gradient = 0;
    for (const h of tarix) {
      const bashorat = (h.jamiYuzaMm2 + h.jamiPerimetrMm * 10) / (h.matoEniMm * k.samaradorlik * 1000) * k.tuzatish;
      const xato = bashorat - h.haqiqiySarf;
      gradient += xato * bashorat; // d(xato²)/d(samaradorlik) ∝ -xato·bashorat
    }
    k = {
      ...k,
      samaradorlik: Math.min(0.95, Math.max(0.5, k.samaradorlik + qadam * gradient / Math.max(1, tarix.length))),
    };
  }
  joriyKoeff = k;
  return k;
}

/** Joriy koeffitsientlar (audit uchun) */
export function bashoratKoeff(): Koeffitsient {
  return { ...joriyKoeff };
}

/* ═══════════ Bashorat ═══════════ */

export function bashoratQil(k: BashoratKirish): BashoratNatija {
  const matoEniMm = k.matoEniMm ?? 1500;
  const korinadigan = k.pieces.filter((p) => !p.hidden && p.closed && p.anchors.length >= 3);

  let jamiYuzaMm2 = 0;
  let jamiPerimetrMm = 0;
  for (const p of korinadigan) {
    const yol = yolYasash(p);
    if (!yol) continue;
    const nuqtalar = duzlashtir(yol);
    if (nuqtalar.length < 3) continue;
    jamiYuzaMm2 += polygonArea(nuqtalar);
    for (let i = 1; i < nuqtalar.length; i++) {
      jamiPerimetrMm += Math.hypot(nuqtalar[i].x - nuqtalar[i - 1].x, nuqtalar[i].y - nuqtalar[i - 1].y);
    }
    if (yol.yopiq) {
      jamiPerimetrMm += Math.hypot(
        nuqtalar[0].x - nuqtalar[nuqtalar.length - 1].x,
        nuqtalar[0].y - nuqtalar[nuqtalar.length - 1].y,
      );
    }
  }

  /* Razmerlar oralig'i (kichik-katta oralig'i kattalashganda chiqindi oshadi) */
  const qiymatlar = Object.values(k.sizes).map(Number).filter((n) => n > 0);
  const razmerOraligi = qiymatlar.length >= 2
    ? Math.max(...qiymatlar) / Math.max(1, Math.min(...qiymatlar)) : 1;

  const c = joriyKoeff;
  const chokYuza = jamiPerimetrMm * 10; // o'rtacha chok paylayi ~10 mm
  const sarfM = ((jamiYuzaMm2 + chokYuza) / (matoEniMm * c.samaradorlik * 1000)) * c.tuzatish;
  const chiqindiFoiz = Math.round(
    (c.chiqindiBaza + Math.min(4, (razmerOraligi - 1) * c.chiqindiOralikK)) * 10,
  ) / 10;

  const matoNarxi = k.matoNarxi ?? 41200; // so'm/metr (standart)
  const mehnatNarxi = k.mehnatNarxi ?? 5600; // so'm/dona (standart)
  const tannarx = Math.round(sarfM * matoNarxi + mehnatNarxi);

  /* Ishonch: geometriya boy bo'lsa — yuqori */
  const ishonch = korinadigan.length >= 3 && jamiYuzaMm2 > 0
    ? Math.min(0.95, 0.55 + korinadigan.length * 0.05)
    : 0.3;

  return {
    sarfM: Math.round(sarfM * 100) / 100,
    chiqindiFoiz,
    tannarx,
    ishonch: Math.round(ishonch * 100) / 100,
    xususiyatlar: {
      jamiYuzaMm2: Math.round(jamiYuzaMm2),
      jamiPerimetrMm: Math.round(jamiPerimetrMm),
      bolaklarSoni: korinadigan.length,
      razmerOraligi: Math.round(razmerOraligi * 100) / 100,
    },
  };
}
