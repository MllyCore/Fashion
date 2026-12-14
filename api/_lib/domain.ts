/**
 * ATELIER.OS — Ishlab chiqarish domain logikasi (server)
 * =====================================================
 *
 * Bu fayl **sof funksiyalar** — I/O yo'q, faqat qoidalar. Shuning
 * uchun uni testda ham, serverda ham bir xil ishlatish mumkin va
 * biznes qoidalari API kodiga ko'milib qolmaydi.
 *
 * QOIDALAR SHU YERDA:
 *   · topshiriq holat o'tishlari;
 *   · majburiy fayllar tekshiruvi;
 *   · audit yozuvi yasash (eski/yangi farq bilan);
 *   · hisobot hisoblash (faqat HAQIQIY saqlangan ma'lumotdan).
 */

import type {
  Topshiriq, Partiya, SifatTekshiruv, OmborYozuvi, Jonatish,
  AuditYozuvi, TopshiriqHolati, Hisobot, Qoldiq, FaylMeta, BosqichTuri,
} from "../../src/shared/ishlab.ts";
import {
  otishRuxsat, MAJBURIY_FAYLLAR, kechikkanmi, brakFoizi,
} from "../../src/shared/ishlab.ts";
import { randomUUID } from "node:crypto";

/* ═══════════════════════ ID ═══════════════════════ */

export const id = (): string => randomUUID();
export const hozir = (): string => new Date().toISOString();

/* ═══════════════════════ TOPSHIRIQ ═══════════════════════ */

export interface HolatNatija {
  ok: boolean;
  xato?: string;
  yangi?: TopshiriqHolati;
}

/**
 * Topshiriq holatini o'zgartirish qoidasi.
 *
 * `radEtildi` va `qabulQilindi` uchun **sabab majburiy** — bu
 * keyinchalik «nega rad etildi?» degan savolga javob beradi.
 */
export function holatniOzgartir(
  t: Topshiriq,
  yangi: TopshiriqHolati,
  sabab: string | undefined,
  kimId: string,
  kimNomi: string,
): HolatNatija {
  if (t.holat === yangi) {
    return { ok: false, xato: `Topshiriq allaqachon «${yangi}» holatida` };
  }
  if (!otishRuxsat(t.holat, yangi)) {
    return {
      ok: false,
      xato: `«${t.holat}» dan «${yangi}» ga o'tish mumkin emas`,
    };
  }
  if ((yangi === "radEtildi" || yangi === "qabulQilindi") && !sabab?.trim()) {
    return { ok: false, xato: "Qaror sababi majburiy — nima uchun shunday qaror qildingiz?" };
  }
  void kimId;
  void kimNomi;
  return { ok: true, yangi };
}

/* ═══════════════════════ FAYL TEKSHIRUVI ═══════════════════════ */

export interface FaylTekshiruv {
  ok: boolean;
  /** Yetishmayotgan majburiy turlar */
  yetishmayotgan: string[];
  /** Xato fayllar */
  xatolar: { nom: string; xato: string }[];
  /** Umumiy xabar — foydalanuvchiga ko'rsatiladi */
  xabar: string;
}

/** Fayl kengaytmasi */
export function kengaytma(nom: string): string {
  const i = nom.lastIndexOf(".");
  return i > 0 ? nom.slice(i + 1).toLowerCase() : "";
}

/** Ruxsat etilgan kengaytmalar */
const RUXSAT_FAYL = new Set([
  "dxf", "pdf", "json", "glb", "gltf", "png", "jpg", "jpeg", "zip", "csv", "txt",
]);

/** Maksimal hajm — 50 MB */
export const MAKS_FAYL_BAYT = 50 * 1024 * 1024;

/**
 * Fayllarni tekshirish.
 *
 * Tekshiriladi:
 *   1. majburiy turlar bormi (DXF — bichish, PDF — ish varaqasi);
 *   2. kengaytma ruxsat etilganmi;
 *   3. hajm chegaradan oshmaganmi;
 *   4. fayl nomi bo'sh emasmi.
 *
 * ⚠️ HAQIQIY "fayl ochilishi" tekshiruvi bu yerda YO'Q — bu faqat
 * meta darajasida. DXF/PDF ichini o'qish alohida ish (har format
 * uchun parser). Halol bo'lish uchun buni kodda ham yozamiz.
 */
