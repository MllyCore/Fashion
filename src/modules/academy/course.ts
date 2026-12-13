/**
 * ATELIER.OS — Akademiya kurs dasturi
 * =====================================
 * 15 ta real amaliy mavzu, 4 bosqichga bo'lingan.
 * Har biri: nazariya (3 bo'lim) + test savoli.
 */

import type { CourseModule } from '../../shared/types.ts';

export interface BosqichMeta {
  id: number;
  nom: string;
  izoh: string;
  modulIdlar: string[];
}

export const BOSQICHLAR: BosqichMeta[] = [
  { id: 1, nom: "Asoslar", izoh: "Material, o'lchov va lekalo", modulIdlar: ["m01", "m02", "m03", "m04"] },
  { id: 2, nom: "CAD", izoh: "Nuqta, chok va gradatsiya", modulIdlar: ["m05", "m06", "m07", "m08", "m09"] },
  { id: 3, nom: "3D", izoh: "Manequin, fitting, simulyatsiya", modulIdlar: ["m10", "m11", "m12", "m13"] },
  { id: 4, nom: "Ishlab chiqarish", izoh: "Marker, sifat va texnik paket", modulIdlar: ["m14", "m15"] },
];

export const MODULLAR: CourseModule[] = [
  /* ═══════════ BOSQICH 1 — ASOSLAR ═══════════ */
  {
    id: "m01",
    title: "Textile Fibers & Materials",
    titleUz: "To'qimachilik tolalari va materiallar",
    durationMin: 14,
    xpReward: 40,
    content: [
      "Barcha matolar ikki guruhga bo'linadi: tabiiy (paxta, zig'ir, jun, ipak) va kimyoviy (viskoza, poliester, elastan). Har bir tolaning o'z xususiyati bor — nafas olish, cho'zilish, issiqlik saqlash.",
      "Paxta — eng ko'p ishlatiladigan tabiiy tola. Yumshoq, nafas oladi, lekin tez g'ijimlanadi. Zig'ir undan ham salqinroq, ammo qattiqroq. Jun issiq tutadi, ipak esa yupqa va porloq.",
      "Aralash matolar (masalan 95% paxta + 5% elastan) ikki tola afzalligini birlashtiradi: paxta nafas oladi, elastan esa kiyimni tanaga moslashtiradi. Texnik paketda tarkib foizi albatta ko'rsatiladi.",
    ],
    quiz: {
      question: "Qaysi tola tabiiy hisoblanadi?",
      options: ["Poliester", "Elastan", "Zig'ir", "Neylon"],
      correctIndex: 2,
    },
  },
  {
    id: "m02",
    title: "Fabric Weave & GSM",
    titleUz: "Mato to'qilishi va GSM",
    durationMin: 12,
    xpReward: 40,
    content: [
      "To'qilish usuli matoning tashqi ko'rinishi va xususiyatini belgilaydi. Uch asosiy tur: polotno (plain), sarja (twill) va atlas (satin). Jinsi — klassik sarja namunasi.",
      "Trikotaj (knit) to'qimachilikdan farq qiladi: ip ilmoqlar orqali bog'lanadi, shuning uchun mato cho'ziladi. Futbolkalar va ko'ylaklar asosan trikotajdan tikiladi.",
      "GSM (gram per square meter) — bir kvadrat metr matoning og'irligi. Yupqa ko'ylak matosi 120–160 GSM, futbolka 160–220 GSM, kurtka 280+ GSM. GSM mato sarfi va tannarxga bevosita ta'sir qiladi.",
    ],
    quiz: {
      question: "Jinsi mato qaysi to'qilish usulida ishlanadi?",
      options: ["Polotno (plain)", "Sarja (twill)", "Atlas (satin)", "Trikotaj (knit)"],
      correctIndex: 1,
    },
  },
  {
    id: "m03",
    title: "Body Measurements & Sizing",
    titleUz: "Tana o'lchovlari va razmer tizimi",
    durationMin: 16,
    xpReward: 50,
    content: [
      "Kiyimni to'g'ri chiqarish uchun avval tanani o'lchash kerak: ko'krak, bel, bo'ksa aylanasi, yelka kengligi, yeng uzunligi va tana bo'yi. Har bir o'lchov lentasi tanaga yopishib, lekin siqmasdan olinadi.",
      "Razmer tizimi: XS, S, M, L, XL, XXL. Har bir razmer orasidagi farq odatda ko'krakda 4–5 sm, belda 3–4 sm. Bu farq — gradatsiya qadami deb ataladi.",
      "O'lchovlar asosida razmer jadvali tuziladi. Ishlab chiqarishda har bir razmer uchun alohida lekalo gradatsiya qilinadi — bu keyingi bosqichlarda o'rganiladi.",
    ],
    quiz: {
      question: "Ikki qo'shni razmer orasidagi ko'krak o'lchovi farqi odatda qancha?",
      options: ["1–2 sm", "4–5 sm", "8–10 sm", "12 sm"],
      correctIndex: 1,
    },
  },
  {
    id: "m04",
    title: "Pattern Anatomy",
    titleUz: "Lekalo anatomiyasi",
    durationMin: 18,
    xpReward: 50,
    content: [
      "Lekalo — kiyim bo'lagining yassi shakli. U yopiq kontur (silhouette chizig'i), ichki belgilar (notch, dart) va matn bloklaridan (nom, razmer, dona soni, ip yo'nalishi) iborat.",
      "Har bir bo'lakda quyidagilar bo'lishi shart: nom (masalan «Old panel»), razmer, dona soni (masalan «2 dona»), ip yo'nalishi (grainline), va chok paylayi.",
      "Old panel va orqa panel — asosiy ikkita bo'lak. Yeng, yoqa, manjet, etak va cho'ntaklar qo'shimcha. Oddiy futbolkada 5 ta bo'lak, jaketda 10+ bo'lishi mumkin.",
    ],
    quiz: {
      question: "Lekalo bo'lagida albatta bo'lishi shart bo'lmagan element qaysi?",
      options: ["Nom", "Razmer", "Ip yo'nalishi", "Mato narxi"],
      correctIndex: 3,
    },
  },

  /* ═══════════ BOSQICH 2 — CAD ═══════════ */
  {
    id: "m05",
    title: "Anchors & Bezier Curves",
    titleUz: "Nuqtalar va Bezier egri chiziqlari",
    durationMin: 20,
    xpReward: 60,
    content: [
      "Anchor (nuqta) — chiziqni boshqaradigan tugun. To'g'ri chiziq uchun yetarli, lekin egri kontur uchun Bezier nazorat nuqtalari kerak. Har bir anchor ikki nazoratchiga ega: kirish (cpIn) va chiqish (cpOut).",
      "Nazoratchi uzunligi — egri chiziq qanchalik «burilishini» belgilaydi: qisqa nazoratchi = o'tkir burchak, uzun = yumshoq yoy. Burchakda nazoratchilar nolga tushadi.",
      "Sanoat dasturlarida (Lectra, Gerber, Illustrator) pen tool shu tamoyilda ishlaydi: birinchi click nuqta, click+drag esa egri chiziq hosil qiladi. Kontur yopilib, maydon hisoblangach — bo'lak tayyor.",
    ],
    quiz: {
      question: "Bezier egri chizig'ida nazorat nuqtasi (handle) nima qiladi?",
      options: ["Nuqtani o'chiradi", "Egri chiziq yo'nalishini boshqaradi", "Rangni o'zgartiradi", "Razmer qo'shadi"],
      correctIndex: 1,
    },
  },
  {
    id: "m06",
    title: "Seam Allowance & Hem",
    titleUz: "Chok paylayi va etak",
    durationMin: 15,
    xpReward: 50,
    content: [
      "Chok paylayi — lekalo konturidan tashqariga qo'shiladigan ortiqcha mato. Tikuvchi shu chetda chok tikadi, ichidagi chiziqqa rioya qiladi. Odatiy qiymat: 10 mm.",
      "Har bir qirra uchun paylayi farq qiladi. Yelka choki 8–10 mm, yon chok 12–15 mm, etak 20–30 mm, yeng og'zi 15 mm. Ichki kiyimlarda 6 mm yetadi.",
      "Paylayi kam bo'lsa — chok yoriladi yoki mato chiday olmaydi. Ko'p bo'lsa — mato sarfi oshadi va chiqindi ko'payadi. Shuning uchun balans muhim: 10 mm — universal boshlang'ich qiymat.",
    ],
    quiz: {
      question: "Etak uchun odatiy chok paylayi qancha?",
      options: ["2 mm", "5 mm", "20–30 mm", "100 mm"],
      correctIndex: 2,
    },
  },
  {
    id: "m07",
    title: "Grainline & Nap Direction",
    titleUz: "Ip yo'nalishi va mato yo'nalishi",
    durationMin: 14,
    xpReward: 40,
    content: [
      "Grainline — mato ipining yo'nalishini ko'rsatuvchi belgi. Odatda bo'lak markazida uzun chiziq + strelka bilan chiziladi. Bo'lak shu chiziq bo'ylab matoga joylashtiriladi.",
      "Ip yo'nalishi noto'g'ri bo'lsa, kiyim egri osilib qoladi, yuvilganda shakli buziladi. Shuning uchun sanoatda bu birinchi tekshiriladigan belgi hisoblanadi.",
      "Maxsus holat — bias cut (45°): mato ipga nisbatan qiya kesiladi. Bu usul kiyimga yumshoq to'lqin va cho'zilish beradi, lekin mato sarfi 30–40% oshadi.",
    ],
    quiz: {
      question: "Bias cut qanday burchak bilan kesiladi?",
      options: ["0°", "45°", "90°", "180°"],
      correctIndex: 1,
    },
  },
  {
    id: "m08",
    title: "Notches, Dart & Ease",
    titleUz: "Notch, vitachka va erkinlik",
    durationMin: 16,
    xpReward: 50,
    content: [
      "Notch — ikki bo'lakni to'g'ri ulash uchun kichik belgi. Masalan, yengni qo'l teshigiga tikishda 3–4 notch bir-biriga mos tushishi kerak. Xato moslashsa, yeng burilib qoladi.",
      "Dart (vitachka) — matoni tanaga moslashtiradigan uchburchak chok. Ko'krak, bel va elkada uchraydi. Dart uzunligi va kengligi kiyimning siluetini belgilaydi.",
      "Ease (erkinlik) — tana o'lchovi va kiyim o'lchovi orasidagi farq. Futbolkada 4–8 sm, ko'ylakda 8–12 sm, jaketda 12–20 sm. Erkinlik kam bo'lsa — kiyim tor, ko'p bo'lsa — xaltaga o'xshaydi.",
    ],
    quiz: {
      question: "Yengni qo'l teshigiga to'g'ri ulash uchun qanday belgi ishlatiladi?",
      options: ["Dart", "Notch", "Pleat", "Ruffle"],
      correctIndex: 1,
    },
  },
  {
    id: "m09",
    title: "Grading Rules",
    titleUz: "Razmerlar gradatsiyasi",
    durationMin: 18,
    xpReward: 60,
    content: [
      "Gradatsiya — bitta asosiy lekalodan barcha razmerlarni chiqarish. Har bir anchor ma'lum qoida bo'yicha siljiydi: ko'krak +4 sm, bel +3 sm, uzunlik +1 sm va hokazo.",
      "Gradatsiya ikki usulda: qo'lda (har nuqta ko'chiriladi) yoki avtomatik (tizim qoidalar bo'yicha hisoblaydi). Sanoatda ikkinchisi dominant, chunki 10 razmer uchun 100+ nuqtani qo'lda boshqarish xato keltiradi.",
      "Muhim qoida: notekis gradatsiya — kichik razmerlarda kichik qadam, katta razmerlarda katta qadam. Shunda har bir razmer tanaga to'g'ri mos tushadi.",
    ],
    quiz: {
      question: "Gradatsiya nima?",
      options: ["Matoni kesish", "Bitta lekalodan barcha razmerlarni chiqarish", "Rang tanlash", "Chok tikish"],
      correctIndex: 1,
    },
  },

  /* ═══════════ BOSQICH 3 — 3D ═══════════ */
  {
    id: "m10",
    title: "3D Mannequin & Avatar",
    titleUz: "3D manequin va avatar",
    durationMin: 16,
    xpReward: 50,
    content: [
      "3D manequin — kiyimni tekshirish uchun virtual tana. U standart razmer (masalan M) asosida quriladi: ko'krak, bel, bo'ksa aylanasi va bo'y balandligi aniq raqamlar bilan belgilanadi.",
      "Avatar — bu haqiqiy mijoz o'lchovlaridan tuzilgan shaxsiy manequin. Katta brendlar (masalan Zara) avatar orqali onlayn mos kelishini tekshiradi, bu qaytarishlar sonini 20–30% kamaytiradi.",
      "TexFlow'da manequin silindrik tana + qo'l, oyoq va boshdan iborat. Kiyim bo'laklari shu tanaga UV-mapping orqali «tikiladi» — 2D tekstura 3D yuzaga o'tadi.",
    ],
    quiz: {
      question: "Avatar nima uchun ishlatiladi?",
      options: ["Chizishni tezlashtirish", "Mijoz o'lchovlarida kiyim mosligini tekshirish", "Mato bo'yash", "Razmer o'chirish"],
      correctIndex: 1,
    },
  },
  {
    id: "m11",
    title: "Virtual Fitting & Drape",
    titleUz: "Virtual fitting va mato osilishi",
    durationMin: 20,
    xpReward: 60,
    content: [
      "Virtual fitting — kiyimni 3D manequinda kiyib ko'rish. Tizim lekalo bo'laklarini tana atrofida joylashtiradi, choklarni ulaydi va matoning osilishini simulyatsiya qiladi.",
      "Drape (osilish) matoning og'irligi, cho'zilishi va qattiqligiga bog'liq. Yupqa ipak silliq osiladi, qalin jun esa qattiq turadi. Fitting vaqtida bu farq darhol ko'rinadi.",
      "Muammoni topish: yelka chokida tortish, qo'ltiq ostida ortiqcha mato, belda siqilish. Har bir muammo 2D lekalodagi anchor yoki chok paylayiga qaytib tuzatiladi — bu iterativ jarayon.",
    ],
    quiz: {
      question: "Drape nima?",
      options: ["Chok tikish usuli", "Matoning tanada osilish holati", "Rang turi", "Razmer jadvali"],
      correctIndex: 1,
    },
  },
  {
    id: "m12",
    title: "Fabric Simulation & PBR",
    titleUz: "Mato simulyatsiyasi va PBR materiallar",
    durationMin: 18,
    xpReward: 60,
    content: [
      "Simulyatsiya uchun matoning fizik xususiyatlari kiritiladi: qalinlik, og'irlik (GSM), cho'zilish, egiluvchanlik va ishqalanish. Har bir qiymat yakuniy ko'rinishga ta'sir qiladi.",
      "PBR (Physically Based Rendering) — yorug'lik fizikasi asosidagi render. To'rt asosiy xarita: albedo (rang), normal (burma), roughness (silliqlik), metalness (metall).",
      "Real matoda mikroburlar bo'ladi. Normal map shu burmalarni render vaqtida hosil qiladi — geometriya o'zgarmaydi, lekin yorug'lik notekis tushadi va mato «jonli» ko'rinadi.",
    ],
    quiz: {
      question: "Qaysi xarita mato mikroburlarini ko'rsatadi?",
      options: ["Albedo", "Normal map", "Roughness", "Metalness"],
      correctIndex: 1,
    },
  },
  {
    id: "m13",
    title: "3D to 2D Flattening",
    titleUz: "3D dan 2D lekaloga qaytish",
    durationMin: 15,
    xpReward: 50,
    content: [
      "Ba'zan dizayn 3D da boshlanadi: siz manequinda kiyim shaklini yasaysiz, keyin uni yassi lekaloga aylantirasiz. Bu jarayon flattening (yassilash) deb ataladi.",
      "Flattening vaqtida 3D yuzadagi har bir uchburchak 2D tekislikka proyeksiya qilinadi. Natijada cho'zilish yoki siqilish paydo bo'lishi mumkin — buni tuzatish uchun qo'lda tuzatish kerak.",
      "Bu usul ayniqsa murakkab formalar (drapirovka, assimetriya) uchun foydali: avval ko'rinish, keyin o'lchov. Lekin aniq o'lchov talab qilinsa, 2D dan boshlash afzal.",
    ],
    quiz: {
      question: "Flattening jarayoni nima qiladi?",
      options: ["Rangni o'zgartiradi", "3D formani 2D lekaloga aylantiradi", "Matoni kesadi", "Razmer qo'shadi"],
      correctIndex: 1,
    },
  },

  /* ═══════════ BOSQICH 4 — ISHLAB CHIQARISH ═══════════ */
  {
    id: "m14",
    title: "Marker Making & Nesting",
    titleUz: "Marker tuzish va nesting",
    durationMin: 18,
    xpReward: 60,
    content: [
      "Marker — barcha lekalo bo'laklarini mato eniga optimal joylashtirish sxemasi. Maqsad: mato sarfini minimal qilish, chiqindini kamaytirish.",
      "Nesting — joylashtirish algoritmi. Bo'laklarni aylantirish, ko'chirish va bir-biriga yaqinlashtirish orqali eng zich joylashtirishni topadi. Yaxshi marker samaradorligi 85–92% ni tashkil qiladi.",
      "Chiqindi (waste) ikki turga bo'linadi: qirra chiqindisi (mato enining chetlari) va oraliq chiqindi (bo'laklar orasidagi bo'shliq). Ikkalasini kamaytirish — marker optimallashtirishning asosiy maqsadi.",
    ],
    quiz: {
      question: "Yaxshi marker samaradorligi qancha bo'lishi kerak?",
      options: ["50–60%", "65–75%", "85–92%", "99%"],
      correctIndex: 2,
    },
  },
  {
    id: "m15",
    title: "Tech Pack & Quality Control",
    titleUz: "Texnik paket va sifat nazorati",
    durationMin: 20,
    xpReward: 70,
    content: [
      "Texnik paket (tech pack) — ishlab chiqarish uchun to'liq hujjat: lekalo fayllari, o'lchov jadvali, chok turlari, mato va furnitura ro'yxati, rang kodlari, qadoqlash talablari.",
      "Sifat nazorati (QC) uchta asosiy bosqichda: kiruvchi mato tekshiruvi, ishlab chiqarish jarayonidagi nazorat, va tayyor mahsulot tekshiruvi. Har birida brak qayd etiladi.",
      "Brak turlari: chok nuqsoni, print xatosi, mato teshigi, o'lcham xatosi, rang nomuvofiqligi. Brak darajasi 1% dan oshsa — partiya qayta ko'riladi. Bu ko'rsatkich mijoz qaytarishlarini oldini oladi.",
    ],
    quiz: {
      question: "Tech pack ichida bo'lishi shart bo'lmagan narsa qaysi?",
      options: ["Lekalo fayllari", "O'lchov jadvali", "Chok turlari", "Xodimlar maoshi"],
      correctIndex: 3,
    },
  },
];

/** Bosqich bo'yicha modullar */
export const bosqichModullari = (bosqichId: number): CourseModule[] => {
  const bosqich = BOSQICHLAR.find((b) => b.id === bosqichId);
  if (!bosqich) return [];
  return MODULLAR.filter((m) => bosqich.modulIdlar.includes(m.id));
};

/** Jami XP */
export const JAMI_XP = MODULLAR.reduce((s, m) => s + m.xpReward, 0);
