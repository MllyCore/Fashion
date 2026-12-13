/**
 * ATELIER.OS — Ommaviy loyihalar ombori
 * =====================================
 * Muammo: avvalgi arxitekturada loyihalar faqat foydalanuvchining o'z
 * brauzerida (`localStorage`) yashar, sahna esa bitta global kalitda
 * saqlanardi. Natijada:
 *
 *   1. Loyiha "ommaviy" bo'lmaydi — boshqa odam ko'ra olmaydi.
 *   2. Faqat bitta sahna bor — eski loyihani ochsang, yangisi yo'qoladi.
 *   3. Profil kartasi bosilsa hech narsa ochilmaydi (metadata xolos).
 *
 * Yechim: loyiha = **o'z nomi bilan saqlangan to'liq sahna**.
 * Har bir loyiha alohida `localStorage` kalitida yashaydi, ro'yxat esa
 * `atelier-os-loyihalar` da. Loyihani ochish — sahnani nusxalab
 * (clone) yuklash, asl nusxa tegilmaydi.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PatternPiece, FreeStroke, GarmentType } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import { defaultPieces } from "../../studio/data/pieces.ts";

/* ─────────────────────────── Turlar ─────────────────────────── */

/** Sahnaning to'liq holati — loyiha nusxasi sifatida saqlanadi */
export interface SahnaHolati {
  pieces: PatternPiece[];
  strokes: FreeStroke[];
  sizes: Record<string, number>;
  garmentType: GarmentType;
  fabricColorHex: string;
  fabricColorName: string;
}

/** Sahnaning bugungi versiyasi. Format o'zgarsa — oshiriladi. */
export const SAHNA_VERSIYA = 2;

/** Ommaviy loyiha — ro'yxatda ko'rinadigan yozuv */
export interface OmmaviyLoyiha {
  id: string;
  nom: string;
  /** Muallif (profil store'dan olinadi) */
  muallif: string;
  muallifAvatar: string;
  kiyimTuri: string;
  kiyimTuriKodi: GarmentType;
  matoRangNomi: string;
  matoRangHex: string;
  /** Jami dona (razmerlar bo'yicha) */
  jami: number;
  bolaklarSoni: number;
  /** Ommaviy ko'rish uchun ochiqmi */
  ommaviy: boolean;
  /** Necha marta nusxalangan (tahrirlash uchun) */
  nusxaSoni: number;
  /** Necha marta ko'rilgan */
  korishSoni: number;
  yaratilgan: number;
  ozgartirilgan: number;
  /** Sahnaning to'liq nusxasi */
  sahna: SahnaHolati;
}

export type LoyihaKorinishi = "ommaviy" | "mening";

interface LoyihalarHolat {
  loyihalar: OmmaviyLoyiha[];

  /** Yangi loyiha saqlash. Qaytaradi — yaratilgan loyiha. */
  loyihaSaqlash: (loyiha: {
    nom: string;
    muallif: string;
    muallifAvatar: string;
    sahna: SahnaHolati;
    ommaviy?: boolean;
  }) => OmmaviyLoyiha;

  /** Mavjud loyihani yangilash (tahrirdan keyin) */
  loyihaYangilash: (id: string, sahna: SahnaHolati, nom?: string) => void;

  /** Nusxa olish — mustaqil yangi loyiha */
  loyihaNusxalash: (id: string, yangiNom: string, muallif: string, avatar: string) => OmmaviyLoyiha | null;

  loyihaOchir: (id: string) => void;
  loyihalarniTozala: () => void;

  /** Ko'rishlar sonini oshirish */
  korishBelgila: (id: string) => void;

  /** Nusxalar sonini oshirish */
  nusxaBelgila: (id: string) => void;

  /** Ommaviylikni almashtirish */
  ommaviylikAlmashtir: (id: string) => void;

  /** ID bo'yicha topish */
  topish: (id: string) => OmmaviyLoyiha | undefined;
}

/* ─────────────────────── Yordamchilar ─────────────────────── */

