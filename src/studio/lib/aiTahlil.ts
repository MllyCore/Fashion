/**
 * ATELIER.OS Studio — AI tahlil (design review)
 * ==============================================
 * Lekalo va ish varaqasini geometriya asosida tahlil qilish.
 * Excel + Canva qila olmaydigan ish: haqiqiy kontur maydonidan sarf,
 * chok paylayi bir xilligi, notch qamrovi, chiqindi normasi va
 * marker uzunligini hisoblab, ishlab chiqarishga topshirishdan OLDIN
 * xatolarni topadi.
 *
 * Bu «dekorativ AI» emas — tahlil natijasi ish paketi sifatini
 * belgilaydi va Workspace dagi qabul darvozasida qo'llanadi.
 */

import type { PatternPiece, SizeMap } from "../../shared/types.ts";
import { yolYasash } from "./export.ts";
import { duzlashtir } from "./cut.ts";
import { markerHisobla } from "./marker.ts";
import { polygonArea } from "./geometry.ts";

/* ═══════════ Turlar ═══════════ */

export type TopilmaHolat = "ok" | "warn" | "err";

export interface Topilma {
  id: string;
  sarlavha: string;
  holat: TopilmaHolat;
  izoh: string;
  tavsiya?: string;
}

export interface TahlilNatija {
  /** 0–100 — ish tayyorlik darajasi */
  ball: number;
  xulosa: "tayyor" | "ko'rib chiqish" | "tuzatish kerak";
  topilmalar: Topilma[];
  /** Geometriyadan hisoblangan sarf (m/dona) */
  hisoblanganSarf: number;
  /** Marker joylashtirishdan hisoblangan uzunlik (m) */
  hisoblanganMarker: number;
  /** Marker bandlik foizi (0..1) */
  hisoblanganBandlik: number;
}

export interface TahlilKiritish {
  pieces: PatternPiece[];
  sizes: SizeMap | Record<string, number>;
  consumption: { metersPerUnit: number; wastePercent: number };
  marker: { ratio: string; lengthMeters: number };
  /** Mato eni (mm) — standart 1500 */
  matoEniMm?: number;
}

/** Chiqindi normasi (%) — ishlab chiqarish standarti */
export const CHIQINDI_NORMA = 8;

/* ═══════════ Geometriya hisoblari ═══════════ */

interface BoLakOlcham {
  yuzaMm2: number;
  perimetrMm: number;
  chokliYuzaMm2: number;
}

function boLakOlchami(p: PatternPiece): BoLakOlcham | null {
  const yol = yolYasash(p);
  if (!yol) return null;
  const nuqtalar = duzlashtir(yol);
  if (nuqtalar.length < 3) return null;

  const yuzaMm2 = polygonArea(nuqtalar);
  let perimetrMm = 0;
  for (let i = 1; i < nuqtalar.length; i++) {
    const dx = nuqtalar[i].x - nuqtalar[i - 1].x;
    const dy = nuqtalar[i].y - nuqtalar[i - 1].y;
    perimetrMm += Math.hypot(dx, dy);
  }
  if (yol.yopiq) {
    const d = Math.hypot(nuqtalar[0].x - nuqtalar[nuqtalar.length - 1].x, nuqtalar[0].y - nuqtalar[nuqtalar.length - 1].y);
    perimetrMm += d;
  }

  /* Chok paylayi qo'shilgan kesish yuzasi ≈ yuza + perimetr × sa */
  const sa = p.closed ? Math.max(0, p.seamAllowance || 0) : 0;
  return { yuzaMm2, perimetrMm, chokliYuzaMm2: yuzaMm2 + perimetrMm * sa };
}

/** Marker nisbatidan (masalan "1:2:3:1:1") bir sikldagi dona soni */
export function nisbatDonalari(ratio: string): number {
  const qismlar = ratio.split(":").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
  return qismlar.reduce((s, n) => s + n, 0) || 0;
}

/* ═══════════ Asosiy tahlil ═══════════ */

