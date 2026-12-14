/**
 * ATELIER.OS — Ishlab chiqarish API mijozi (brauzer)
 * =================================================
 *
 * Bitta joyda: token saqlash, xato qayta ishlash, tip xavfsizligi.
 *
 * MUHIM: bu fayl **VITE_API_URL** ishlatmaydi. API shu domenning
 * o'zida (`/api/ish`) — shuning uchun nisbiy yo'l. Sabab: har xil
 * preview domenlarda ham ishlashi kerak (Vercel preview URL har
 * deployda o'zgaradi).
 */

import type {
  Topshiriq, Partiya, SifatTekshiruv, OmborYozuvi, Jonatish,
  AuditYozuvi, Xodim, BosqichTuri, Hisobot, Qoldiq, ApiJavob,
  TopshiriqHolati, Rol, FaylMeta,
} from "../../shared/ishlab.ts";

const BAZA = "/api/ish";

/* ═══════════════════════ TOKEN ═══════════════════════ */

const TOKEN_KALIT = "atelier.session";

export function tokenOlish(): string {
  try {
    return localStorage.getItem(TOKEN_KALIT) ?? "";
  } catch {
    return "";
  }
}

export function tokenSaqla(token: string): void {
  try {
    if (token) localStorage.setItem(TOKEN_KALIT, token);
    else localStorage.removeItem(TOKEN_KALIT);
  } catch {
    /* localStorage taqiqlangan — sessiya faqat xotirada */
  }
}

export function chiqish(): void {
  tokenSaqla("");
}

/* ═══════════════════════ ASOSIY CHAQIRUV ═══════════════════════ */

export class ApiXato extends Error {
  kod: number;
  xatolar?: Record<string, string>;
  constructor(xato: string, kod: number, xatolar?: Record<string, string>) {
    super(xato);
    this.name = "ApiXato";
    this.kod = kod;
    this.xatolar = xatolar;
  }
}

interface ChaqiruvOpsiya {
  usul?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  id?: string;
  amal?: string;
  /** Auth talab qilmaydigan chaqiruv (QR) */
  ommaviy?: boolean;
}


async function chaqir<T>(yol: string, o: ChaqiruvOpsiya = {}): Promise<T> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", yol);
  if (o.id) u.searchParams.set("id", o.id);
  if (o.amal) u.searchParams.set("amal", o.amal);

  const token = o.ommaviy ? "" : tokenOlish();
  let r: Response;
  try {
    r = await fetch(u.toString(), {
      method: o.usul ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: o.body ? JSON.stringify(o.body) : undefined,
    });
  } catch {
    throw new ApiXato("Serverga ulanib bo'lmadi — internetni tekshiring", 0);
  }

  let j: ApiJavob<T> & { ogoh?: string } | null = null;
  try {
    j = (await r.json()) as ApiJavob<T> & { ogoh?: string };
  } catch {
    throw new ApiXato(`Server javobi o'qilmadi (${r.status})`, r.status);
  }

  if (!r.ok || !j.ok) {
    /* 401 — sessiya tugagan, tokenni tozalaymiz */
    if (r.status === 401) tokenSaqla("");
    throw new ApiXato(j.xato ?? `Xato ${r.status}`, r.status, j.xatolar);
  }

  const natija = j.data as T;
  /* `ogoh` ni natijaga yopishtirmaymiz — u alohida olinadi */
  if (j.ogoh && natija && typeof natija === "object") {
    (natija as Record<string, unknown>).__ogoh = j.ogoh;
  }
  return natija;
}

/* ═══════════════════════ AUTH ═══════════════════════ */

export interface KirishNatija {
  token: string;
  xodim: Xodim;
  yangi?: boolean;
}

export async function kirish(nom: string, rol?: Rol): Promise<KirishNatija> {
  const r = await chaqir<KirishNatija>("auth/kirish", { usul: "POST", body: { nom, rol } });
  tokenSaqla(r.token);
  return r;
}

export async function men(): Promise<Xodim> {
  return chaqir<Xodim>("auth/men");
}

export async function xodimlar(): Promise<Xodim[]> {
  return chaqir<Xodim[]>("xodimlar");
}

export async function rolOzgartir(id: string, ozgarish: { rol?: Rol; faol?: boolean }): Promise<Xodim> {
  return chaqir<Xodim>("xodimlar", { usul: "PATCH", body: { id, ...ozgarish } });
}

