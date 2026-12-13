/**
 * ATELIER.OS — Modullar reestri
 * ==============================
 * Har bir modul alohida jamoa tomonidan ishlab chiqiladi.
 *
 * BIZNING MODUL:  studio (AI Studio) — asosiy mahsulot
 * BOSHQA JAMOALAR: academy, profile, dashboard, design-system
 *
 * Barcha modullar ilovada ishlaydi. Har bir modul o'z papkasida mustaqil —
 * egalari registry da ko'rsatilgan.
 */

export type ModulHolati = "bizniki" | "faol" | "reja";

export type ModulId = "studio" | "workspace" | "academy" | "profile" | "dashboard" | "design-system";

export interface ModulMeta {
  id: ModulId;
  nom: string;
  toliqNom: string;
  tavsif: string;
  jamoa: string;
  holat: ModulHolati;
  papka: string;
  /** Modulning asosiy kirish fayli (null = hali yo'q) */
  kirish: string | null;
  /** Nima qilish kerak — tashqi jamoa uchun */
  vazifalar: string[];
  /** Bog'liq API endpointlar */
  api: string[];
}

export const MODULLAR: ModulMeta[] = [
  {
    id: "studio",
    nom: "AI Studio",
    toliqNom: "AI Studio — vektor dizayn muharriri",
    tavsif:
      "Lekalo chizish, mato tanlash, qatlamlar, o'lchov asboblari va real vaqtda 3D fitting.",
    jamoa: "Core Studio jamoasi",
    holat: "bizniki",
    papka: "src/studio/",
    kirish: "src/studio/index.ts",
    vazifalar: [
      "Bezier konturlar va anchor tahrirlash",
      "9 asbob: tanlash, qalam, egri, shakl, o'lchov",
      "Qatlamlar paneli (ko'rish / yashirish / tartib)",
      "3D manequin va mato sinxronizatsiyasi",
      "PNG / SVG eksport",
    ],
    api: ["POST /api/v1/ml/calculate"],
  },
  {
    id: "workspace",
    nom: "Ish maydoni",
    toliqNom: "Workspace — dizayn topshiruvi qabuli",
    tavsif:
      "Dizayn tizimi yuboragan ishlar: preview (PDF) + cut (DXF) + ish varaqasi (JSON) + manba.",
    jamoa: "Core Studio jamoasi",
    holat: "bizniki",
    papka: "src/modules/workspace/",
    kirish: "src/modules/workspace/Workspace.tsx",
    vazifalar: [
      "POST /api/v1/jobs — ish varaqasi va fayllarni qabul qilish (API key bilan)",
      "Preview va cut majburiyligini tekshirish",
      "Ishlar ro'yxati va fayl yuklab olish",
      "Hamkor aloqa ma'lumotlarini saqlash",
    ],
    api: ["POST /api/v1/jobs", "GET /api/v1/jobs", "GET /api/v1/jobs/:id/files/:nom"],
  },
  {
    id: "academy",
    nom: "Akademiya",
    toliqNom: "ATELIER Academy",
    tavsif: "15 real modul, testlar, XP tizimi va sertifikat. AI simulyator.",
    jamoa: "Ta'lim jamoasi",
    holat: "faol",
    papka: "src/modules/academy/",
    kirish: "src/modules/academy/Academy.tsx",
    vazifalar: [
      "Kurs dasturini to'ldirish va yangilash",
      "Video darslar integratsiyasi",
      "Test natijalarini backendga saqlash",
      "Sertifikat PDF generatsiyasi",
      "AI simulyatorni serverga ko'chirish",
    ],
    api: ["POST /api/v1/academy/evaluate"],
  },
  {
    id: "profile",
    nom: "Profil",
    toliqNom: "Foydalanuvchi profili",
    tavsif: "Shaxsiy ma'lumot, ko'nikmalar, tajriba, sertifikatlar va loyihalar.",
    jamoa: "Backend / Platform jamoasi",
    holat: "faol",
    papka: "src/modules/profile/",
    kirish: "src/modules/profile/Profile.tsx",
    vazifalar: [
      "JWT autentifikatsiya va sessiya",
      "Profilni serverga saqlash",
      "Avatar yuklash (S3 / Cloudinary)",
      "Sertifikatlarni tekshirish",
      "Rollar: dizayner / operator / admin",
    ],
    api: ["GET /api/v1/me", "PATCH /api/v1/me", "POST /api/v1/me/avatar"],
  },
  {
    id: "dashboard",
    nom: "Boshqaruv",
    toliqNom: "Boshqaruv paneli",
    tavsif: "KPI, loyihalar, tezkor harakatlar va jamoa statistikasi.",
    jamoa: "Analytics jamoasi",
    holat: "faol",
    papka: "src/modules/dashboard/",
    kirish: "src/modules/dashboard/Dashboard.tsx",
    vazifalar: [
      "Real KPI backenddan olish",
      "Loyihalar ro'yxatini serverdan yuklash",
      "Grafik va trend analitikasi",
      "Jamoa a'zolari va rollar",
      "Eksport hisobotlari",
    ],
    api: ["GET /api/v1/stats", "GET /api/v1/projects"],
  },
  {
    id: "design-system",
    nom: "Dizayn tizimi",
    toliqNom: "Dizayn tizimi kutubxonasi",
    tavsif: "Tokenlar, komponentlar inventari va qo'llanma.",
    jamoa: "Design Systems jamoasi",
    holat: "faol",
    papka: "src/modules/design-system/",
    kirish: "src/modules/design-system/Library.tsx",
    vazifalar: [
      "Tokenlarni Figma bilan sinxronlash",
      "Komponent hujjatlarini kengaytirish",
      "Dark mode variantlari",
      "Storybook integratsiyasi",
      "Accessibility audit",
    ],
    api: [],
  },
];

/** Bizning modullar */
export const BIZNING_MODULLAR = MODULLAR.filter((m) => m.holat === "bizniki");

/** Boshqa jamoalar modullari (hozir faol) */
export const TASHQI_MODULLAR = MODULLAR.filter((m) => m.holat === "faol");

/** ID bo'yicha topish */
export const modulTopish = (id: ModulId): ModulMeta =>
  MODULLAR.find((m) => m.id === id) ?? MODULLAR[0];

/** Holat yorlig'i */
export const HOLAT_NOMI: Record<ModulHolati, string> = {
  bizniki: "Bizning modul",
  faol: "Faol · ishlaydi",
  reja: "Rejada",
};

/** Faol modullar (ilovaga ulangan) */
export const FAOL_MODULLAR = MODULLAR.filter((m) => m.holat !== "reja");
