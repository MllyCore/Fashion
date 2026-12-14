/**
 * ATELIER.OS — Autentifikatsiya va ruxsat (server-side)
 * =====================================================
 *
 * TAMOYIL: rol profil ichida yozilgan matn emas — **imzolangan token**
 * ichida va serverda tekshiriladi. Brauzer `rol: "admin"` deb yozib
 * yuborsa ham hech narsa o'zgarmaydi, chunki qaror imzo bilan qabul
 * qilinadi.
 *
 * TOKEN:  base64url(payload) + "." + HMAC-SHA256(payload, SIR)
 *   payload = { id, rol, nom, exp }
 *
 * ⚠️ HALOL CHEGARA: bu **pilot darajasidagi** autentifikatsiya.
 *   · Parol yo'q — foydalanuvchi ism kiritadi va tizim uni tanidi deb
 *     hisoblanadi. Birinchi kirgan foydalanuvchi `admin` bo'ladi.
 *   · Sessiya bekor qilish (revoke) yo'q — token muddati tugaguncha
 *     amal qiladi.
 *   · Ishlab chiqarishga chiqishdan oldin OAuth/SSO yoki parol +
 *     sessiya jadvali qo'shilishi SHART. Bu kodda ham yozilgan.
 *
 * `ATELIER_SIR` env — imzo kaliti. Bo'lmasa tasodifiy yaratiladi,
 * lekin u holda har sovuq startda tokenlar bekor bo'ladi (demo uchun ok).
 */

import { createHmac, timingSafeEqual, randomBytes } from "node:crypto";
import type { Rol, Harakat } from "../../src/shared/ishlab.ts";
import { ruxsatBormi } from "../../src/shared/ishlab.ts";

export interface Sessiya {
  id: string;
  rol: Rol;
  nom: string;
  /** Muddati (unix ms) */
  exp: number;
}

const SIR: string =
  (process.env.ATELIER_SIR ?? "").trim() ||
  (() => {
    /* Barqaror bo'lmagan sir — faqat demo. Logda ogohlantiramiz. */
    console.warn("[auth] ATELIER_SIR yo'q — vaqtinchalik sir ishlatilmoqda");
    return randomBytes(32).toString("hex");
  })();

/** Token muddati — 7 kun */
const MUDDAT_MS = 7 * 24 * 60 * 60 * 1000;

function b64u(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64url");
}

function imzo(payload: string): string {
  return createHmac("sha256", SIR).update(payload).digest("base64url");
}

/** Token yasash */
export function tokenYasash(s: Omit<Sessiya, "exp"> & { exp?: number }): string {
  const payload = b64u(JSON.stringify({
    id: s.id,
    rol: s.rol,
    nom: s.nom,
    exp: s.exp ?? Date.now() + MUDDAT_MS,
  }));
  return `${payload}.${imzo(payload)}`;
}

/**
 * Tokenni tekshirish. Xato bo'lsa `null`.
 * `timingSafeEqual` — vaqt bo'yicha hujumdan himoya.
 */
export function tokenTekshir(token: string | undefined | null): Sessiya | null {
  if (!token) return null;
  const qismlar = token.split(".");
  if (qismlar.length !== 2) return null;
  const [payload, kelgan] = qismlar;

  const kutilgan = imzo(payload);
  const a = Buffer.from(kelgan);
  const b = Buffer.from(kutilgan);
  if (a.length !== b.length) return null;
  if (!timingSafeEqual(a, b)) return null;

  let s: Sessiya;
  try {
    s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Sessiya;
  } catch {
    return null;
  }
  if (!s || typeof s.id !== "string" || typeof s.rol !== "string") return null;
  if (!Number.isFinite(s.exp) || s.exp < Date.now()) return null;
  return s;
}

/* ═══════════════════════ HTTP YORDAMCHI ═══════════════════════ */

/** Vercel Function so'rov/javob (tip import qilmaslik uchun minimal) */
interface Req {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[]>;
}
interface Res {
  statusCode: number;
  setHeader(k: string, v: string): void;
  end(b?: string): void;
}

export function yubor(res: Res, kod: number, data: unknown) {
  res.statusCode = kod;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

/** So'rovdan sessiyani olish (Authorization: Bearer <token>) */
export function sessiyaOl(req: Req): Sessiya | null {
  const h = req.headers["authorization"];
  const qiymat = Array.isArray(h) ? h[0] : h;
  if (!qiymat) return null;
  const m = /^Bearer\s+(.+)$/i.exec(qiymat.trim());
  if (!m) return null;
  return tokenTekshir(m[1]);
}

/**
 * Ruxsat tekshiruvi. Ruxsat yo'q bo'lsa 403 yuboradi va `null`
 * qaytaradi — chaqiruvchi shu bilan davom etmaydi.
 */
export function ruxsatTekshir(
  req: Req,
  res: Res,
  harakat: Harakat,
): Sessiya | null {
  const s = sessiyaOl(req);
  if (!s) {
    yubor(res, 401, { ok: false, xato: "Avtorizatsiya kerak — tizimga kiring" });
    return null;
  }
  if (!ruxsatBormi(s.rol, harakat)) {
    yubor(res, 403, {
      ok: false,
      xato: `«${harakat}» uchun ruxsat yo'q (rol: ${s.rol})`,
    });
    return null;
  }
  return s;
}

/** CORS — faqat ruxsat etilgan manbalar */
const IZIN = new Set([
  "https://osatelier.vercel.app",
  "https://atelier-os.vercel.app",
  "https://fashion-jasurs-projects-69ff775e.vercel.app",
  "http://localhost:5173",
  "http://localhost:4173",
]);

export function cors(req: Req, res: Res): boolean {
  const h = req.headers["origin"];
  const origin = Array.isArray(h) ? h[0] : h;
  if (origin && IZIN.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  } else if (origin && !IZIN.has(origin)) {
    /* Noma'lum origin — CORS sarlavhasi berilmaydi */
  }
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  return req.method === "OPTIONS";
}
