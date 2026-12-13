/**
 * TexFlow CAD — Sektor Registri
 * ==============================
 * Platforma 5 ta mustaqil sektordan iborat. Har bir sektor alohida jamoa
 * tomonidan ishlab chiqiladi va faqat umumiy store + API qatlami orqali
 * boshqalar bilan bog'lanadi.
 *
 * BIZNING MAS'ULIYAT: 01-Studiya va 02-Akademiya
 * TASHQI JAMOALAR:    03-Sex, 04-QC, 05-Ombor
 *
 * Yangi sektor qo'shish: `CONTRIBUTING.md` ga qarang.
 */

export type SektorId = 1 | 2 | 3 | 4 | 5;

export type SektorHolati = "faol" | "tashqi";

export interface SektorMeta {
  /** Sektor raqami */
  id: SektorId;
  /** Qisqa nom (tab uchun) */
  nom: string;
  /** To'liq nom */
  toliqNom: string;
  /** Mas'ul jamoa */
  jamoa: string;
  /** Holat: biz ishlayapmizmi yoki tashqi jamoa */
  holat: SektorHolati;
  /** Bir jumlali tavsif */
  tavsif: string;
  /** API endpointlar */
  api: string[];
  /** Asosiy vazifalar ro'yxati */
  vazifalar: string[];
  /** Komponent joylashadigan papka */
  papka: string;
}

export const SEKTORLAR: SektorMeta[] = [
  {
    id: 1,
    nom: "Studiya",
    toliqNom: "3D Studio",
    jamoa: "Core UI jamoasi",
    holat: "faol",
    tavsif:
      "Bezier lekalo CAD, real-time 3D manequin, area hisob-kitobi va mato simulyatsiyasi.",
    api: ["POST /api/v1/ml/calculate"],
    vazifalar: [
      "Lekalo bo'laklarini chizish va tahrirlash",
      "2D canvas → 3D texture sinxronizatsiyasi",
      "Mato sarfi va tannarx hisob-kitobi",
      "Razmer matritsasi boshqaruvi",
    ],
    papka: "src/sectors/studio/",
  },
  {
    id: 2,
    nom: "Akademiya",
    toliqNom: "TexFlow Academy",
    jamoa: "Ta'lim jamoasi",
    holat: "faol",
    tavsif:
      "3 modul, testlar, XP tizimi va AI simulyator. 300 XP da sertifikat faollashadi.",
    api: ["POST /api/v1/academy/evaluate"],
    vazifalar: [
      "Modul asosidagi nazariya",
      "Interaktiv testlar va XP",
      "AI Agent simulyatori",
      "Sertifikatlash tizimi",
    ],
    papka: "src/sectors/edtech/",
  },
  {
    id: 3,
    nom: "Sex",
    toliqNom: "Pechat va tikuv sexi",
    jamoa: "Production jamoasi",
    holat: "tashqi",
    tavsif:
      "Har bir partiya uchun QR-kodli karta, bosqich nishoni va boshlash nazorati.",
    api: ["POST /api/v1/batches", "PATCH /api/v1/batches/:id"],
    vazifalar: [
      "QR-kod generatsiyasi",
      "Bosqich stepperi: Yangi → Pechat → Tikuv → QC",
      "Sex navbati ko'rinishi",
      "Partiya tafsiloti",
    ],
    papka: "src/sectors/workshop/",
  },
  {
    id: 4,
    nom: "QC",
    toliqNom: "Sifat nazorati",
    jamoa: "Mobile Ops jamoasi",
    holat: "tashqi",
    tavsif:
      "Mobile-first brak jurnali: partiya tanlash, yirik tugmalar, avtomatik qoldiq ayirish.",
    api: ["POST /api/v1/qc/defects"],
    vazifalar: [
      "Brak turini tanlash (48px+ tugmalar)",
      "Qoldiqdan avtomatik ayirish",
      "Tekshiruvlar jurnali",
      "Planshet uchun optimallashtirish",
    ],
    papka: "src/sectors/qc/",
  },
  {
    id: 5,
    nom: "Ombor",
    toliqNom: "Ombor va eksport",
    jamoa: "Analytics jamoasi",
    holat: "tashqi",
    tavsif:
      "4 ta KPI karta, partiyalar kesimidagi stacked bar grafik va eksport jadvali.",
    api: ["POST /api/v1/warehouse/export"],
    vazifalar: [
      "KPI: tikilgan / brak / eksport / qoldiq",
      "Stacked bar chart (Chart.js)",
      "Eksport jadvali va tugmalari",
      "Real-time qayta hisoblash",
    ],
    papka: "src/sectors/warehouse/",
  },
];

/** Bizning sektorlarimiz (Core UI jamoasi) */
export const BIZNING_SEKTORLAR = SEKTORLAR.filter((s) => s.holat === "faol");

/** Tashqi jamoalar sektorlari */
export const TASHQI_SEKTORLAR = SEKTORLAR.filter((s) => s.holat === "tashqi");

/** ID bo'yicha sektor olish */
export const sektorOlish = (id: SektorId): SektorMeta =>
  SEKTORLAR.find((s) => s.id === id) ?? SEKTORLAR[0];
