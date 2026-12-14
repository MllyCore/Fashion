/**
 * ATELIER.OS — Bilim bazasi (agent o'qitiladigan manba)
 * =====================================================
 * AI Yordamchi shu bilimlar bo'yicha TIZIM ICHIDA javob beradi.
 *   · Avval lokal qidiruv (offline, tez, ma'lumot chiqmaydi)
 *   · Keyin Gemini — shu bilimlar qisqartmasi system prompt'ga yoziladi
 *
 * Yangi bilim qo'shish: BILIMLAR massiviga yozuv qo'shing —
 * agent avtomatik o'rganadi (kod o'zgarishi kifoya).
 */

export interface Bilim {
  /** Sarlavha (ko'rsatish uchun) */
  nom: string;
  /** Qidiruv kalit so'zlari */
  kalitlar: string[];
  /** Javob */
  javob: string;
}

export const BILIMLAR: Bilim[] = [
  {
    nom: "ATELIER.OS nima",
    kalitlar: ["atelier", "nima", "tizim", "platforma", "haqida"],
    javob: "ATELIER.OS — kiyim lekalo dizayni va ishlab chiqarishga topshirish platformasi. Studio (lekalo CAD) → ish paketi (preview PDF + cut DXF + ish varaqasi) → Factory Ops (tasdiq → plotter). AI sifatni tekshiradi, hamma narsa xavfsiz.",
  },
  {
    nom: "Ish oqimi",
    kalitlar: ["jarayon", "oqim", "ishlaydi", "bosqich", "natija", "oqimi"],
    javob: "Oqim: 1) Studio'da lekalo chiziladi yoki import qilinadi → 2) AI tahlil sifatni tekshiradi → 3) «Pechatga yuborish» — preview (PDF) + cut (DXF) + job.json → 4) Factory Ops tasdiqlaydi → 5) plotter kesadi.",
  },
  {
    nom: "Pechatga yuborish",
    kalitlar: ["pechat", "yuborish", "jo'natish", "topshirish", "fabrika"],
    javob: "Studioda «Pechatga yuborish» tugmasi — ish paketi (preview PDF, cut DXF, ish varaqasi JSON) ID karta muhri bilan Tikuv/materiallar bo'limiga (Factory Ops) yuboriladi. Har bir ish `designCode + versiya` bilan idempotent.",
  },
  {
    nom: "Preview (majburiy fayl)",
    kalitlar: ["preview", "pdf", "ko'rinish", "oldindan"],
    javob: "Preview — PDF (yoki SVG): ishchilar tekshiradigan yakuniy hujjat. Studiyadagi ko'rinishga AYNAN bir xil (WYSIWYG): ranglar, setka, chok paylayi, notchlar, yorliqlar — vektor formatda, aniq mm da.",
  },
  {
    nom: "Cut / kesish fayli",
    kalitlar: ["cut", "dxf", "kesish", "plotter", "marker", "hpgl", "plt"],
    javob: "Cut — DXF R12: lekalo bo'laklari aniq o'lchamda (mm), notch + chok paylayi chiziqlari bilan. Qatlamlar: CUT (kontur) · SEAM (chok) · NOTCH · TEXT. Har marker uchun bitta fayl. Plotter HPGL/PLT ham oladi. PDF'dan cut yasab BO'LMAYDI — geometriya kerak.",
  },
  {
    nom: "Ish varaqasi (job sheet)",
    kalitlar: ["job", "varaqa", "ish", "json", "shartnoma"],
    javob: "Ish varaqasi — JSON: designCode, name, version, designer (ID karta), garmentType, sizes, fabric, consumption, marker, notes, files. Tuzilma shartnoma bo'yicha qat'iy — ortiqcha maydon rad etiladi.",
  },
  {
    nom: "ID karta",
    kalitlar: ["id", "karta", "identifikatsiya", "dizayner", "kim"],
    javob: "Har bir dizaynerning ID kartasi bor (ATL-DES-XXXX). Har bir yuborish shu karta bilan muhrlanadi — job sheet `designer` maydonida va X-Designer-Id sarlavhasida. Texnolog kim yuborganini ko'radi.",
  },
  {
    nom: "AI tahlil (sifat)",
    kalitlar: ["ai", "tahlil", "sifat", "ball", "tekshirish"],
    javob: "AI tahlil — ish tayyorligi balli (0–100): chok paylayi bir xilligi, notch qamrovi, yopiq konturlar, razmerlar, chiqindi normasi (8%), geometriyadan sarf, marker uzunligi (bottom-left joylashtirish). Ish varaqasi matnini ham tekshiradi (eslatma ↔ raqamlar).",
  },
  {
    nom: "AI yordamchi (buyruqlar)",
    kalitlar: ["yordamchi", "buyruq", "gapirish", "tabiiy", "til"],
    javob: "AI Yordamchi tabiiy tilda buyruq oladi: «chok paylayini 12 mm qil», «notch qo'sh», «yashir», «nusxa ol», «90° aylantirish». Buyruqlar LOKAL bajariladi — hech qanday tashqi AI'ga yuborilmaydi.",
  },
  {
    nom: "ML bashorat (sarf/tannarx)",
    kalitlar: ["bashorat", "sarf", "tannarx", "ml", "chiqindi", "narx"],
    javob: "ML model geometriyadan sarf (m/dona), chiqindi (%) va tannarxni bashorat qiladi. Fizika-asosidagi kalibrlangan model — ishlab chiqarish tarixi bilan o'qitiladi. Xususiyatlar shaffof ko'rsatiladi.",
  },
  {
    nom: "Xavfsizlik / AI",
    kalitlar: ["xavfsizlik", "maxfiylik", "ma'lumot", "chiqmaydi", "kalit", "token"],
    javob: "Xavfsizlik markaziy qoida: API kalitlar faqat serverda (env) — brauzerda ko'rinmaydi. AI orqali ma'lumot CHIQMAYDI: buyruqlar lokal, savollar avval redaktlanadi (kod/ID/email/telefon olinadi), fayllar umuman yuborilmaydi. Tashqi AI modelga kirish kod darajasida cheklangan. Audit jurnali yuritiladi.",
  },
  {
    nom: "Marker nima",
    kalitlar: ["marker", "nisbat", "joylashtirish", "optimallashtirish"],
    javob: "Marker — barcha bo'laklarning mato rulosidagi joylashuvi (ma'lum razmer nisbati uchun). Bizda bottom-left joylashtirish optimizatori bor: marker uzunligi va mato bandligini hisoblaydi. Ish varaqasida `marker.ratio` (masalan 1:2:3:1:1) va `lengthMeters` ko'rsatiladi.",
  },
  {
    nom: "Chok paylayi va notch",
    kalitlar: ["chok", "paylayi", "notch", "nishon", "tikuv"],
    javob: "Chok paylayi (seam allowance) — kesish chizig'ining tikuv chizig'idan tashqaridagi masofa (mm). Notch — tikuv nishonlari: bo'laklar qaysi joydan ulanishini ko'rsatadi. Ikkalasi ham DXF'da alohida qatlamlarda (SEAM, NOTCH) va preview'da ko'rinadi.",
  },
  {
    nom: "Chiqindi normasi",
    kalitlar: ["chiqindi", "norma", "8", "foiz", "mato"],
    javob: "Ishlab chiqarish normasi: mato chiqindisi 8% dan oshmasligi kerak. AI tahlil har doim tekshiradi — norma oshsa «tuzatish kerak» holati beradi.",
  },
  {
    nom: "Formatlar",
    kalitlar: ["format", "svg", "eps", "ai", "psd", "png", "eps"],
    javob: "Eksport formatlari: PDF (preview) · SVG · DXF + HPGL (cut) · EPS · AI (PDF-asos) · PSD · PNG · JSON (loyiha) · ish varaqasi (job.json). CDR — yopiq format, CorelDRAW'da saqlanadi.",
  },
  {
    nom: "Bulut loyihalar",
    kalitlar: ["bulut", "loyiha", "saqlash", "cloud", "ochish"],
    javob: "Loyihalar bulutda saqlanadi («Loyihani saqlash») — Bosh sahifada ko'rinadi, istalgan qurilmadan ochiladi. Backend ulanmagan bo'lsa — lokal (localStorage) rejim ishlaydi. So'nggi faollik jurnali yuritiladi.",
  },
  {
    nom: "Workspace (ish maydoni)",
    kalitlar: ["workspace", "ish", "maydoni", "qabul", "texnolog"],
    javob: "Workspace — texnolog ishlarini qabul qiladigan joy: ish tafsilotlari, preview/cut majburiylik belgilari, fayllar, ogohlantirishlar, AI audit jurnali. Demo ish yuborish tugmasi bilan to'liq yo'lni sinash mumkin.",
  },
  {
    nom: "Dastur sifatida o'rnatish (PWA)",
    kalitlar: ["o'rnatish", "pwa", "dastur", "mobil", "offline"],
    javob: "ATELIER.OS ni dastur sifatida o'rnatish mumkin (PWA): brauzer menyusidan yoki «Dasturni o'rnatish» tugmasidan. Offline ham ishlaydi (app shell kesh), logotip va ikonkalar o'rnatilgan ilovada ko'rinadi.",
  },
  {
    nom: "Prezentatsiya",
    kalitlar: ["prezentatsiya", "slayd", "hakaton", "demo", "pitch"],
    javob: "Prezentatsiya tayyor: /presentatsiya.html (10 slayd, klaviatura bilan) va PPTX (prezentatsiya/ folderda). 60 soniyalik jonli demo skripti va hakimlar uchun savol-javob HACKATHON.md da.",
  },
  {
    nom: "Testlar va sifat",
    kalitlar: ["test", "sifat", "tekshiruv", "check", "ci"],
    javob: "Kod 250+ avtomatik test bilan qoplangan (11 to'plam): tsc, AI tahlil, DXF/HPGL, PDF parser, import, eksport, API pytest. `npm run check` har pushda ishlaydi. npm audit — 0 zaiflik.",
  },
  {
    nom: "Factory Ops bilan aloqa",
    kalitlar: ["factory", "ops", "server", "api", "aloqa", "tasdiq"],
    javob: "Factory Ops (tikuv/materiallar bo'limi tizimi) bilan server proxy orqali ulanamiz: /api/uzat → POST /api/v1/jobs. Kalit serverda. Javobda ish ID si va holati keladi: yangi → tayyor (tasdiqlangan) → kesishda → bajarildi (yoki rad).",
  },
  {
    nom: "Gemini / AI agent",
    kalitlar: ["gemini", "google", "agent", "javob", "savol", "chat"],
    javob: "AI Yordamchi — tizim agenti: avval shu bilim bazasidan javob beradi (offline), keyin Gemini (Google AI) — lekin matn redaktlanib yuboriladi va u amal bajarmaydi, faqat javob yozadi. Buyruqlar doimo lokal.",
  },
];