/* ═══════════════════════ SALOMATLIK ═══════════════════════ */

export interface Salomatlik {
  saqlash: "postgres" | "xotira";
  batafsil: string;
  ishlabChiqarishgaTayyor: boolean;
  ogoh: string | null;
}

export async function salomatlik(): Promise<Salomatlik> {
  return chaqir<Salomatlik>("salomatlik", { ommaviy: true });
}

/* ═══════════════════════ TOPSHIRIQ ═══════════════════════ */

export interface TopshiriqYaratish {
  modelNomi: string;
  modelKodi?: string;
  miqdor: number;
  razmerlar?: Record<string, number>;
  fayllar?: FaylMeta[];
  izoh?: string;
}

export async function topshiriqlar(): Promise<Topshiriq[]> {
  return chaqir<Topshiriq[]>("topshiriq");
}

export async function topshiriq(id: string): Promise<{ topshiriq: Topshiriq; audit: AuditYozuvi[] }> {
  return chaqir<{ topshiriq: Topshiriq; audit: AuditYozuvi[] }>("topshiriq", { id });
}

export async function topshiriqYarat(d: TopshiriqYaratish): Promise<Topshiriq> {
  return chaqir<Topshiriq>("topshiriq", { usul: "POST", body: d });
}

export async function topshiriqYangila(id: string, ozgarish: Partial<Topshiriq>): Promise<Topshiriq> {
  return chaqir<Topshiriq>("topshiriq", { usul: "PATCH", id, body: ozgarish });
}

/* ── FAYL YUKLASH ── */

export interface YuklanganFayl extends FaylMeta {
  /** Serverda saqlash turi — "baza" bo'lsa ishonchli */
  saqlash?: "baza" | "xotira";
}

/**
 * Faylni serverga yuklash.
 *
 * `FormData` bilan yuboriladi — `chaqir` JSON uchun, shuning uchun
 * alohida funksiya. Ruxsat: `topshiriq.yaratish`.
 */
export async function faylYukla(fayllar: File[]): Promise<YuklanganFayl[]> {
  if (!fayllar.length) throw new ApiXato("Fayl tanlanmadi", 400);

  const forma = new FormData();
  for (const f of fayllar) forma.append("file", f, f.name);

  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "fayl/yukla");

  const token = tokenOlish();
  let r: Response;
  try {
    r = await fetch(u.toString(), {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: forma,
    });
  } catch {
    throw new ApiXato("Fayl yuklanmadi — serverga ulanib bo'lmadi", 0);
  }

  const j = (await r.json().catch(() => null)) as
    | { ok: boolean; data?: YuklanganFayl[]; xato?: string; ogoh?: string; saqlash?: string }
    | null;

  if (!r.ok || !j?.ok) {
    if (r.status === 401) tokenSaqla("");
    throw new ApiXato(j?.xato ?? `Fayl yuklanmadi (${r.status})`, r.status);
  }
  return (j.data ?? []).map((f) => ({ ...f, saqlash: (j.saqlash as "baza" | "xotira") ?? "xotira" }));
}

/** Faylni brauzerga yuklab olish (token bilan) */
export async function faylOlib(faylId: string): Promise<Blob> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "fayl/ol");
  u.searchParams.set("fayl", faylId);
  const token = tokenOlish();
  const r = await fetch(u.toString(), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!r.ok) throw new ApiXato(`Faylni olib bo'lmadi (${r.status})`, r.status);
  return r.blob();
}

/* ── ZAVOD ── */

export interface ZavodHolati {
  sozlangan: boolean;
  manzil: string;
  izoh: string;
}

export async function zavodHolati(): Promise<ZavodHolati> {
  return chaqir<ZavodHolati>("zavod/holat");
}

export interface ZavodNatija {
  holat: "yuborilmadi" | "qabulQilindi" | "radEtildi" | "demo" | "xato";
  xabar: string;
  orderId?: string;
  ishHolati?: string;
  qabulVaqti?: string;
  ogohlantirishlar?: string[];
  httpStatus?: number;
  sabab?: string;
  yuborilganlar?: string[];
  hajmBayt?: number;
  idempotentlikKaliti?: string;
}

export interface ZavodYuborishJavob {
  topshiriq: Topshiriq;
  natija: ZavodNatija;
  takroriy?: boolean;
  xabar?: string;
}

/**
 * Topshiriqni zavodga yuborish.
 * Topshiriq `qabulQilindi` bo'lishi shart — server tekshiradi.
 */
