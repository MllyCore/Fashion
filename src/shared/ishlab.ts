/**
 * ATELIER.OS — Ishlab chiqarish ma'lumot modeli (shared)
 * ======================================================
 *
 * Bu fayl **server bilan frontend o'rtasidagi shartnoma**. Ikkalasi ham
 * shu tiplarni import qiladi, shuning uchun maydon nomlari va holat
 * qiymatlari hech qachon ajralib ketmaydi.
 *
 * NEGA BITTA FAYL: ilgari har modul o'z tipini yozardi va ular
 * mos kelmay qolardi (masalan frontend `qabul qilindi`, server
 * `accepted` kutar edi). Endi bitta manba.
 *
 * ⚠️ BU FAYL SERVERDA HAM ISHLATILADI — React yoki DOM import QILMASIN.
 */

/* ═══════════════════════ ROLLAR ═══════════════════════ */

/**
 * Tizim rollari. Har rol qaysi amalni bajarishi mumkinligi
 * `HARAKATLAR` jadvalida belgilangan — server shu jadval bo'yicha
 * tekshiradi. Profil ichida nom ko'rsatishning o'zi ruxsat emas.
 */
export type Rol =
  | "admin"          // administrator — hamma narsa
  | "konstruktor"    // andoza, gradatsiya, texnik paket
  | "ishlabChiqarish" // partiya, bosqichlar
  | "sifat"          // sifat nazorati, brak
  | "ombor"          // kirim-chiqim, jo'natish
  | "rahbar"         // faqat ko'rish + hisobotlar
  | "koruvchi";      // faqat ko'rish

export const ROLLAR: Rol[] = [
  "admin", "konstruktor", "ishlabChiqarish", "sifat", "ombor", "rahbar", "koruvchi",
];

export const ROL_NOMI: Record<Rol, string> = {
  admin: "Administrator",
  konstruktor: "Konstruktor",
  ishlabChiqarish: "Ishlab chiqarish mas'uli",
  sifat: "Sifat nazoratchisi",
  ombor: "Omborchi",
  rahbar: "Rahbar",
  koruvchi: "Ko'ruvchi",
};

/* ═══════════════════════ HARAKATLAR ═══════════════════════ */

/**
 * Tizimdagi barcha yozuv amallari. Har biri uchun ruxsat etilgan
 * rollar ro'yxati bor — server `ruxsatBormi()` bilan tekshiradi.
 */
export type Harakat =
  | "topshiriq.yaratish"
  | "topshiriq.korish"
  | "topshiriq.holat"
  | "topshiriq.qabul"
  | "topshiriq.rad"
  | "partiya.yaratish"
  | "partiya.tahrir"
  | "partiya.korish"
  | "partiya.bosqich"
  | "sifat.yozish"
  | "ombor.kirim"
  | "ombor.chiqim"
  | "jonatish.yaratish"
  | "hisobot.korish"
  | "foydalanuvchi.boshqar"
  | "bosqichlar.sozlash";

const KORISH: Rol[] = [
  "admin", "konstruktor", "ishlabChiqarish", "sifat", "ombor", "rahbar", "koruvchi",
];

/**
 * Ruxsatlar jadvali — **yagona manba**. Server shu bo'yicha qaror qiladi.
 *
 * Tamoyil: har rol faqat o'z ishiga tegishli yozuvni qiladi.
 * `rahbar` va `koruvchi` hech narsa yozmaydi — faqat ko'radi.
 */
export const HARAKATLAR: Record<Harakat, Rol[]> = {
  "topshiriq.yaratish": ["admin", "konstruktor", "ishlabChiqarish"],
  "topshiriq.korish": KORISH,
  "topshiriq.holat": ["admin", "ishlabChiqarish", "sifat"],
  "topshiriq.qabul": ["admin", "ishlabChiqarish"],
  "topshiriq.rad": ["admin", "ishlabChiqarish"],
  "partiya.yaratish": ["admin", "ishlabChiqarish"],
  "partiya.tahrir": ["admin", "ishlabChiqarish"],
  "partiya.korish": KORISH,
  "partiya.bosqich": ["admin", "ishlabChiqarish", "sifat", "ombor"],
  "sifat.yozish": ["admin", "sifat"],
  "ombor.kirim": ["admin", "ombor"],
  "ombor.chiqim": ["admin", "ombor"],
  "jonatish.yaratish": ["admin", "ombor", "ishlabChiqarish"],
  "hisobot.korish": KORISH,
  "foydalanuvchi.boshqar": ["admin"],
  "bosqichlar.sozlash": ["admin", "ishlabChiqarish"],
};