export function aiTahlil(k: TahlilKiritish): TahlilNatija {
  const topilmalar: Topilma[] = [];
  const korinadigan = k.pieces.filter((p) => !p.hidden);
  const olchamlar = korinadigan
    .map((p) => ({ p, o: boLakOlchami(p) }))
    .filter((x): x is { p: PatternPiece; o: BoLakOlcham } => x.o !== null);

  /* 1. Bo'laklar soni */
  topilmalar.push(olchamlar.length >= 2
    ? { id: "pieces", sarlavha: "Bo'laklar tarkibi", holat: "ok", izoh: `${olchamlar.length} ta bo'lak tahlil qilindi` }
    : { id: "pieces", sarlavha: "Bo'laklar tarkibi", holat: "warn",
        izoh: "Kamida 2 ta bo'lak bo'lishi kerak (old/orqa/yeng)",
        tavsiya: "To'liq lekalo to'plamini qo'shing" });

  /* 2. Chok paylayi bir xilligi */
  const saLar = olchamlar.filter((x) => x.p.closed).map((x) => x.p.seamAllowance || 0);
  const turliSa = new Set(saLar.map((v) => Math.round(v * 10) / 10));
  if (saLar.length === 0) {
    topilmalar.push({ id: "seam", sarlavha: "Chok paylayi", holat: "warn", izoh: "Yopiq bo'lak topilmadi" });
  } else if (turliSa.size === 1) {
    topilmalar.push({ id: "seam", sarlavha: "Chok paylayi", holat: "ok",
      izoh: `Barcha bo'laklarda bir xil — ${saLar[0]} mm` });
  } else {
    topilmalar.push({ id: "seam", sarlavha: "Chok paylayi", holat: "warn",
      izoh: `Turli qiymatlar: ${[...turliSa].join(" / ")} mm`,
      tavsiya: "Ish varaqasida (notes) farqlarni ko'rsating yoki birxillashtiring" });
  }

  /* 3. Notch qamrovi */
  const notchBor = olchamlar.filter((x) => x.p.anchors.some((a) => a.notch)).length;
  topilmalar.push(notchBor > 0
    ? { id: "notch", sarlavha: "Notch belgilari", holat: "ok",
        izoh: `${notchBor}/${olchamlar.length} ta bo'lakda notch bor` }
    : { id: "notch", sarlavha: "Notch belgilari", holat: "warn",
        izoh: "Hech qaysi bo'lakda notch yo'q — tikuvchilar bo'laklarni moslay olmaydi",
        tavsiya: "Yeng/yoqa ulanish joylariga notch qo'ying" });

  /* 4. Yopiq konturlar */
  const ochiq = korinadigan.filter((p) => !p.closed).length;
  topilmalar.push(ochiq === 0
    ? { id: "closed", sarlavha: "Konturlar", holat: "ok", izoh: "Barcha konturlar yopiq (kesishga tayyor)" }
    : { id: "closed", sarlavha: "Konturlar", holat: "warn",
        izoh: `${ochiq} ta ochiq kontur — kesishda uzilgan chiziq bo'ladi`,
        tavsiya: "Konturlarni yoping yoki chizma (guideline) ekanini belgilang" });

  /* 5. Razmerlar qamrovi */
  const jamiDona = Object.values(k.sizes).reduce((s, n) => s + (Number(n) || 0), 0);
  const faolRazmerlar = Object.values(k.sizes).filter((n) => Number(n) > 0).length;
  topilmalar.push(jamiDona === 0
    ? { id: "sizes", sarlavha: "Razmerlar", holat: "err",
        izoh: "Birorta razmer bo'yicha dona yo'q",
        tavsiya: "Kamida bitta razmerga buyurtma kiriting" }
    : faolRazmerlar >= 2
      ? { id: "sizes", sarlavha: "Razmerlar", holat: "ok",
          izoh: `${faolRazmerlar} ta razmer · ${jamiDona} dona` }
      : { id: "sizes", sarlavha: "Razmerlar", holat: "warn",
          izoh: "Faqat bitta razmer — marker ratsional bo'lmaydi" });

  /* 6. Chiqindi normasi */
  const chiqindi = k.consumption.wastePercent;
  topilmalar.push(chiqindi < CHIQINDI_NORMA
    ? { id: "waste", sarlavha: "Chiqindi normasi", holat: "ok",
        izoh: `${chiqindi}% — norma (${CHIQINDI_NORMA}%) ichida` }
    : { id: "waste", sarlavha: "Chiqindi normasi", holat: "err",
        izoh: `${chiqindi}% — normadan yuqori (${CHIQINDI_NORMA}%)`,
        tavsiya: "Marker zichligini oshiring yoki bo'laklarni qayta joylashtiring" });

  /* 7. Geometriyadan sarf hisobi */
  const matoEniMm = k.matoEniMm ?? 1500;
  const jamiChokliYuza = olchamlar.reduce((s, x) => s + x.o.chokliYuzaMm2, 0);
  const samaradorlik = 0.8; // marker zichligi (real o'rtacha)
  const hisoblanganSarf = jamiChokliYuza / (matoEniMm * samaradorlik) / 1000;
  const elonSarf = k.consumption.metersPerUnit;
  const farq = elonSarf > 0 ? Math.abs(hisoblanganSarf - elonSarf) / elonSarf : 1;
  topilmalar.push(farq <= 0.2
    ? { id: "consumption", sarlavha: "Sarf hisobi", holat: "ok",
        izoh: `Geometriya bo'yicha ≈ ${hisoblanganSarf.toFixed(2)} m/dona — e'lon bilan mos (±20%)` }
    : { id: "consumption", sarlavha: "Sarf hisobi", holat: "warn",
        izoh: `Geometriya ≈ ${hisoblanganSarf.toFixed(2)} m/dona, e'londa ${elonSarf} m/dona (farq ${(farq * 100).toFixed(0)}%)`,
        tavsiya: "E'lon qilingan sarfni tekshiring — mato sarfi noto'g'ri bo'lsa tannarx ham noto'g'ri" });

  /* 8. Marker uzunligi — bottom-left joylashtirish (haqiqiy hisob) */
  const donaSikl = nisbatDonalari(k.marker.ratio);
  const markerNatija = markerHisobla(k.pieces, donaSikl || 1, matoEniMm);
  const hisoblanganMarker = markerNatija.uzunlikMm / 1000;
  const hisoblanganBandlik = markerNatija.bandlik;
  const markerFarq = k.marker.lengthMeters > 0 && hisoblanganMarker > 0
    ? Math.abs(hisoblanganMarker - k.marker.lengthMeters) / k.marker.lengthMeters : 1;
  const bandlikMatni = `mato bandligi ${(hisoblanganBandlik * 100).toFixed(0)}%`;
  topilmalar.push(markerFarq <= 0.25
    ? { id: "marker", sarlavha: "Marker uzunligi", holat: "ok",
        izoh: `${k.marker.ratio} sikli ≈ ${hisoblanganMarker.toFixed(1)} m (${bandlikMatni}) — e'lon bilan mos` }
    : { id: "marker", sarlavha: "Marker uzunligi", holat: "warn",
        izoh: `Joylashtirish hisobi ≈ ${hisoblanganMarker.toFixed(1)} m (${bandlikMatni}), e'londa ${k.marker.lengthMeters} m`,
        tavsiya: "Marker uzunligini qayta hisoblang yoki nisbatni tekshiring" });

  /* ═══ Ball ═══ */
  let ball = 100;
  topilmalar.forEach((t) => {
    if (t.holat === "err") ball -= 18;
    else if (t.holat === "warn") ball -= 7;
  });
  ball = Math.max(0, Math.min(100, ball));

  const xulosa: TahlilNatija["xulosa"] =
    topilmalar.some((t) => t.holat === "err") ? "tuzatish kerak"
    : topilmalar.some((t) => t.holat === "warn") ? "ko'rib chiqish"
    : "tayyor";

  return { ball, xulosa, topilmalar, hisoblanganSarf, hisoblanganMarker, hisoblanganBandlik };
}