export async function zavodgaYubor(id: string): Promise<ZavodYuborishJavob> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "topshiriq");
  u.searchParams.set("id", id);
  u.searchParams.set("amal", "zavodga");

  const token = tokenOlish();
  const r = await fetch(u.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const j = (await r.json().catch(() => null)) as
    | { ok: boolean; data?: Topshiriq; natija?: ZavodNatija; takroriy?: boolean; xabar?: string; xato?: string }
    | null;

  if (r.status === 401) tokenSaqla("");

  /* Zavod rad etsa ham javob foydali — `natija` bor. Faqat 401/409
     bundan mustasno: ularda `natija` yo'q. */
  if (!j) throw new ApiXato(`Zavod javobi o'qilmadi (${r.status})`, r.status);
  if (j.natija && j.data) {
    return { topshiriq: j.data, natija: j.natija, takroriy: j.takroriy, xabar: j.xabar };
  }
  if (j.takroriy && j.data) {
    return {
      topshiriq: j.data,
      takroriy: true,
      xabar: j.xabar,
      natija: { holat: "qabulQilindi", xabar: j.xabar ?? "Allaqachon yuborilgan" },
    };
  }
  throw new ApiXato(j.xato ?? `Zavod amali bajarilmadi (${r.status})`, r.status);
}

export async function holatOzgartir(
  id: string,
  holat: TopshiriqHolati,
  sabab?: string,
): Promise<Topshiriq> {
  return chaqir<Topshiriq>("topshiriq", { usul: "POST", id, amal: "holat", body: { holat, sabab } });
}

/* ═══════════════════════ PARTIYA ═══════════════════════ */

export interface PartiyaYaratish {
  modelNomi: string;
  modelKodi?: string;
  mijoz?: string;
  rejaMiqdor: number;
  masulId?: string;
  masulNomi?: string;
  muddat?: string;
  ustuvorlik?: Partiya["ustuvorlik"];
  topshiriqId?: string;
  loyihaId?: string;
  fayllar?: FaylMeta[];
  izoh?: string;
}

export interface PartiyaDetal {
  partiya: Partiya;
  sifat: SifatTekshiruv[];
  jonatish: Jonatish[];
  audit: AuditYozuvi[];
  bosqichlar: BosqichTuri[];
}

export async function partiyalar(): Promise<Partiya[]> {
  return chaqir<Partiya[]>("partiya");
}

export async function partiya(id: string): Promise<PartiyaDetal> {
  return chaqir<PartiyaDetal>("partiya", { id });
}

export async function partiyaYarat(d: PartiyaYaratish): Promise<Partiya> {
  return chaqir<Partiya>("partiya", { usul: "POST", body: d });
}

export async function partiyaYangila(id: string, ozgarish: Partial<Partiya>): Promise<Partiya> {
  return chaqir<Partiya>("partiya", { usul: "PATCH", id, body: ozgarish });
}

export async function bosqichgaOt(
  id: string,
  bosqichId: string,
  qo_shimcha?: { masulId?: string; masulNomi?: string; izoh?: string },
): Promise<Partiya> {
  return chaqir<Partiya>("partiya", {
    usul: "POST", id, amal: "bosqich",
    body: { bosqichId, ...qo_shimcha },
  });
}

export async function bosqichlar(): Promise<BosqichTuri[]> {
  return chaqir<BosqichTuri[]>("bosqichlar");
}

export async function bosqichlarniSaqla(b: BosqichTuri[]): Promise<BosqichTuri[]> {
  return chaqir<BosqichTuri[]>("bosqichlar", {
    usul: "POST",
    body: { bosqichlar: b.map((x, i) => ({ ...x, tartib: i })) },
  });
}

/* ═══════════════════════ SIFAT ═══════════════════════ */

export interface SifatYozish {
  partiyaId: string;
  tekshirildi: number;
  yaroqli: number;
  brak: number;
  qaytaIshlash: number;
  brakSababi?: string;
  brakTuri?: SifatTekshiruv["brakTuri"];
  izoh?: string;
}

export async function sifatlar(partiyaId?: string): Promise<SifatTekshiruv[]> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "sifat");
  if (partiyaId) u.searchParams.set("partiya", partiyaId);
  const r = await fetch(u.toString(), {
    headers: { Authorization: `Bearer ${tokenOlish()}` },
  });
  const j = (await r.json()) as ApiJavob<SifatTekshiruv[]>;
  if (!r.ok || !j.ok) throw new ApiXato(j.xato ?? "Xato", r.status);
  return j.data ?? [];
}