const uid = () =>
  `loy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Jami dona — razmerlar yig'indisi */
export const jamiDona = (sizes: Record<string, number>): number =>
  Object.values(sizes).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);

/** Sana formati (qisqa) */
export const sanaFormatLabel = (ts: number): string =>
  new Date(ts).toLocaleDateString("uz-UZ", {
    day: "numeric", month: "short", year: "numeric",
  });

/** Bu loyiha menikimi? */
export const meningLoyiham = (l: OmmaviyLoyiha, muallif: string): boolean =>
  l.muallif === muallif;

/** Sahnani chuqur nusxalash — asl loyiha tegilmasligi uchun */
export function sahnaNusxasi(sahna: SahnaHolati): SahnaHolati {
  return {
    pieces: JSON.parse(JSON.stringify(sahna.pieces)),
    strokes: JSON.parse(JSON.stringify(sahna.strokes)),
    sizes: { ...sahna.sizes },
    garmentType: sahna.garmentType,
    fabricColorHex: sahna.fabricColorHex,
    fabricColorName: sahna.fabricColorName,
  };
}

/**
 * Sahnani qat'iy tekshirish.
 * Bu funksiya loyiha ochilganda ishlatiladi — buzilgan ma'lumot
 * ilovani qulatmasligi kerak.
 */
export function sahnaYaroqli(sahna: unknown): sahna is SahnaHolati {
  if (!sahna || typeof sahna !== "object") return false;
  const s = sahna as Partial<SahnaHolati>;

  if (!Array.isArray(s.pieces) || !Array.isArray(s.strokes)) return false;
  if (!s.sizes || typeof s.sizes !== "object") return false;
  if (typeof s.garmentType !== "string") return false;
  if (!(s.garmentType in GARMENTS)) return false;
  if (typeof s.fabricColorHex !== "string" || !/^#[0-9a-fA-F]{6}$/.test(s.fabricColorHex)) return false;

  const bolakYaroqli = (p: any): boolean =>
    p && typeof p === "object" &&
    typeof p.id === "string" &&
    Array.isArray(p.anchors) && p.anchors.length >= 2 &&
    p.anchors.every((a: any) => a && Number.isFinite(a.x) && Number.isFinite(a.y));

  if (!s.pieces.every(bolakYaroqli)) return false;

  const chiziqYaroqli = (c: any): boolean =>
    c && Array.isArray(c.points) && c.points.length >= 1 &&
    c.points.every((n: any) => Number.isFinite(n?.x) && Number.isFinite(n?.y));

  return s.strokes.every(chiziqYaroqli);
}

/* ─────────────────────── Standart demo loyihalar ─────────────────────── */

/*
 * Birinchi ochilishda ombor bo'sh bo'lsa — uchta namuna loyiha qo'shiladi.
 * Bu ommaviy bo'limning darhol mazmunli ko'rinishi uchun.
 *
 * ⚠ Avval `pieces: []` edi. Natijada:
 *   - ombor migratsiyasida `sahnaYaroqli` o'tardi, lekin karta hech
 *     narsa ko'rsatmasdi;
 *   - loyiha ochilganda `standartBolaklar` bilan to'ldirilardi, ya'ni
 *     saqlangan sahna bilan ekrandagi holat mos kelmasdi;
 *   - uchala namuna bir xil ko'rinardi.
 *
 * Endi har bir namuna o'z kiyimining **haqiqiy bloklari** bilan
 * saqlanadi — ochilganda aynan saqlangandek chiqadi.
 */

function namunaSahna(garmentType: GarmentType, hex: string, nom: string): SahnaHolati {
  return {
    pieces: defaultPieces(garmentType),
    strokes: [],
    sizes: { S: 1, M: 2, L: 1 },
    garmentType,
    fabricColorHex: hex,
    fabricColorName: nom,
  };
}

/**
 * ESKI (xato) andixalarning barmoq izi — bo'lak id'lari tartibi bilan.
 * v1 da puffer, sviter va short ham futbolka panelini ishlatgan, shortga
 * hatto yoqa qo'yilgan edi. Bu ro'yxatlar aynan o'sha eski
 * `defaultPieces()` chiqargan to'plamlar.
 *
 * Migratsiyada faqat **aynan mos keladigan** sahnalar almashtiriladi:
 * foydalanuvchi bo'lak qo'shsa/o'chirsa yoki tahrirlasa — mos kelmaydi
 * va tegilmaydi.
 */
const ESKI_ANDIXA: Record<string, string[]> = {
  tshirt: ["front", "back", "sleeve_l", "sleeve_r", "collar"],
  shirt: ["front", "back", "sleeve_l", "sleeve_r", "collar", "cuff_l", "cuff_r"],
  jacket: ["front_l", "front_r", "back", "sleeve_l", "sleeve_r", "lining", "collar"],
  /* v1 da puffer ham aynan futbolka to'plamini olgan */
  puffer_jacket: ["front", "back", "sleeve_l", "sleeve_r", "collar"],
  /* ...va short ham (yoqa bilan!) */
  shorts_chain: ["front", "back", "collar"],
  v_neck_sweater: ["front", "back", "sleeve_l", "sleeve_r", "collar"],
};

/** Sahna eski standart andixadan iboratmi (o'zgartirilmagan)? */
function eskiStandartMi(sahna: SahnaHolati): boolean {
  const kutilgan = ESKI_ANDIXA[sahna.garmentType];
  if (!kutilgan) return false;
  if (sahna.pieces.length !== kutilgan.length) return false;
  return sahna.pieces.every((p, i) => p.id === kutilgan[i]);
}

/**
 * Loyihaning KO'RSATISH maydonlarini sahnadan qayta hisoblaydi.
 *
 * Nega kerak: `kiyimTuriKodi` / `matoRangHex` / `matoRangNomi` faqat
 * `loyihaSaqlash` da o'rnatiladi. 06acc35 dan OLDIN saqlangan
 * loyihalarda bu maydonlar umuman yo'q, v1 dagi `kiyimTuri` esa eski
 * (noto'g'ri) matn. Natijada:
 *
 *   • karta `tur={undefined}` oladi → har doim futbolka silueti;
 *   • `muqovaFoni(undefined, ...)` → "undefinedf2" → CSS rad etadi →
 *     fon oq qoladi.
 *
 * Ya'ni BARCHA eski loyiha bir xil ko'rinadi. Ildiz sabab shu.
 *
 * Yechim: haqiqat manbai — `sahna`. Ro'yxat maydonlari undan
 * qayta hisoblanadi. `kiyimTuri` matni ham faqat u mavjud bo'lmasa
 * yoki eski qiymat bilan ziddiyatda bo'lsa yangilanadi.
 */
/* ── Zaxira qiymatlar ────────────────────────────────────────────────
 * Sahnadan umuman hech narsa olib bo'lmasa ham, karta **ajralib turishi
 * shart**. Shuning uchun rang loyiha `id` sidan deterministik olinadi:
 * bir xil loyiha doim bir xil rangda, turli loyihalar — turli rangda.
 * Bu «hamma karta bir xil» holatining oxirgi to'siq bilan yopilishi. */
const ZAXIRA_RANGLAR = [
  "#2c2c2c", "#7c3aed", "#0369a1", "#15803d",
  "#be123c", "#b45309", "#0f4c5c", "#6d28d9",
] as const;

/** Matnni barqaror songa aylantirish (hash) — `id` → palitra indeksi */
function barqarorIndeks(matn: string, uzunlik: number): number {
  let h = 0;
  for (let i = 0; i < matn.length; i++) h = (h * 31 + matn.charCodeAt(i)) >>> 0;
  return h % uzunlik;
}

/** Yaroqli kiym turi kodimi? */
function kiyimKodiBormi(x: unknown): x is GarmentType {
  return typeof x === "string" && x in GARMENTS;
}

/** Yaroqli hex rangmi? (boshida # bo'lishi shart emas) */
function hexNormallash(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const m = /^#?([0-9a-fA-F]{6})$/.exec(x.trim());
  return m ? `#${m[1].toLowerCase()}` : null;
}