/** Rol shu harakatni bajara oladimi */
export function ruxsatBormi(rol: Rol | undefined, harakat: Harakat): boolean {
  if (!rol) return false;
  return (HARAKATLAR[harakat] ?? []).includes(rol);
}

/* ═══════════════════════ TOPSHIRIQ ═══════════════════════ */

/**
 * Topshiriq holati.
 *
 *   yangi ──▶ ko'ribChiqildi ──▶ qabulQilindi
 *                        └────▶ radEtildi
 *
 * `radEtildi` dan `yangi` ga qaytish mumkin (qayta ishlash).
 */
export type TopshiriqHolati = "yangi" | "koribChiqildi" | "qabulQilindi" | "radEtildi";

export const TOPSHIRIQ_HOLAT_NOMI: Record<TopshiriqHolati, string> = {
  yangi: "Yangi",
  koribChiqildi: "Ko'rib chiqildi",
  qabulQilindi: "Qabul qilindi",
  radEtildi: "Rad etildi",
};

/** Holatlar orasidagi ruxsat etilgan o'tishlar */
export const TOPSHIRIQ_OTISHLAR: Record<TopshiriqHolati, TopshiriqHolati[]> = {
  yangi: ["koribChiqildi", "radEtildi"],
  koribChiqildi: ["qabulQilindi", "radEtildi", "yangi"],
  qabulQilindi: [],
  radEtildi: ["yangi"],
};

export function otishRuxsat(hali: TopshiriqHolati, keyin: TopshiriqHolati): boolean {
  return (TOPSHIRIQ_OTISHLAR[hali] ?? []).includes(keyin);
}

/** Majburiy fayl turlari — tekshiruv shu bo'yicha */
export type FaylTuri = "dxf" | "pdf" | "json" | "glb" | "png" | "jpg" | "zip" | "csv";

export const MAJBURIY_FAYLLAR: FaylTuri[] = ["dxf", "pdf"];

export interface FaylMeta {
  id: string;
  nom: string;
  /** Kengaytma (nuqtasiz, kichik harf) */
  tur: string;
  hajmBayt: number;
  /** Serverdagi joy (yuklangan bo'lsa) */
  yol?: string;
  yuklanganVaqt: string;
  /** Tekshiruv natijasi */
  tekshirilgan: boolean;
  xato?: string;
}

/**
 * Topshiriq — zavodga yuborilgan andoza paketi.
 */
export interface Topshiriq {
  id: string;
  /** Odam o'qiydigan raqam: ATL-2026-0001 */
  raqam: string;
  holat: TopshiriqHolati;
  /** Kim yaratdi */
  egasiId: string;
  egasiNomi: string;
  /** Mahsulot modeli */
  modelNomi: string;
  modelKodi: string;
  razmerlar: Record<string, number>;
  miqdor: number;
  fayllar: FaylMeta[];
  izoh?: string;

  /* Qaror — kim, qachon, nima sababdan */
  qarorKimId?: string;
  qarorKimNomi?: string;
  qarorVaqt?: string;
  qarorSabab?: string;

  yaratilganVaqt: string;
  yangilanganVaqt: string;
}

/* ═══════════════════════ PARTIYA ═══════════════════════ */

/**
 * Ishlab chiqarish bosqichi — sozlanadigan.
 * Standart qator `STANDART_BOSQICHLAR` da.
 */
export interface BosqichTuri {
  id: string;
  nom: string;
  tartib: number;
  /** Standart bosqichmi (o'chirib bo'lmaydi) */
  majburiy?: boolean;
}

export const STANDART_BOSQICHLAR: BosqichTuri[] = [
  { id: "yangi",        nom: "Yangi",            tartib: 0, majburiy: true },
  { id: "andoza",       nom: "Andoza/tayyorlov", tartib: 1 },
  { id: "bichish",      nom: "Bichish",          tartib: 2 },
  { id: "tikish",       nom: "Tikish",           tartib: 3 },
  { id: "sifat",        nom: "Sifat nazorati",   tartib: 4 },
  { id: "qadoqlash",    nom: "Qadoqlash",        tartib: 5 },
  { id: "jonatildi",    nom: "Jo'natildi",       tartib: 6, majburiy: true },
];

