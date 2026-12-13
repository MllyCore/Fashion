/**
 * ATELIER.OS — Sahna nusxalash qatlami
 * ====================================
 * Nega bu fayl bor
 * ----------------
 * `src/modules/loyihalar/store.ts` loyihalarni saqlaydi, `src/studio/store.ts`
 * esa joriy sahna holatini. Bu ikki store bir-birini bilmasligi kerak:
 * modul chegarasi buzilmasin, import sikli paydo bo'lmasin.
 *
 * Shuning uchun nusxalash (clone) aynan shu yerda — **adaptyor** qatlamida.
 * Yo'nalish bir tomonlama:
 *
 *     loyihalar (ombor)  →  sahna (Studio)   [ochish / tahrirlash]
 *     sahna (Studio)     →  loyihalar (ombor) [saqlash]
 *
 * `sahnaYuklash()` atomar: kiyim turi → razmerlar → mato → bo'laklar →
 * chiziqlar tartibida yoziladi. Tartib muhim, chunki `setGarmentType`
 * standart bo'laklarni o'zi yaratadi — bo'laklar **keyin** yozilishi kerak.
 */

import { useStudioStore } from "../store.ts";
import { defaultPieces } from "../data/pieces.ts";
import type { PatternPiece, SizeMap, GarmentType } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import type { SahnaHolati } from "../../modules/loyihalar/store.ts";

/* ─────────────────── O'qish: Studio → Sahna ─────────────────── */

/** Joriy Studio holatidan sahna nusxasini oladi (chuqur nusxa) */
export function sahnaOl(): SahnaHolati {
  const s = useStudioStore.getState();
  return {
    pieces: JSON.parse(JSON.stringify(s.pieces)) as PatternPiece[],
    strokes: JSON.parse(JSON.stringify(s.strokes)),
    sizes: { ...s.sizes } as Record<string, number>,
    garmentType: s.garmentType,
    fabricColorHex: s.fabricColorHex,
    fabricColorName: s.fabricColorName,
  };
}

/** Sahna bo'shmi (hech qanday bo'lak yoki chiziq yo'q)? */
export function sahnaBosh(sahna: SahnaHolati): boolean {
  return sahna.pieces.length === 0 && sahna.strokes.length === 0;
}

/* ─────────────────── Yozish: Sahna → Studio ─────────────────── */

/**
 * Sahnani Studio'ga yuklaydi. **Atomar** — foydalanuvchi yarim holatni
 * ko'rmaydi.
 *
 * `standartBolaklar` — sahna bo'sh bo'lsa, kiyim turiga mos standart
 * lekalo bo'laklarini yaratish. Namuna loyihalarni tahrirlashda kerak.
 */
export function sahnaYuklash(
  sahna: SahnaHolati,
  { standartBolaklar = false }: { standartBolaklar?: boolean } = {}
): void {
  const st = useStudioStore.getState();

  /* 1) Kiyim turi — bu standart bo'laklarni yaratadi, shuning uchun birinchi */
  const tur: GarmentType =
    sahna.garmentType && sahna.garmentType in GARMENTS
      ? sahna.garmentType
      : "tshirt";

  if (st.garmentType !== tur) {
    st.setGarmentType(tur);
  }

  /* 2) Razmerlar — ALMASHTIRAMIZ, birlashtirmaymiz.
        `setSizes` UI uchun birlashtiruvchi (foydalanuvchi bitta razmerni
        o'zgartiradi). Lekin loyiha ochilganda eski razmerlar qolib ketmasligi
        kerak — aks holda «Jami dona» noto'g'ri chiqadi. */
  const yangiRazmerlar: Record<string, number> = {};
  for (const [kalit, qiymat] of Object.entries(sahna.sizes ?? {})) {
    if (typeof qiymat === "number" && Number.isFinite(qiymat)) {
      yangiRazmerlar[kalit] = qiymat;
    }
  }
  if (Object.keys(yangiRazmerlar).length > 0) {
    /* useStateStore.setState — to'liq almashtirish */
    useStudioStore.setState({ sizes: yangiRazmerlar as SizeMap });
  }

  /* 3) Mato rangi */
  if (/^#[0-9a-fA-F]{6}$/.test(sahna.fabricColorHex)) {
    st.setFabricColor(sahna.fabricColorHex, sahna.fabricColorName || "Mato");
  }

  /* 4) Bo'laklar — sahna bo'sh bo'lsa, standart lekalo yaratiladi */
  let bolaklar = sahna.pieces;
  if (bolaklar.length === 0 && standartBolaklar) {
    bolaklar = defaultPieces(tur);
  }
  /* Chuqur nusxa — ombordagi loyiha bilan umumiy obyekt bo'lmasin */
  st.setPieces(JSON.parse(JSON.stringify(bolaklar)) as PatternPiece[]);

  /* 5) Chiziqlar + tanlovni tozalash — bitta yangilanishda.
        Eski `selectedPieceId` endi mavjud emas, uni qoldirish xato beradi. */
  useStudioStore.setState({
    strokes: JSON.parse(JSON.stringify(sahna.strokes)),
    selectedPieceId: null,
    selectedAnchorIdx: -1,
  });
}

/* ─────────────────── Import qilish: fayl → sahna ─────────────────── */

/**
 * Studio'ning eksport qilgan sahnasini o'qish.
 * `export` funksiyasi yozgan format bilan bir xil.
 */
export function sahnaSoddalashtir(xom: unknown): SahnaHolati | null {
  if (!xom || typeof xom !== "object") return null;
  const d = xom as Record<string, unknown>;

  /* Bo'laklar massivi ikkala formatda ham bor — bu asosiy shart */
  if (!Array.isArray(d.pieces)) return null;

  const t = d.garmentType;
  if (typeof t !== "string" || !(t in GARMENTS)) return null;

  /* Rang hex validatsiyasi — buzilgan qiymat <input type=color>ni qulatadi */
  const hex =
    typeof d.fabricColorHex === "string" && /^#[0-9a-fA-F]{6}$/.test(d.fabricColorHex)
      ? d.fabricColorHex
      : "#8b9dc3";

  return {
    pieces: d.pieces as PatternPiece[],
    strokes: Array.isArray(d.strokes) ? (d.strokes as SahnaHolati["strokes"]) : [],
    sizes: (d.sizes as Record<string, number>) ?? {},
    garmentType: t as GarmentType,
    fabricColorHex: hex,
    fabricColorName:
      typeof d.fabricColorName === "string" ? d.fabricColorName : "Mato",
  };
}