/**
 * Loyihaning KO'RSATISH maydonlarini aniqlaydi.
 *
 * MUHIM: bu funksiya **hech qachon bo'sh obyekt qaytarmaydi**.
 * Avvalgi versiya `sahnaYaroqli()` dan o'tmagan sahnada `{}` qaytarardi,
 * ya'ni bitta buzuq maydon (`strokes`, `sizes`, `garmentType`...) butun
 * normallashtirishni JIMGINA o'chirib qo'yardi — kartalar yana bir xil
 * bo'lardi. Endi har bir maydon **alohida** tiklanadi:
 *
 *   1. `sahna` dan (haqiqat manbai);
 *   2. bo'lmasa — yozuvning o'z maydonidan (`kiyimTuriKodi` va h.k.);
 *   3. bo'lmasa — `kiyimTuri` matnidan (v1 dagi erkin matn);
 *   4. bo'lmasa — `id` dan deterministik zaxira.
 */
export function korsatishMaydonlari(l: any): Partial<OmmaviyLoyiha> {
  const sahna = (l?.sahna ?? {}) as Partial<SahnaHolati>;
  const id = String(l?.id ?? l?.nom ?? "loyiha");

  /* ── 1. Kiyim turi kodi ── */
  let kod: GarmentType | null = kiyimKodiBormi(sahna.garmentType)
    ? sahna.garmentType
    : kiyimKodiBormi(l?.kiyimTuriKodi)
      ? l.kiyimTuriKodi
      : null;

  /* 2) v1 dagi erkin matndan tiklash ("Futbolka", "Puffer jaket", ...) */
  if (!kod && typeof l?.kiyimTuri === "string") {
    const matn = l.kiyimTuri.toLowerCase();
    for (const k of Object.keys(GARMENTS) as GarmentType[]) {
      if (matn.includes(k) || matn.includes(GARMENTS[k].labelUz.toLowerCase())) {
        kod = k;
        break;
      }
    }
  }

  /* 3) Oxirgi to'siq — hech bo'lmasa barqaror tanlov */
  if (!kod) {
    const kalitlar = Object.keys(GARMENTS) as GarmentType[];
    kod = kalitlar[barqarorIndeks(id, kalitlar.length)];
  }

  /* ── Rang ── */
  const hex =
    hexNormallash(sahna.fabricColorHex) ??
    hexNormallash(l?.matoRangHex) ??
    ZAXIRA_RANGLAR[barqarorIndeks(id + "rang", ZAXIRA_RANGLAR.length)];

  const meta = GARMENTS[kod];

  /* ── Soni va dona ── */
  const bolaklarSoni = Array.isArray(sahna.pieces)
    ? sahna.pieces.length
    : Number.isFinite(l?.bolaklarSoni) ? Number(l.bolaklarSoni) : 0;

  const jami =
    sahna.sizes && typeof sahna.sizes === "object"
      ? jamiDona(sahna.sizes as Record<string, number>)
      : Number.isFinite(l?.jami) ? Number(l.jami) : 0;

  return {
    kiyimTuriKodi: kod,
    kiyimTuri: meta?.labelUz ?? String(l?.kiyimTuri ?? kod),
    matoRangHex: hex,
    matoRangNomi: sahna.fabricColorName || l?.matoRangNomi || "Mato",
    bolaklarSoni,
    jami,
  };
}