export async function sifatYoz(d: SifatYozish): Promise<SifatTekshiruv> {
  return chaqir<SifatTekshiruv>("sifat", { usul: "POST", body: d });
}

/* ═══════════════════════ OMBOR ═══════════════════════ */

export interface OmborNatija {
  yozuvlar: OmborYozuvi[];
  qoldiqlar: Qoldiq[];
  ogoh: Qoldiq[];
}

export interface OmborYozish {
  harakat: "kirim" | "chiqim";
  tur: "material" | "mahsulot";
  nom: string;
  birlik: string;
  miqdor: number;
  ombor: string;
  partiyaId?: string;
  sabab?: string;
}

export async function ombor(): Promise<OmborNatija> {
  return chaqir<OmborNatija>("ombor");
}

export async function omborYoz(d: OmborYozish): Promise<OmborYozuvi> {
  return chaqir<OmborYozuvi>("ombor", { usul: "POST", body: d });
}

/* ═══════════════════════ JO'NATISH ═══════════════════════ */

export async function jonatishlar(partiyaId?: string): Promise<Jonatish[]> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "jonatish");
  if (partiyaId) u.searchParams.set("partiya", partiyaId);
  const r = await fetch(u.toString(), {
    headers: { Authorization: `Bearer ${tokenOlish()}` },
  });
  const j = (await r.json()) as ApiJavob<Jonatish[]>;
  if (!r.ok || !j.ok) throw new ApiXato(j.xato ?? "Xato", r.status);
  return j.data ?? [];
}

export async function jonatishYarat(d: {
  partiyaId: string;
  miqdor: number;
  manzil: string;
  transport?: string;
  kuzatuvRaqam?: string;
  izoh?: string;
}): Promise<{ jonatish: Jonatish; qolgan: number }> {
  const r = await chaqir<Jonatish & { qolgan: number }>("jonatish", { usul: "POST", body: d });
  return { jonatish: r, qolgan: r.qolgan };
}

/* ═══════════════════════ HISOBOT / AUDIT ═══════════════════════ */

export async function hisobot(): Promise<Hisobot> {
  return chaqir<Hisobot>("hisobot");
}

export async function audit(obyekt?: string, limit = 200): Promise<AuditYozuvi[]> {
  const u = new URL(BAZA, window.location.origin);
  u.searchParams.set("yol", "audit");
  if (obyekt) u.searchParams.set("obyekt", obyekt);
  u.searchParams.set("limit", String(limit));
  const r = await fetch(u.toString(), {
    headers: { Authorization: `Bearer ${tokenOlish()}` },
  });
  const j = (await r.json()) as ApiJavob<AuditYozuvi[]>;
  if (!r.ok || !j.ok) throw new ApiXato(j.xato ?? "Xato", r.status);
  return j.data ?? [];
}

/* ═══════════════════════ QR (OMMAVIY) ═══════════════════════ */

export interface QrMalumot {
  partiyaRaqam: string;
  modelNomi: string;
  joriyBosqich: string;
  joriyBosqichId: string;
  bosqichlar: { nom: string; tugagan: boolean; joriy: boolean }[];
  rejaMiqdor: number;
  haqiqiyMiqdor: number;
  yangilangan: string;
}

export async function qrOch(token: string): Promise<QrMalumot> {
  return chaqir<QrMalumot>("qr", { ommaviy: true, id: undefined, body: { token } }).catch(async () => {
    /* `qr` token query orqali ketadi — alohida so'rov */
    const u = new URL(BAZA, window.location.origin);
    u.searchParams.set("yol", "qr");
    u.searchParams.set("token", token);
    const r = await fetch(u.toString());
    const j = (await r.json()) as ApiJavob<QrMalumot>;
    if (!r.ok || !j.ok) throw new ApiXato(j.xato ?? "QR yaroqsiz", r.status);
    return j.data as QrMalumot;
  });
}

/* ═══════════════════════ DEMO ═══════════════════════ */

export async function demoYukla(): Promise<{ partiyalar: string[]; sifat: number; ombor: number; jonatish: number }> {
  return chaqir<{ partiyalar: string[]; sifat: number; ombor: number; jonatish: number }>(
    "demo/yukla",
    { usul: "POST" },
  );
}
