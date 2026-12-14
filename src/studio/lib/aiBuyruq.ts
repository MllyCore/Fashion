/**
 * ATELIER.OS — AI Lekalo Yordamchisi (T1)
 * ========================================
 * Dizayner tabiiy yozadi, yordamchi tushunib bajaradi:
 *   «chok paylayini 12 mm qil» · «notch qo'sh» · «yashir» ·
 *   «nusxa ol» · «old panelni tanla» · «yordam»
 *
 * — Ekspert parser (qoidalar) — offline, tez, xavfsiz.
 * — Lokal LLM ulangan bo'lsa (ai.ts gateway) — murakkab matnlar
 *   uchun chuqurroq tahlil qo'shiladi.
 *
 * XAVFSIZLIK: parser sof kod — hech qanday tashqi so'rov yo'q.
 */

export type NiyatTuri =
  | "chok-paylayi"
  | "notch-qosh"
  | "yashir"
  | "korsat"
  | "nusxa"
  | "ochir"
  | "tanla"
  | "aylantir"
  | "yordam"
  /* ── So'rov niyatlari (buyruq emas, ma'lumot) ── */
  | "sarf"
  | "tannarx"
  | "tekshir"
  | "statistika"
  | "razmer"
  | "uzunlik"
  | "gradatsiya"
  | "chok-yurish"
  | "nomalum";

export interface BuyruqNatija {
  niyat: NiyatTuri;
  /** Raqamli parametr (mm, gradus) */
  qiymat?: number;
  /** Qaysi bo'lak (nom bo'yicha qidiruv uchun) */
  qidiruv?: string;
  /** Ochiq matn (masalan yangi nom) */
  matn?: string;
  /** Uzunlik o'zgartirish yo'nalishi */
  yonalish?: "uzaytir" | "qisqartir";
  tushuntirish: string;
  /** Ishonch 0..1 */
  ishonch: number;
}

/* ═══════════ Yordamchi ═══════════ */

const sonOlish = (s: string): number | undefined => {
  const m = s.replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : undefined;
};

/** Matndan bo'lak nomini topish (eng uzun mos kelgan) */
function bolakNomi(s: string, nomlar: string[]): string | undefined {
  const past = s.toLowerCase();
  let engYaxshi: string | undefined;
  for (const nom of nomlar) {
    const n = nom.toLowerCase();
    if (n.length >= 3 && past.includes(n)) {
      if (!engYaxshi || n.length > engYaxshi.length) engYaxshi = nom;
    }
  }
  return engYaxshi;
}

/* ═══════════ Parser ═══════════ */