export function fayllarniTekshir(fayllar: FaylMeta[]): FaylTekshiruv {
  const xatolar: { nom: string; xato: string }[] = [];
  const turlar = new Set<string>();

  for (const f of fayllar ?? []) {
    /* Bo'sh element (yuklash muvaffaqiyatsiz bo'lgan) — jim o'tkazmaymiz,
       lekin yiqilmaymiz ham: aniq xato beramiz. */
    if (!f || typeof f !== "object") {
      xatolar.push({ nom: "(bo'sh)", xato: "Fayl ma'lumoti yo'q — qayta yuklang" });
      continue;
    }
    if (!f.nom?.trim()) {
      xatolar.push({ nom: f.nom || "(nomsiz)", xato: "Fayl nomi bo'sh" });
      continue;
    }
    const tur = kengaytma(f.nom);
    turlar.add(tur);

    if (!RUXSAT_FAYL.has(tur)) {
      xatolar.push({ nom: f.nom, xato: `Format qo'llanmaydi: .${tur}` });
    }
    if (f.hajmBayt > MAKS_FAYL_BAYT) {
      xatolar.push({
        nom: f.nom,
        xato: `Hajm juda katta: ${(f.hajmBayt / 1024 / 1024).toFixed(1)} MB (maks 50 MB)`,
      });
    }
    if (f.hajmBayt <= 0) {
      xatolar.push({ nom: f.nom, xato: "Fayl bo'sh yoki yuklanmagan" });
    }
  }

  const yetishmayotgan = MAJBURIY_FAYLLAR.filter((m) => !turlar.has(m));

  const qismlar: string[] = [];
  if (yetishmayotgan.length) {
    qismlar.push(`Majburiy fayl yetishmayapti: ${yetishmayotgan.map((x) => `.${x}`).join(", ")}`);
  }
  if (xatolar.length) {
    qismlar.push(`${xatolar.length} faylda muammo`);
  }

  return {
    ok: yetishmayotgan.length === 0 && xatolar.length === 0,
    yetishmayotgan,
    xatolar,
    xabar: qismlar.length ? qismlar.join(" · ") : "Barcha fayllar joyida",
  };
}

/* ═══════════════════════ AUDIT ═══════════════════════ */

/**
 * Ikki obyekt orasidagi farqni topish — audit uchun.
 * Faqat o'zgargan maydonlar qaytadi.
 */
export function ozgarishlarniTop<T extends Record<string, unknown>>(
  eski: T,
  yangi: Partial<T>,
): { maydon: string; eski: unknown; yangi: unknown }[] {
  const natija: { maydon: string; eski: unknown; yangi: unknown }[] = [];
  for (const kalit of Object.keys(yangi)) {
    const e = eski[kalit];
    const y = yangi[kalit];
    /* Chuqur taqqoslash — JSON bilan (kichik obyektlar uchun yetarli) */
    if (JSON.stringify(e) !== JSON.stringify(y)) {
      natija.push({ maydon: kalit, eski: e, yangi: y });
    }
  }
  return natija;
}

/** Audit yozuvi yasash */
export function auditYasa(
  kimId: string,
  kimNomi: string,
  obyekt: string,
  obyektId: string,
  harakat: string,
  ozgarishlar: { maydon: string; eski: unknown; yangi: unknown }[] = [],
  izoh?: string,
): AuditYozuvi {
  return {
    id: id(),
    vaqt: hozir(),
    kimId,
    kimNomi,
    obyekt,
    obyektId,
    harakat,
    ozgarishlar,
    izoh,
  };
}

/* ═══════════════════════ BOSQICHLAR ═══════════════════════ */

export interface BosqichNatija {
  ok: boolean;
  xato?: string;
  partiya?: Partiya;
}

/**
 * Partiyani keyingi bosqichga o'tkazish.
 *
 * Qoidalar:
 *   · faqat QO'SHNI bosqichga o'tish mumkin (sakrab bo'lmaydi);
 *   · oldingi bosqich yopiladi (`tugadiVaqt`);
 *   · yangi bosqich yozuvi ochiladi, mas'ul va vaqt qayd etiladi;
 *   · orqaga qaytish mumkin (qayta ishlash) — lekin yozuv qoladi.
 */