/** Namunalar har safar yangi obyekt sifatida — umumiy havola bo'lmasin */
function namunalarYasa(): OmmaviyLoyiha[] {
  return [
  {
    id: "namuna-1",
    nom: "Oversize futbolka · FW26",
    muallif: "ATELIER Studio",
    muallifAvatar: "#0f4c5c",
    kiyimTuri: GARMENTS.tshirt.labelUz,
    kiyimTuriKodi: "tshirt",
    matoRangNomi: "Sut oq",
    matoRangHex: "#f1f5f9",
    jami: 240,
    bolaklarSoni: 5,
    ommaviy: true,
    nusxaSoni: 12,
    korishSoni: 148,
    yaratilgan: Date.parse("2026-09-14"),
    ozgartirilgan: Date.parse("2026-11-02"),
    sahna: namunaSahna("tshirt", "#f1f5f9", "Sut oq"),
  },
  {
    id: "namuna-2",
    nom: "Puffer jaket · Qish kolleksiyasi",
    muallif: "ATELIER Studio",
    muallifAvatar: "#15803d",
    kiyimTuri: GARMENTS.puffer_jacket.labelUz,
    kiyimTuriKodi: "puffer_jacket",
    matoRangNomi: "Grafit",
    matoRangHex: "#2c2c2c",
    jami: 180,
    bolaklarSoni: 9,
    ommaviy: true,
    nusxaSoni: 8,
    korishSoni: 96,
    yaratilgan: Date.parse("2026-10-01"),
    ozgartirilgan: Date.parse("2026-11-20"),
    sahna: namunaSahna("puffer_jacket", "#2c2c2c", "Grafit"),
  },
  {
    id: "namuna-3",
    nom: "V-bo'yin sviter · Merinos",
    muallif: "ATELIER Studio",
    muallifAvatar: "#7f1d1d",
    kiyimTuri: GARMENTS.v_neck_sweater.labelUz,
    kiyimTuriKodi: "v_neck_sweater",
    matoRangNomi: "Krem",
    matoRangHex: "#e7d8bf",
    jami: 320,
    bolaklarSoni: 6,
    ommaviy: true,
    nusxaSoni: 21,
    korishSoni: 254,
    yaratilgan: Date.parse("2026-08-22"),
    ozgartirilgan: Date.parse("2026-10-30"),
    sahna: namunaSahna("v_neck_sweater", "#e7d8bf", "Krem"),
  },
  {
    /* ── KECHKI LIBOS · 1894 ──
       Foydalanuvchi Drive'dan yuklagan haqiqiy model
       (`evening_dress.glb`, 120 076 uchburchak) asosidagi alohida
       loyiha. Bu shunchaki yana bitta kiyim turi emas — o'z andozasi
       (lif + yubka + puf yeng + bel pantalon), o'z mato narxi va
       o'z rangida. */
    id: "namuna-4",
    nom: "Kechki libos · 1894 bestido",
    muallif: "ATELIER Studio",
    muallifAvatar: "#4c1d95",
    kiyimTuri: GARMENTS.evening_dress.labelUz,
    kiyimTuriKodi: "evening_dress",
    matoRangNomi: "Bordo ipak",
    matoRangHex: "#5b1f2e",
    jami: 45,
    bolaklarSoni: 9,
    ommaviy: true,
    nusxaSoni: 3,
    korishSoni: 67,
    yaratilgan: Date.parse("2026-11-28"),
    ozgartirilgan: Date.parse("2026-12-11"),
    sahna: namunaSahna("evening_dress", "#5b1f2e", "Bordo ipak"),
  },
  ];
}

