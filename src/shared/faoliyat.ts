/**
 * ATELIER.OS — Faoliyat jurnali (so'nggi ishlar)
 * ================================================
 * Qachon nima qilindi: saqlash · yuborish · ochish · eksport · demo.
 * Bosh sahifada «So'nggi faollik» sifatida ko'rinadi (localStorage).
 */

export type FaoliyatTuri = "saqlash" | "yuborish" | "ochish" | "eksport" | "demo";

export interface Faoliyat {
  id: string;
  tur: FaoliyatTuri;
  matn: string;
  vaqt: number;
}

const FAOLIYAT_KALIT = "atelier:faoliyat";
const OCHILGAN_KALIT = "atelier:oxirgi-ochilgan";
const MAKSIMUM = 40;

function oqi<T>(kalit: string, standart: T): T {
  try {
    return JSON.parse(localStorage.getItem(kalit) ?? "null") ?? standart;
  } catch {
    return standart;
  }
}

function yoz(kalit: string, qiymat: unknown) {
  try {
    localStorage.setItem(kalit, JSON.stringify(qiymat));
  } catch /* hajm to'lsa — jim */ {
    /* jim o'tamiz */
  }
}

/** Yangi faoliyat yozuvi qo'shish */
export function faoliyatQosh(tur: FaoliyatTuri, matn: string): void {
  const royxat = oqi<Faoliyat[]>(FAOLIYAT_KALIT, []);
  royxat.unshift({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    tur,
    matn,
    vaqt: Date.now(),
  });
  yoz(FAOLIYAT_KALIT, royxat.slice(0, MAKSIMUM));
}

/** So'nggi faoliyatlar (yangisi birinchi) */
export function faoliyatRoyxati(): Faoliyat[] {
  return oqi<Faoliyat[]>(FAOLIYAT_KALIT, []);
}

/** Jurnalni tozalash */
export function faoliyatTozala(): void {
  yoz(FAOLIYAT_KALIT, []);
}

/** Loyihaning oxirgi ochilgan vaqti */
export function oxirgiOchilgan(id: string): number {
  return oqi<Record<string, number>>(OCHILGAN_KALIT, {})[id] ?? 0;
}

export function oxirgiOchilganlar(): Record<string, number> {
  return oqi<Record<string, number>>(OCHILGAN_KALIT, {});
}

export function ochilganQosh(id: string): void {
  const xarita = oqi<Record<string, number>>(OCHILGAN_KALIT, {});
  xarita[id] = Date.now();
  yoz(OCHILGAN_KALIT, xarita);
}

/** Nisbiy vaqt matni: «3 daqiqa oldin», «kecha», sana */
export function vaqtMatni(ts: number): string {
  if (!ts) return "—";
  const farq = Date.now() - ts;
  const daqiqa = Math.floor(farq / 60000);
  if (daqiqa < 1) return "hozirgina";
  if (daqiqa < 60) return `${daqiqa} daqiqa oldin`;
  const soat = Math.floor(daqiqa / 60);
  if (soat < 24) return `${soat} soat oldin`;
  const kun = Math.floor(soat / 24);
  if (kun === 1) return "kecha";
  if (kun < 7) return `${kun} kun oldin`;
  return new Date(ts).toLocaleDateString("uz-UZ", { day: "numeric", month: "short" });
}