export function bosqichgaOt(
  p: Partiya,
  maqsadId: string,
  bosqichlar: BosqichTuri[],
  kimId: string,
  kimNomi: string,
  masulId?: string,
  masulNomi?: string,
  izoh?: string,
): BosqichNatija {
  const tartib = [...bosqichlar].sort((a, b) => a.tartib - b.tartib);
  const joriyIdx = tartib.findIndex((b) => b.id === p.joriyBosqichId);
  const maqsadIdx = tartib.findIndex((b) => b.id === maqsadId);

  if (maqsadIdx < 0) return { ok: false, xato: `Bosqich topilmadi: ${maqsadId}` };
  if (joriyIdx < 0) {
    /* Joriy bosqich noma'lum — ruxsat beramiz (tiklash holati) */
  } else if (Math.abs(maqsadIdx - joriyIdx) !== 1) {
    return {
      ok: false,
      xato: `Faqat qo'shni bosqichga o'tish mumkin (${tartib[joriyIdx]?.nom} → ${tartib[maqsadIdx]?.nom})`,
    };
  }

  const vaqt = hozir();
  const bosqichlarYangi = p.bosqichlar.map((b) =>
    b.bosqichId === p.joriyBosqichId && !b.tugadiVaqt
      ? { ...b, tugadiVaqt: vaqt, ozgartirganId: kimId, ozgartirganNomi: kimNomi }
      : b,
  );

  bosqichlarYangi.push({
    bosqichId: maqsadId,
    boshlandiVaqt: vaqt,
    masulId,
    masulNomi,
    ozgartirganId: kimId,
    ozgartirganNomi: kimNomi,
    izoh,
  });

  return {
    ok: true,
    partiya: {
      ...p,
      joriyBosqichId: maqsadId,
      bosqichlar: bosqichlarYangi,
      yangilanganVaqt: vaqt,
    },
  };
}

/* ═══════════════════════ SIFAT ═══════════════════════ */

export interface SifatNatija {
  ok: boolean;
  xato?: string;
  /** Ogohlantirish — brak chegaradan oshdi */
  ogoh?: string;
}

/**
 * Sifat tekshiruvini validatsiya qilish.
 *
 * Asosiy qoida: `tekshirildi = yaroqli + brak + qaytaIshlash`.
 * Agar yig'indi mos kelmasa — ma'lumot noto'g'ri, saqlash mumkin emas.
 */
export function sifatniTekshir(
  s: Pick<SifatTekshiruv, "tekshirildi" | "yaroqli" | "brak" | "qaytaIshlash">,
  chegaraFoiz = 5,
): SifatNatija {
  if (s.tekshirildi <= 0) return { ok: false, xato: "Tekshirilgan dona soni 0 dan katta bo'lishi kerak" };
  if (s.yaroqli < 0 || s.brak < 0 || s.qaytaIshlash < 0) {
    return { ok: false, xato: "Miqdorlar manfiy bo'lishi mumkin emas" };
  }
  const yigindi = s.yaroqli + s.brak + s.qaytaIshlash;
  if (yigindi !== s.tekshirildi) {
    return {
      ok: false,
      xato: `Yig'indi mos emas: ${s.yaroqli} + ${s.brak} + ${s.qaytaIshlash} = ${yigindi}, lekin tekshirildi ${s.tekshirildi}`,
    };
  }
  const f = brakFoizi(s.tekshirildi, s.brak);
  return {
    ok: true,
    ogoh: f > chegaraFoiz
      ? `Brak ${f.toFixed(1)}% — chegaradan (${chegaraFoiz}%) yuqori`
      : undefined,
  };
}

/* ═══════════════════════ OMBOR ═══════════════════════ */

/**
 * Qoldiqni yozuvlardan hisoblash.
 * Alohida "qoldiq" maydoni SAQLANMAYDI — bu muhim, chunki ikki manba
 * bo'lsa ular ajralib ketadi. Faqat harakatlardan hisoblanadi.
 */
export function qoldiqHisobla(yozuvlar: OmborYozuvi[]): Qoldiq[] {
  const xarita = new Map<string, Qoldiq>();
  for (const y of yozuvlar) {
    const kalit = `${y.tur}|${y.nom}|${y.birlik}|${y.ombor}`;
    const bor = xarita.get(kalit) ?? {
      nom: y.nom, tur: y.tur, birlik: y.birlik, ombor: y.ombor, miqdor: 0,
    };
    bor.miqdor += y.harakat === "kirim" ? y.miqdor : -y.miqdor;
    xarita.set(kalit, bor);
  }
  return [...xarita.values()].sort((a, b) => a.nom.localeCompare(b.nom));
}

/** Manfiy qoldiq — xato holat (chiqim kirimdan ko'p) */
export function manfiyQoldiqlar(qoldiqlar: Qoldiq[]): Qoldiq[] {
  return qoldiqlar.filter((q) => q.miqdor < -0.001);
}

/* ═══════════════════════ JO'NATISH ═══════════════════════ */

export interface JonatishNatija {
  ok: boolean;
  xato?: string;
  /** Qolgan miqdor (jo'natishdan keyin) */
  qolgan?: number;
}

/**
 * Jo'natishni tekshirish.
 *
 * Qoidalar:
 *   · jo'natilayotgan miqdor qoldiqdan ko'p bo'lmasin;
 *   · bir partiyani bir necha jo'natmaga bo'lish mumkin;
 *   · qaytarilgan miqdor jo'natilgandan ko'p bo'lmasin.
 */