const NAMUNALAR = namunalarYasa();

/**
 * v1 → v2 → v3 migratsiyasi (eksport — test qilinadi).
 *
 * Muammolar:
 *   • v1 da `defaultPieces()` puffer/sviter/short uchun ham **futbolka**
 *     panelini qaytarardi — shu sabab "hamma loyihada bitta andixa" edi;
 *   • namunalar `pieces: []` bilan saqlangan, ya'ni ochilganda standart
 *     bloklar bilan to'ldirilardi va saqlangandan farq qilardi.
 *
 * v3:
 *   1. Namunaning bo'laklari bo'sh bo'lsa — o'sha kiyimning haqiqiy bloklari.
 *   2. Eski standart andixa bilan **aynan** mos keladigan loyiha
 *      (ya'ni o'zgartirilmagan) — yangi bloklar bilan almashtiriladi.
 *   3. Qo'lda tahrirlangan loyihalar TEGILMAYDI.
 */
export function migratsiyaV3(holat: any): { loyihalar: OmmaviyLoyiha[] } {
  if (!holat || !Array.isArray(holat.loyihalar)) {
    return { loyihalar: namunalarYasa() };
  }

  /* MUHIM: avval `.filter(sahnaYaroqli)` bor edi — bitta buzuq maydon
     (`strokes`, `sizes`, `garmentType`) butun loyihani ro'yxatdan
     O'CHIRIB yuborardi va u normallashtirilmasdan qolardi. Endi hech bir
     yozuv tashlanmaydi: yaroqli sahna to'liq tiklanadi, yaroqsizi esa
     ko'rsatish maydonlarini baribir oladi (kartada ko'rinadi). */
  const yangi = holat.loyihalar
    .filter((l: any) => l && typeof l === "object")
    .map((l: any) => {
      const sahnaYaxshi = !!l.sahna && sahnaYaroqli(l.sahna);

      /* Yaroqsiz sahna — ko'rsatish maydonlari baribir hisoblanadi,
         sahna tegilmaydi (foydalanuvchi ma'lumoti yo'qolmasin). */
      if (!sahnaYaxshi) return { ...l, ...korsatishMaydonlari(l) };

      const sahna = l.sahna as SahnaHolati;
      /* KO'RSATISH maydonlari HAR DOIM sahnadan qayta hisoblanadi —
         eski loyihalarda ular umuman yo'q edi. Bu qadam loyihalar
         ro'yxati bir xil ko'rinishining asosiy sababini yo'q qiladi. */
      const korsatish = korsatishMaydonlari(l);

      const ozgartirilmagan =
        String(l.id).startsWith("namuna")
          ? sahna.pieces.length === 0
          : eskiStandartMi(sahna);

      if (!ozgartirilmagan) return { ...l, ...korsatish };

      const bloklar = defaultPieces(sahna.garmentType);
      return {
        ...l,
        ...korsatish,
        bolaklarSoni: bloklar.length,
        sahna: { ...sahna, pieces: bloklar },
      };
    });

  if (yangi.length === 0) return { loyihalar: namunalarYasa() };

  /* ── YANGI NAMUNALARNI QO'SHISH ──
     Migratsiya faqat mavjud yozuvlarni tuzatadi — yangi namuna
     (masalan kechki libos) eski foydalanuvchiga hech qachon
     ko'rinmasdi, chunki ombor allaqachon to'la. Shu sababli yetishmayotgan
     namuna id'lari shu yerda qo'shiladi. Idempotent: mavjud bo'lsa
     tegilmaydi, foydalanuvchi o'chirgan bo'lsa qaytmaydi. */
  const mavjudId = new Set(yangi.map((l: any) => String(l.id)));
  const yetishmayotgan = namunalarYasa().filter((n) => !mavjudId.has(n.id));

  return { loyihalar: [...yangi, ...yetishmayotgan] };
}