/**
 * Bosqich yozuvi — kim, qachon, qancha vaqt.
 */
export interface BosqichYozuvi {
  bosqichId: string;
  boshlandiVaqt: string;
  tugadiVaqt?: string;
  /** Mas'ul xodim */
  masulId?: string;
  masulNomi?: string;
  /** Kim o'zgartirdi */
  ozgartirganId?: string;
  ozgartirganNomi?: string;
  izoh?: string;
}

export type Ustuvorlik = "past" | "orta" | "yuqori" | "shoshilinch";

export const USTUVORLIK_NOMI: Record<Ustuvorlik, string> = {
  past: "Past", orta: "O'rta", yuqori: "Yuqori", shoshilinch: "Shoshilinch",
};

export interface Partiya {
  id: string;
  /** Partiya raqami — odam o'qiydigan: P-2026-0001 */
  raqam: string;
  /** QR uchun noyob token (ommaviy sahifa shu bilan ochiladi) */
  qrToken: string;
  modelNomi: string;
  modelKodi: string;
  mijoz: string;
  /** Rejalashtirilgan miqdor */
  rejaMiqdor: number;
  /** Haqiqiy ishlab chiqarilgan */
  haqiqiyMiqdor: number;
  /** Mas'ul xodim */
  masulId: string;
  masulNomi: string;
  muddat: string;
  ustuvorlik: Ustuvorlik;
  /** Joriy bosqich */
  joriyBosqichId: string;
  /** Barcha bosqich yozuvlari (tarix) */
  bosqichlar: BosqichYozuvi[];
  /** Bog'liq topshiriq */
  topshiriqId?: string;
  /** Bog'liq andoza/loyiha */
  loyihaId?: string;
  fayllar: FaylMeta[];
  izoh?: string;
  yaratilganVaqt: string;
  yangilanganVaqt: string;
  /** O'chirilgan (arxiv) */
  arxiv?: boolean;
}

/* ═══════════════════════ SIFAT NAZORATI ═══════════════════════ */

export interface SifatTekshiruv {
  id: string;
  partiyaId: string;
  /** Tekshirilgan dona */
  tekshirildi: number;
  /** Yaroqli */
  yaroqli: number;
  /** Brak */
  brak: number;
  /** Qayta ishlashga yuborilgan */
  qaytaIshlash: number;
  /** Brak sababi (erkin matn) */
  brakSababi?: string;
  /** Brak kategoriyasi — hisobot uchun */
  brakTuri?: "tikuv" | "mato" | "o'lchov" | "rang" | "boshqa";
  tekshirganId: string;
  tekshirganNomi: string;
  vaqt: string;
  izoh?: string;
}

export const BRAK_TURI_NOMI: Record<string, string> = {
  tikuv: "Tikuv nuqsoni",
  mato: "Mato nuqsoni",
  "o'lchov": "O'lchov chetga chiqishi",
  rang: "Rang farqi",
  boshqa: "Boshqa",
};

/* ═══════════════════════ OMBOR ═══════════════════════ */

export type OmborHarakati = "kirim" | "chiqim";

export interface OmborYozuvi {
  id: string;
  harakat: OmborHarakati;
  /** Nima: material yoki tayyor mahsulot */
  tur: "material" | "mahsulot";
  nom: string;
  /** O'lchov birligi: m, dona, kg */
  birlik: string;
  miqdor: number;
  ombor: string;
  /** Bog'liq partiya (bo'lsa) */
  partiyaId?: string;
  sabab?: string;
  kimId: string;
  kimNomi: string;
  vaqt: string;
}

/** Qoldiq — yozuvlardan hisoblanadi, alohida saqlanmaydi */
export interface Qoldiq {
  nom: string;
  tur: "material" | "mahsulot";
  birlik: string;
  ombor: string;
  miqdor: number;
}

/* ═══════════════════════ JO'NATISH ═══════════════════════ */

