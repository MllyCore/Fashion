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
  | "nomalum";

export interface BuyruqNatija {
  niyat: NiyatTuri;
  /** Raqamli parametr (mm, gradus) */
  qiymat?: number;
  /** Qaysi bo'lak (nom bo'yicha qidiruv uchun) */
  qidiruv?: string;
  /** Ochiq matn (masalan yangi nom) */
  matn?: string;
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
  const s = matn.trim().toLowerCase();
  if (!s) return { niyat: "nomalum", tushuntirish: "Bo'sh buyruq", ishonch: 0 };

  const qidiruv = bolakNomi(s, bolakNomlari);

  /* Chok paylayi */
  if (/chok\s*paylayi|seam|paylav/.test(s)) {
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
  if (/yordam|help|nima\s*qila\s*oladi/.test(s)) {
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