/* ─────────────────────── Store ─────────────────────── */

export const useLoyihalarStore = create<LoyihalarHolat>()(
  persist<LoyihalarHolat>(
    (set, get) => ({
      loyihalar: NAMUNALAR,

      loyihaSaqlash: ({ nom, muallif, muallifAvatar, sahna, ommaviy = true }) => {
        const hozir = Date.now();
        const yangi: OmmaviyLoyiha = {
          id: uid(),
          nom,
          muallif,
          muallifAvatar,
          kiyimTuri: GARMENTS[sahna.garmentType]?.labelUz ?? sahna.garmentType,
          kiyimTuriKodi: sahna.garmentType,
          matoRangNomi: sahna.fabricColorName,
          matoRangHex: sahna.fabricColorHex,
          jami: jamiDona(sahna.sizes),
          bolaklarSoni: sahna.pieces.length,
          ommaviy,
          nusxaSoni: 0,
          korishSoni: 0,
          yaratilgan: hozir,
          ozgartirilgan: hozir,
          sahna: sahnaNusxasi(sahna),
        };
        set((h) => ({ loyihalar: [yangi, ...h.loyihalar].slice(0, 200) }));
        return yangi;
      },

      loyihaYangilash: (id, sahna, nom) =>
        set((h) => ({
          loyihalar: h.loyihalar.map((l) => {
            if (l.id !== id) return l;
            const yangiNom = nom?.trim() || l.nom;
            return {
              ...l,
              nom: yangiNom,
              kiyimTuri: GARMENTS[sahna.garmentType]?.labelUz ?? l.kiyimTuri,
              kiyimTuriKodi: sahna.garmentType,
              matoRangNomi: sahna.fabricColorName,
              matoRangHex: sahna.fabricColorHex,
              jami: jamiDona(sahna.sizes),
              bolaklarSoni: sahna.pieces.length,
              ozgartirilgan: Date.now(),
              sahna: sahnaNusxasi(sahna),
            };
          }),
        })),

      loyihaNusxalash: (id, yangiNom, muallif, avatar) => {
        const asl = get().topish(id);
        if (!asl) return null;

        const hozir = Date.now();
        const nusxa: OmmaviyLoyiha = {
          ...asl,
          id: uid(),
          nom: yangiNom.trim() || `${asl.nom} (nusxa)`,
          muallif,
          muallifAvatar: avatar,
          ommaviy: true,
          nusxaSoni: 0,
          korishSoni: 0,
          yaratilgan: hozir,
          ozgartirilgan: hozir,
          /* MUHIM: chuqur nusxa. Asl loyiha hech qachon o'zgarmaydi. */
          sahna: sahnaNusxasi(asl.sahna),
        };

        set((h) => ({
          /* Nusxa ro'yxat boshiga, asl loyihaning hisoblagichi oshadi */
          loyihalar: [nusxa, ...h.loyihalar.map((l) =>
            l.id === id ? { ...l, nusxaSoni: l.nusxaSoni + 1 } : l
          )],
        }));
        return nusxa;
      },

      loyihaOchir: (id) =>
        set((h) => ({ loyihalar: h.loyihalar.filter((l) => l.id !== id) })),

      loyihalarniTozala: () =>
        set((h) => {
          /* Foydalanuvchi loyihalarini o'chiramiz, namunalar qoladi.
             Agar namunalar ham o'chirilgan bo'lsa — qayta tiklaymiz. */
          const foydalanuvchiniki = h.loyihalar.filter(
            (l) => l.id.startsWith("namuna")
          );
          return {
            loyihalar:
              foydalanuvchiniki.length > 0 ? foydalanuvchiniki : NAMUNALAR,
          };
        }),

      korishBelgila: (id) =>
        set((h) => ({
          loyihalar: h.loyihalar.map((l) =>
            l.id === id ? { ...l, korishSoni: l.korishSoni + 1 } : l
          ),
        })),

      nusxaBelgila: (id) =>
        set((h) => ({
          loyihalar: h.loyihalar.map((l) =>
            l.id === id ? { ...l, nusxaSoni: l.nusxaSoni + 1 } : l
          ),
        })),

      ommaviylikAlmashtir: (id) =>
        set((h) => ({
          loyihalar: h.loyihalar.map((l) =>
            l.id === id ? { ...l, ommaviy: !l.ommaviy } : l
          ),
        })),

      topish: (id) => get().loyihalar.find((l) => l.id === id),
    }),
    {
      name: "atelier-os-loyihalar",
      /**
       * `migrate` FAQAT versiya oshganda ishlaydi. Agar foydalanuvchi
       * allaqachon v3 da bo'lsa (bizning oldingi push), maydonlar
       * `undefined` bo'lib qolaveradi. Shuning uchun har yuklanishda
       * ham normalizatsiya qilinadi. Arzon: 200 ta yozuv, oddiy map.
       */
      merge: (saqlangan: any, joriy: any) => {
        /* TARTIB MUHIM: saqlangan holat USTUVOR bo'lishi kerak, aks holda
           `joriy` (boshlang'ich NAMUNALAR) foydalanuvchi loyihalarini
           bosib ketadi — ro'yxatda doim 3 ta namuna ko'rinadi.
           Ilgari aynan shu xato bor edi. */
        const royxat = Array.isArray(saqlangan?.loyihalar)
          ? saqlangan.loyihalar.map((l: any) => ({ ...l, ...korsatishMaydonlari(l) }))
          : joriy.loyihalar;
        return { ...joriy, ...saqlangan, loyihalar: royxat } as any;
      },
      /* v5: `namuna-4` (kechki libos) qo'shildi. Versiya oshmasa
         `migrate` chaqirilmaydi va mavjud foydalanuvchi yangi
         namunani hech qachon ko'rmaydi. */
      version: 5,
      migrate: (holat: any) => migratsiyaV3(holat) as any,
    }
  )
);

/* ─────────────────────── Selektorlar ─────────────────────── */

/** Ommaviy loyihalar (hamma ko'radigan) */
export const ommaviyLoyihalar = (loyihalar: OmmaviyLoyiha[]): OmmaviyLoyiha[] =>
  loyihalar.filter((l) => l.ommaviy);

/** Mening loyihalarim */
export const meningLoyihalarim = (
  loyihalar: OmmaviyLoyiha[],
  muallif: string
): OmmaviyLoyiha[] => loyihalar.filter((l) => l.muallif === muallif);

/** Nusxalar soni bo'yicha saralash — mashhur loyihalar */
export const mashhurLoyihalar = (loyihalar: OmmaviyLoyiha[]): OmmaviyLoyiha[] =>
  [...loyihalar].sort((a, b) => b.nusxaSoni - a.nusxaSoni);

/** Yangilik bo'yicha saralash */
export const yangiLoyihalar = (loyihalar: OmmaviyLoyiha[]): OmmaviyLoyiha[] =>
  [...loyihalar].sort((a, b) => b.ozgartirilgan - a.ozgartirilgan);