export function buyruqTahlil(matn: string, bolakNomlari: string[] = []): BuyruqNatija {
  /* ── APOSTROF NORMALASHTIRISH ──
     Foydalanuvchi `chok payi`, `bo'lak`, `ko'rsat` kabi yozadi.
     Turli apostroflar (’ ‘ ` ' ) bir xil ishlanishi kerak — aks holda
     regex mos kelmaydi va buyruq «tushunarsiz» bo'lib qoladi. */
  const s = matn.trim().toLowerCase()
    .replace(/[’‘`ʻʼʹ]/g, "'")
    .replace(/o'/g, "o'");
  if (!s) return { niyat: "nomalum", tushuntirish: "Bo'sh buyruq", ishonch: 0 };

  const qidiruv = bolakNomi(s, bolakNomlari);

  /* ── UZUNLIK O'ZGARTIRISH ──
     «yengni 20 mm qisqartir», «etakni 30 mm uzaytir»,
     «bo'lakni 15 mm cho'z». Bu andozaning haqiqiy geometriyasini
     o'zgartiradi — eng ko'p ishlatiladigan operatsiya. */
  if (/qisqart|uzaytir|cho'?z|kaltalashtir|uzunroq|qisqaroq/.test(s)) {
    const qiymat = sonOlish(s);
    const yonalish = /uzaytir|cho'?z|uzunroq/.test(s) ? "uzaytir" : "qisqartir";
    if (qiymat !== undefined && qiymat > 0) {
      return {
        niyat: "uzunlik",
        qiymat,
        qidiruv,
        yonalish,
        tushuntirish: `${qidiruv ?? "Bo'lak"} ${qiymat} mm ${yonalish}iladi`,
        ishonch: 0.9,
      };
    }
    return {
      niyat: "uzunlik",
      qidiruv,
      tushuntirish: "Qancha mm o'zgartirishni yozing (masalan: «20 mm qisqartir»)",
      ishonch: 0.6,
    };
  }

  /* ── GRADATSIYA ──
     «L razmerga o'tkaz», «gradatsiya qil XL», «M dan L ga».
     Haqiqiy geometriya o'zgarishi — o'lchov jadvali bo'yicha.
     MUHIM: bu blok chok-paylayi dan OLDIN turishi kerak, aks holda
     «gradatsiya» so'zidagi harflar chok regexiga tushib qoladi. */
  if (/gradatsiya|gradats|razmerga\s*o'?t|razmerga\s*ot|dan\s+[a-z]+\s+ga\s+o'?tkaz|l\s*razmerga/.test(s)) {
    const razm = s.toUpperCase().match(/\b(XS|S|M|L|XL|XXL)\b/g);
    const maqsad = razm && razm.length ? razm[razm.length - 1] : undefined;
    return {
      niyat: "gradatsiya",
      matn: maqsad,
      tushuntirish: maqsad
        ? `Gradatsiya → ${maqsad} razmer`
        : "Qaysi razmerga o'tishni yozing (masalan: «L razmerga»)",
      ishonch: maqsad ? 0.9 : 0.5,
    };
  }

  /* ── CHOK YURISHI (seam walk) ──
     «choklarni tekshir», «seam walk», «tikuv mosligini ko'r».
     Chok-paylayi regexidan oldin — «seam walk» da «walk» emas,
     «seam» so'zi chok regexiga tushmasligi uchun. */
  if (/chok(lar)?ni?\s*(yur|tekshir|ko'?r)|seam\s*walk|tikuv\s*mos|chok\s*mos/.test(s)) {
    return { niyat: "chok-yurish", tushuntirish: "Chok juftliklari yurib tekshiriladi", ishonch: 0.9 };
  }

  /* Chok paylayi */
  if (/chok[\s-]*(pay|payla|paylayi|qo'?shimcha)|seam|paylav|\bpay\b/.test(s)) {
    const qiymat = sonOlish(s);
    if (qiymat !== undefined && /qil|ozgartir|belgil|set|biriktir|mm/.test(s)) {
      return {
        niyat: "chok-paylayi", qiymat, qidiruv,
        tushuntirish: `Chok paylayi ${qiymat} mm qilib belgilanadi${qidiruv ? ` (${qidiruv})` : " (barcha yopiq bo'laklarga)"}`,
        ishonch: 0.95,
      };
    }
    return {
      niyat: "chok-paylayi", qidiruv,
      tushuntirish: "Chok paylayi kerak — qiymatni yozing (masalan «chok paylayini 12 mm qil»)",
      ishonch: 0.5,
    };
  }

  /* Notch */
  /* ── SARF / TANNARX (bashorat) ── */
  if (/sarf|sarflanish|necha\s*metr|qancha\s*mato|mato\s*ketadi/.test(s)) {
    return { niyat: "sarf", tushuntirish: "Mato sarfi hisoblanadi", ishonch: 0.9 };
  }
  if (/tannarx|narx|qancha\s*turadi|bahosi|xarajat/.test(s)) {
    return { niyat: "tannarx", tushuntirish: "Tannarx hisoblanadi", ishonch: 0.9 };
  }

  /* ── TEKSHIRUV ── */
  if (/tekshir|validatsiya|validat|xato\s*bor|andozani\s*ko'?r|xatolarni/.test(s)) {
    return { niyat: "tekshir", tushuntirish: "Andoza tekshiriladi", ishonch: 0.9 };
  }

  /* ── STATISTIKA ── */
  if (/nechta|soni|qancha\s*bo'?lak|bo'?laklar\s*soni|umumiy\s*o'lcham|umumiy\s*yuza/.test(s)) {
    return { niyat: "statistika", tushuntirish: "Andoza statistikasi", ishonch: 0.85 };
  }

  /* ── RAZMER / GRADATSIYA ── */
  if (/razmer|o'?lcham|gradatsiya|kattalashtir|kichraytir\s*razmer/.test(s)) {
    return { niyat: "razmer", tushuntirish: "Razmer haqida ma'lumot", ishonch: 0.8 };
  }

  if (/notch|tikuv\s*nishoni/.test(s)) {
    return {
      niyat: "notch-qosh", qidiruv,
      tushuntirish: `Notch qo'shiladi${qidiruv ? ` (${qidiruv})` : " (tanlangan bo'lakka)"}`,
      ishonch: 0.9,
    };
  }

  /* Yashirish / ko'rsatish */
  if (/yashir|bekit|hide/.test(s)) {
    return { niyat: "yashir", qidiruv, tushuntirish: `${qidiruv ?? "Bo'lak"} yashiriladi`, ishonch: 0.9 };
  }
  if (/ko'?rsat|och|show/.test(s) && !/fayl|eksport/.test(s)) {
    return { niyat: "korsat", qidiruv, tushuntirish: `${qidiruv ?? "Barcha bo'laklar"} ko'rsatiladi`, ishonch: 0.85 };
  }

  /* Nusxa */
  if (/nusxa|ko'?paytir|copy|dublikat/.test(s)) {
    return { niyat: "nusxa", qidiruv, tushuntirish: `${qidiruv ?? "Tanlangan bo'lak"} nusxalanadi`, ishonch: 0.9 };
  }

  /* O'chirish */
  if (/o'?chir|delete|yo'?q\s*qil/.test(s)) {
    return { niyat: "ochir", qidiruv, tushuntirish: `${qidiruv ?? "Tanlangan bo'lak"} o'chiriladi`, ishonch: 0.85 };
  }

  /* Tanlash */
  if (/tanla|tanlash|select|ochish\s*loyiha/.test(s)) {
    return { niyat: "tanla", qidiruv, tushuntirish: `${qidiruv ?? "Bo'lak"} tanlanadi`, ishonch: 0.85 };
  }

  /* Aylantirish */
  if (/aylantir|bur|rotate/.test(s)) {
    const qiymat = sonOlish(s) ?? 90;
    return {
      niyat: "aylantir", qiymat, qidiruv,
      tushuntirish: `${qidiruv ?? "Bo'lak"} ${qiymat}° aylantiriladi`,
      ishonch: 0.8,
    };
  }

  /* Yordam */
  if (/yordam|help|nima\s*qila\s*olasan?|buyruq(lar)?\s*(bor|nima)|qanday\s*(buyruq|ish)|imkoniyat|nimalar\s*qila/.test(s)) {
    return {
      niyat: "yordam",
      tushuntirish:
        "Mumkin: «chok paylayini 12 mm qil» · «notch qo'sh» · «old panelni yashir» · " +
        "«nusxa ol» · «yengni tanla» · «90° aylantir» · «o'chir»",
      ishonch: 1,
    };
  }

  return {
    niyat: "nomalum",
    tushuntirish: "Tushunmadim. «yordam» deb yozing — mumkin buyruqlar ro'yxatini ko'rsataman.",
    ishonch: 0.2,
  };
}
