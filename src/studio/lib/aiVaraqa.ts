/**
 * ATELIER.OS — AI Ish varaqasi tekshiruvi (T2)
 * ============================================
 * Ish varaqasi (job sheet) matnini va ma'lumotlarini tushunib
 * tekshiradi: eslatma (notes) yozuvlari bilan raqamlarni
 * solishtiradi, tuzilma xatolarini topadi, tuzatish taklif qiladi.
 *
 * Bu — ekspert tizimi (qoidalar + matn tahlili). Lokal LLM ulangan
 * bo'lsa, gateway orqali chuqurroq tahlil qo'shiladi (ai.ts).
 */

import type { PatternPiece, SizeMap } from "../../shared/types.ts";
import type { IshVaraqasiKiritish } from "./jobSheet.ts";
import { aiTahlil } from "./aiTahlil.ts";

export type VaraqaHolat = "ok" | "warn" | "err";

export interface VaraqaTopilma {
  id: string;
  sarlavha: string;
  holat: VaraqaHolat;
  izoh: string;
  tavsiya?: string;
}

export interface VaraqaNatija {
  ball: number;
  topilmalar: VaraqaTopilma[];
}

/** Matndan «chok paylayi N mm» kabi qiymatlarni topish */
function sonTop(matn: string, naqsh: RegExp): number[] {
  const qiymatlar: number[] = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(naqsh.source, "gi");
  while ((m = re.exec(matn)) !== null) {
    const n = Number(m[1]);
    if (Number.isFinite(n)) qiymatlar.push(n);
  }
  return qiymatlar;
}