/* ═══════════ Lokal qidiruv ═══════════ */

/** Savol bo'yicha eng mos javobni topish (offline) */
export function bilimTop(savol: string, eng = 1): { nom: string; javob: string; ishonch: number }[] {
  const sozlar = savol
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((s) => s.length >= 2);
  if (!sozlar.length) return [];

  const natijalar = BILIMLAR.map((b) => {
    let ball = 0;
    const past = b.kalitlar.join(" ") + " " + b.nom.toLowerCase();
    for (const s of sozlar) {
      if (b.kalitlar.some((k) => k === s)) ball += 3;
      else if (past.includes(s)) ball += 2;
    }
    /* uzunroq mosliklar ko'proq ishonch */
    return { nom: b.nom, javob: b.javob, ball, ishonch: Math.min(1, ball / 6) };
  })
    .filter((n) => n.ball > 0)
    .sort((a, b) => b.ball - a.ball)
    .slice(0, eng);

  return natijalar.map(({ nom, javob, ishonch }) => ({ nom, javob, ishonch: Math.round(ishonch * 100) / 100 }));
}

/** Gemini system prompt uchun qisqartma (server ham shundan foydalanadi) */
export const BILIM_QISQA = `ATELIER.OS — kiyim lekalo dizayni va ishlab chiqarishga topshirish platformasi.
Oqim: Studio (lekalo CAD) → ish paketi (preview PDF + cut DXF + ish varaqasi JSON) → Factory Ops (tasdiq → plotter).
Asosiy tushunchalar: chok paylayi (seam allowance, mm), notch (tikuv nishoni), marker (bo'laklarning mato rulosidagi joylashuvi, nisbat 1:2:3:1:1 kabi), chiqindi normasi 8%.
Fayllar: preview PDF (majburiy, ishchilar tekshiradi), cut DXF R12 (majburiy, aniq mm, CUT/SEAM/NOTCH/TEXT qatlamlari), job.json (ish varaqasi — designCode/name/version/designer/garmentType/sizes/fabric/consumption/marker/notes/files).
ID karta: har dizayner ATL-DES-XXXX bilan yuborishlarini muhrlaydi.
AI: sifat tahlili (ball 0–100), ML sarf/tannarx bashorati, buyruq yordamchisi (lokal), matn savol-javob (Gemini).
Xavfsizlik: API kalitlar serverda, AI orqali maxfiy ma'lumot chiqmaydi (redaktlash), audit jurnali.
Platforma: Bosh sahifa (bulut loyihalar), Workspace (qabul), Akademiya, Profil, PWA (o'rnatiladigan dastur).`;