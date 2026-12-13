/**
 * ATELIER.OS — Namuna tarkib (birinchi ishga tushish)
 * =====================================================
 * Bosh sahifa bo'sh qolmasligi uchun birinchi ishga tushganda
 * namuna loyihalar va faoliyat yozuvlari yaratiladi («namuna»
 * belgisi bilan). Keyin foydalanuvchi o'z ishlarini qo'shadi.
 */

import { defaultPieces } from "../studio/data/pieces.ts";
import { loyihaYasash } from "../studio/lib/loyiha.ts";
import type { GarmentType, SizeMap } from "./types.ts";
import { GARMENTS } from "./types.ts";
import { bulutgaSaqla, bulutLoyihalari } from "./cloud.ts";
import { faoliyatQosh, faoliyatRoyxati } from "./faoliyat.ts";

const KALIT = "atelier:namuna-yaratildi";
export const NAMUNA_ID = "ATL-DES-DEMO";

interface Namuna {
  kod: string;
  nom: string;
  tur: GarmentType;
  mato: { nom: string; hex: string };
  sizes: SizeMap;
  eslatma: string;
}

const NAMUNALAR: Namuna[] = [
  {
    kod: "TX-2501", nom: "Oxford shirt", tur: "shirt",
    mato: { nom: "White", hex: "#f1f5f9" },
    sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
    eslatma: "Chok paylayi 10 mm; armhole bo'yida notchlar.",
  },
  {
    kod: "TF-1042", nom: "Futbolka · premium", tur: "tshirt",
    mato: { nom: "Ecru", hex: "#e8e0d2" },
    sizes: { XS: 10, S: 60, M: 120, L: 140, XL: 80, XXL: 30 },
    eslatma: "Yoqa lentasi 20 mm; yeng uchi ikki qatlam.",
  },
  {
    kod: "TF-2077", nom: "Jaket · qishki", tur: "jacket",
    mato: { nom: "Graphite", hex: "#3b4252" },
    sizes: { XS: 0, S: 25, M: 55, L: 70, XL: 40, XXL: 15 },
    eslatma: "Astar alohida; yelka qismida 2 qatlamli chok paylayi.",
  },
];

/**
 * Namuna tarkibni yaratish — faqat birinchi marta va hech narsa bo'lmasa.
 */
export async function namunaYarat(): Promise<void> {
  try {
    if (localStorage.getItem(KALIT)) return;
  } catch {
    return;
  }

  const mavjud = await bulutLoyihalari();
  if (mavjud.length > 0 || faoliyatRoyxati().length > 0) {
    try { localStorage.setItem(KALIT, "1"); } catch { /* jim */ }
    return;
  }

  for (const n of NAMUNALAR) {
    const pieces = defaultPieces(n.tur);
    const malumot = loyihaYasash(n.kod, n.tur, n.mato, n.sizes, pieces, 1800, 1100);
    malumot.bo_laklar.forEach((b, i) => {
      b.nom = b.nom || `BO'LAK ${i + 1}`;
    });
    await bulutgaSaqla({
      meta: {
        nom: `${n.nom} · ${n.kod}`,
        kiyimTuri: GARMENTS[n.tur].labelUz,
        matoRangNomi: n.mato.nom,
        matoRangHex: n.mato.hex,
        jami: Object.values(n.sizes).reduce((s, v) => s + v, 0),
        bo_laklarSoni: pieces.length,
      },
      malumot,
      designerId: NAMUNA_ID,
    });
    await new Promise((r) => setTimeout(r, 30));
  }

  faoliyatQosh("saqlash", "Namuna loyihalar yaratildi: Oxford shirt, Futbolka, Jaket");
  faoliyatQosh("demo", "Bosh sahifa tayyor — «Yangi loyiha» bilan boshlang");
  try { localStorage.setItem(KALIT, "1"); } catch { /* jim */ }
}