export function aiVaraqaTahlil(
  k: IshVaraqasiKiritish,
  pieces: PatternPiece[],
  matoEniMm = 1500,
): VaraqaNatija {
  const topilmalar: VaraqaTopilma[] = [];
  const notes = k.notes ?? "";
  const notesPast = notes.toLowerCase();

  /* 1. Eslatmadagi chok paylayi vs haqiqiy qiymatlar */
  const eslatmadagiSa = sonTop(notes, /chok\s+paylayi[^0-9]{0,12}(\d+(?:\.\d+)?)\s*mm/gi);
  const haqiqiySa = [...new Set(
    pieces.filter((p) => p.closed).map((p) => Math.round((p.seamAllowance || 0) * 10) / 10),
  )];
  if (eslatmadagiSa.length && haqiqiySa.length) {
    const mos = eslatmadagiSa.some((n) => haqiqiySa.some((h) => Math.abs(h - n) <= 0.5));
    topilmalar.push(mos
      ? { id: "seam-matn", sarlavha: "Eslatma ↔ chok paylayi", holat: "ok",
          izoh: `Eslatmadagi ${eslatmadagiSa[0]} mm bo'laklar bilan mos` }
      : { id: "seam-matn", sarlavha: "Eslatma ↔ chok paylayi", holat: "err",
          izoh: `Eslatmada ${eslatmadagiSa[0]} mm deyilgan, lekin bo'laklarda ${haqiqiySa.join("/")} mm`,
          tavsiya: "Birini tuzating — ishchilar eslatmaga qaraydi" });
  } else if (notesPast.includes("chok") && !eslatmadagiSa.length) {
    topilmalar.push({ id: "seam-matn", sarlavha: "Eslatma ↔ chok paylayi", holat: "warn",
      izoh: "Eslatmada chok haqida yozilgan, lekin raqamli qiymat yo'q",
      tavsiya: "«Chok paylayi N mm» deb aniq yozing" });
  }

  /* 2. Notch haqida eslatma vs haqiqiy notchlar */
  const notchEslatma = /notch|tikuv\s*nishoni/.test(notesPast);
  const notchBor = pieces.some((p) => p.anchors.some((a) => a.notch));
  if (notchEslatma && !notchBor) {
    topilmalar.push({ id: "notch-matn", sarlavha: "Eslatma ↔ notchlar", holat: "err",
      izoh: "Eslatmada notch yozilgan, lekin lekaloda notch yo'q",
      tavsiya: "Yeng/yoqa ulanish joylariga notch qo'ying" });
  } else if (!notchEslatma && notchBor) {
    topilmalar.push({ id: "notch-matn", sarlavha: "Eslatma ↔ notchlar", holat: "ok",
      izoh: "Lekaloda notchlar bor (eslatmada ko'rsatilmagan — muhim emas)" });
  } else if (notchEslatma && notchBor) {
    topilmalar.push({ id: "notch-matn", sarlavha: "Eslatma ↔ notchlar", holat: "ok", izoh: "Notchlar va eslatma mos" });
  }

  /* 3. Marker nisbati ↔ razmerlar */
  const nisbatQismlar = k.marker.ratio.split(":").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
  const faolRazmerlar = Object.values(k.sizes).filter((n) => Number(n) > 0).length;
  if (nisbatQismlar.length && faolRazmerlar && nisbatQismlar.length !== faolRazmerlar) {
    topilmalar.push({ id: "nisbat", sarlavha: "Marker nisbati ↔ razmerlar", holat: "warn",
      izoh: `Nisbatda ${nisbatQismlar.length} qism, faol razmer ${faolRazmerlar} ta`,
      tavsiya: "Nisbat faol razmerlar soniga mos bo'lishi kerak (masalan 1:2:3:1:1)" });
  }

  /* 4. Geometriya vs e'lon (aiTahlil orqali) */
  const tahlil = aiTahlil({
    pieces,
    sizes: k.sizes as SizeMap,
    consumption: k.consumption,
    marker: k.marker,
    matoEniMm,
  });
  const sarfTopilma = tahlil.topilmalar.find((t) => t.id === "consumption");
  if (sarfTopilma) topilmalar.push({
    id: "geo-sarf", sarlavha: "Sarf (geometriya)", holat: sarfTopilma.holat,
    izoh: sarfTopilma.izoh, tavsiya: sarfTopilma.tavsiya,
  });
  const chiqindiTopilma = tahlil.topilmalar.find((t) => t.id === "waste");
  if (chiqindiTopilma) topilmalar.push({
    id: "chiqindi", sarlavha: "Chiqindi normasi", holat: chiqindiTopilma.holat,
    izoh: chiqindiTopilma.izoh, tavsiya: chiqindiTopilma.tavsiya,
  });

  /* 5. Tuzilma maydonlari */
  const kodOk = /^[A-Za-z0-9._-]+$/.test(k.designCode) && k.designCode.length <= 40;
  topilmalar.push(kodOk
    ? { id: "kod", sarlavha: "Dizayn kodi", holat: "ok", izoh: k.designCode }
    : { id: "kod", sarlavha: "Dizayn kodi", holat: "err",
        izoh: "Kod faqat harf/raqam/._- bo'lishi va 40 belgidan oshmasligi kerak",
        tavsiya: "Masalan: TX-2501" });

  const designerOk = k.designer.trim().length > 0 && k.designer.length <= 80;
  topilmalar.push(designerOk
    ? { id: "designer", sarlavha: "Dizayner (ID karta)", holat: "ok", izoh: k.designer }
    : { id: "designer", sarlavha: "Dizayner (ID karta)", holat: "err",
        izoh: "Dizayner maydoni bo'sh yoki juda uzun (maks. 80)",
        tavsiya: "ID karta muhri avtomatik qo'shilishi kerak" });

  /* 6. Mato ma'lumotlari */
  const matoOk = k.fabric.type.trim().length > 0 && k.fabric.widthCm > 0 && k.fabric.widthCm <= 1000;
  topilmalar.push(matoOk
    ? { id: "mato", sarlavha: "Mato", holat: "ok",
        izoh: `${k.fabric.type} · ${k.fabric.colorName} · ${k.fabric.widthCm} sm` }
    : { id: "mato", sarlavha: "Mato", holat: "err",
        izoh: "Mato turi bo'sh yoki eni noto'g'ri (0–1000 sm)",
        tavsiya: "Mato turini va rulon enini kiriting" });

  /* 7. Eslatma uzunligi */
  if (notes.length > 2000) {
    topilmalar.push({ id: "notes", sarlavha: "Eslatma", holat: "err",
      izoh: `Eslatma juda uzun (${notes.length} belgi, maks. 2000)`,
      tavsiya: "Qisqartiring" });
  }

  /* ═══ Ball ═══ */
  let ball = 100;
  topilmalar.forEach((t) => {
    if (t.holat === "err") ball -= 16;
    else if (t.holat === "warn") ball -= 7;
  });
  ball = Math.max(0, Math.min(100, ball));

  return { ball, topilmalar };
}