export interface Jonatish {
  id: string;
  partiyaId: string;
  miqdor: number;
  /** Qaytarilgan miqdor */
  qaytarilgan: number;
  manzil: string;
  transport?: string;
  kuzatuvRaqam?: string;
  holat: "tayyorlanmoqda" | "yolda" | "yetkazildi" | "qaytarildi";
  kimId: string;
  kimNomi: string;
  vaqt: string;
  izoh?: string;
}

export const JONATISH_HOLAT_NOMI: Record<Jonatish["holat"], string> = {
  tayyorlanmoqda: "Tayyorlanmoqda",
  yolda: "Yo'lda",
  yetkazildi: "Yetkazildi",
  qaytarildi: "Qaytarildi",
};

/* ═══════════════════════ FOYDALANUVCHI ═══════════════════════ */

export interface Xodim {
  id: string;
  ism: string;
  rol: Rol;
  /** Tashqi identifikator (profil dizaynerId) */
  tashqiId?: string;
  faol: boolean;
  yaratilganVaqt: string;
}

/* ═══════════════════════ AUDIT ═══════════════════════ */

/**
 * Audit jurnali — har muhim o'zgarish.
 * `eski` va `yangi` — o'zgargan maydonlar bo'yicha (to'liq obyekt emas).
 */
export interface AuditYozuvi {
  id: string;
  vaqt: string;
  kimId: string;
  kimNomi: string;
  /** qaysi obyekt: partiya, topshiriq, sifat, ombor, jonatish */
  obyekt: string;
  obyektId: string;
  /** harakat: yaratildi, yangilandi, holat, ochirildi */
  harakat: string;
  /** O'zgargan maydonlar va eski/yangi qiymat */
  ozgarishlar: { maydon: string; eski: unknown; yangi: unknown }[];
  izoh?: string;
}

/* ═══════════════════════ API SHARTNOMASI ═══════════════════════ */

export interface ApiJavob<T> {
  ok: boolean;
  data?: T;
  xato?: string;
  /** Maydon bo'yicha xatolar — formaga ko'rsatish uchun */
  xatolar?: Record<string, string>;
}

/* ═══════════════════════ HISOBOT ═══════════════════════ */

export interface Hisobot {
  /** Faol partiyalar soni */
  faolPartiyalar: number;
  /** Bosqich bo'yicha taqsimot */
  bosqichlar: { bosqichId: string; nom: string; soni: number }[];
  /** Reja va haqiqiy */
  rejaJami: number;
  haqiqiyJami: number;
  /** Muddat o'tgan va tugamagan */
  kechikkan: number;
  /** Sifat */
  tekshirilganJami: number;
  yaroqliJami: number;
  brakJami: number;
  qaytaIshlashJami: number;
  brakFoiz: number;
  /** Ombor qoldig'i */
  qoldiqlar: Qoldiq[];
  /** Jo'natish */
  jonatilganJami: number;
  qolganJami: number;
  qaytarilganJami: number;
}

/* ═══════════════════════ YORDAMCHI ═══════════════════════ */

/** Brak foizi — 0..100 */
export function brakFoizi(tekshirildi: number, brak: number): number {
  if (tekshirildi <= 0) return 0;
  return (brak / tekshirildi) * 100;
}

/** Muddat o'tganmi (bugundan oldin va tugamagan) */
export function kechikkanmi(muddat: string, tugagan: boolean): boolean {
  if (tugagan) return false;
  const m = new Date(muddat).getTime();
  if (!Number.isFinite(m)) return false;
  return m < Date.now();
}

/** Odam o'qiydigan raqam: ATL-2026-0001 */
export function raqamYasash(prefiks: string, tartib: number, yil = new Date().getFullYear()): string {
  return `${prefiks}-${yil}-${String(tartib).padStart(4, "0")}`;
}

/** QR token — taxmin qilib bo'lmaydigan, lekin URL xavfsiz */
export function qrTokenYasash(): string {
  const belgilar = "abcdefghijklmnopqrstuvwxyz0123456789";
  let t = "";
  const baytlar = new Uint8Array(20);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(baytlar);
  } else {
    for (let i = 0; i < baytlar.length; i++) baytlar[i] = Math.floor(Math.random() * 256);
  }
  for (const b of baytlar) t += belgilar[b % belgilar.length];
  return t;
}