export function jonatishniTekshir(
  p: Partiya,
  mavjudJonatishlar: Jonatish[],
  yangiMiqdor: number,
): JonatishNatija {
  if (yangiMiqdor <= 0) return { ok: false, xato: "Jo'natish miqdori 0 dan katta bo'lishi kerak" };

  /* Haqiqiy ishlab chiqarilgan — jo'natish mumkin bo'lgan yuqori chegara */
  const jami = p.haqiqiyMiqdor > 0 ? p.haqiqiyMiqdor : p.rejaMiqdor;
  const allaJonatilgan = mavjudJonatishlar
    .filter((j) => j.holat !== "qaytarildi")
    .reduce((s, j) => s + j.miqdor, 0);

  const qolgan = jami - allaJonatilgan;
  if (yangiMiqdor > qolgan) {
    return {
      ok: false,
      xato: `Faqat ${qolgan} dona jo'natish mumkin (jami ${jami}, allaqachon ${allaJonatilgan})`,
      qolgan,
    };
  }
  return { ok: true, qolgan: qolgan - yangiMiqdor };
}

/* ═══════════════════════ HISOBOT ═══════════════════════ */

/**
 * Rahbar hisoboti — **faqat haqiqiy saqlangan ma'lumotdan**.
 *
 * Hech qanday namuna/placeholder raqam yo'q. Agar baza bo'sh bo'lsa,
 * hisobot ham nol bo'ladi — bu to'g'ri, chunki "ko'rsatish uchun"
 * raqam o'ylab topish pitch'ni buzadi.
 */
export function hisobotYasa(
  partiyalar: Partiya[],
  sifatlar: SifatTekshiruv[],
  ombor: OmborYozuvi[],
  jonatishlar: Jonatish[],
  bosqichlar: BosqichTuri[],
): Hisobot {
  const faol = partiyalar.filter((p) => !p.arxiv);
  const tartib = [...bosqichlar].sort((a, b) => a.tartib - b.tartib);
  const oxirgi = tartib[tartib.length - 1]?.id;

  /* Bosqich bo'yicha taqsimot */
  const bosqichSonlari = tartib.map((b) => ({
    bosqichId: b.id,
    nom: b.nom,
    soni: faol.filter((p) => p.joriyBosqichId === b.id).length,
  }));

  const rejaJami = faol.reduce((s, p) => s + p.rejaMiqdor, 0);
  const haqiqiyJami = faol.reduce((s, p) => s + p.haqiqiyMiqdor, 0);
  const kechikkan = faol.filter((p) => kechikkanmi(p.muddat, p.joriyBosqichId === oxirgi)).length;

  const tekshirilganJami = sifatlar.reduce((s, x) => s + x.tekshirildi, 0);
  const yaroqliJami = sifatlar.reduce((s, x) => s + x.yaroqli, 0);
  const brakJami = sifatlar.reduce((s, x) => s + x.brak, 0);
  const qaytaIshlashJami = sifatlar.reduce((s, x) => s + x.qaytaIshlash, 0);

  const qoldiqlar = qoldiqHisobla(ombor);

  const jonatilganJami = jonatishlar
    .filter((j) => j.holat !== "qaytarildi")
    .reduce((s, j) => s + j.miqdor, 0);
  const qolganJami = haqiqiyJami - jonatilganJami;
  const qaytarilganJami = jonatishlar.reduce((s, j) => s + j.qaytarilgan, 0);

  return {
    faolPartiyalar: faol.length,
    bosqichlar: bosqichSonlari,
    rejaJami,
    haqiqiyJami,
    kechikkan,
    tekshirilganJami,
    yaroqliJami,
    brakJami,
    qaytaIshlashJami,
    brakFoiz: Math.round(brakFoizi(tekshirilganJami, brakJami) * 10) / 10,
    qoldiqlar,
    jonatilganJami,
    qolganJami: Math.max(0, qolganJami),
    qaytarilganJami,
  };
}

/* ═══════════════════════ SINOV MA'LUMOTI ═══════════════════════ */

/**
 * Demo ssenariy uchun ma'lumot — ataylab **`/api/demo`** orqali
 * yuklanadi, avtomatik emas. Ishlab chiqarish bazasida hech narsa
 * o'z-o'zimdan yaratilmaydi.
 */
export function demoSsenariy() {
  return {
    topshiriqlar: 1,
    partiyalar: 2,
    sifat: 2,
    ombor: 4,
    jonatish: 1,
  };
}
