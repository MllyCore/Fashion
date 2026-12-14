/**
 * ATELIER.OS — Saqlash qatlami (storage layer)
 * ============================================
 *
 * MUAMMO: Vercel Functions **stateless** — fayl tizimi yozilmaydi,
 * xotira har so'rovda yangi. Ya'ni ma'lumot saqlash uchun tashqi
 * baza kerak.
 *
 * YECHIM: ikkita orqa tomon (backend) bilan bitta interfeys:
 *
 *   1. `Postgres` — `DATABASE_URL` bo'lsa. Vercel Postgres, Neon,
 *      Supabase, Railway Postgres — hammasi shu bilan ishlaydi.
 *   2. `Xotira`   — baza bo'lmasa. Ishlab chiqish va demo uchun.
 *      ⚠️ Ma'lumot server qayta ishga tushganda YO'QOLADI. Shu
 *      sababli `/api/salomatlik` javobida `saqlash: "xotira"`
 *      bo'lsa — bu demo rejim, ishlab chiqarish emas.
 *
 * NEGA SHU ABSTRAKSIYA: baza ulanishi mavjud bo'lmaganda API
 * butunlay yiqilib qolmasligi kerak. Foydalanuvchi partiya yarata
 * olsin, lekin ogohlantirish ko'rsin.
 *
 * ⚠️ BU FAYL SERVERDA ISHLAYDI — brauzer import qilmaydi.
 */

import type {
  Topshiriq, Partiya, SifatTekshiruv, OmborYozuvi, Jonatish,
  AuditYozuvi, Xodim, BosqichTuri,
} from "../../src/shared/ishlab.ts";

/* ═══════════════════════ INTERFEYS ═══════════════════════ */

export interface Saqlash {
  /** Qaysi orqa tomon ishlatilmoqda */
  tur: "postgres" | "xotira";

  /* ── Xodimlar ── */
  xodimlar(): Promise<Xodim[]>;
  xodimQosh(x: Xodim): Promise<Xodim>;
  xodimYangila(id: string, ozgarish: Partial<Xodim>): Promise<Xodim | null>;
  xodimTop(id: string): Promise<Xodim | null>;

  /* ── Topshiriqlar ── */
  topshiriqlar(): Promise<Topshiriq[]>;
  topshiriqQosh(t: Topshiriq): Promise<Topshiriq>;
  topshiriqYangila(id: string, ozgarish: Partial<Topshiriq>): Promise<Topshiriq | null>;
  topshiriqTop(id: string): Promise<Topshiriq | null>;

  /* ── Partiyalar ── */
  partiyalar(): Promise<Partiya[]>;
  partiyaQosh(p: Partiya): Promise<Partiya>;
  partiyaYangila(id: string, ozgarish: Partial<Partiya>): Promise<Partiya | null>;
  partiyaTop(id: string): Promise<Partiya | null>;
  partiyaQrTop(token: string): Promise<Partiya | null>;

  /* ── Sifat ── */
  sifatlar(partiyaId?: string): Promise<SifatTekshiruv[]>;
  sifatQosh(s: SifatTekshiruv): Promise<SifatTekshiruv>;

  /* ── Ombor ── */
  omborYozuvlari(): Promise<OmborYozuvi[]>;
  omborQosh(o: OmborYozuvi): Promise<OmborYozuvi>;

  /* ── Jo'natish ── */
  jonatishlar(partiyaId?: string): Promise<Jonatish[]>;
  jonatishQosh(j: Jonatish): Promise<Jonatish>;
  jonatishYangila(id: string, ozgarish: Partial<Jonatish>): Promise<Jonatish | null>;

  /* ── Audit ── */
  auditYoz(a: AuditYozuvi): Promise<void>;
  auditlar(obyektId?: string, limit?: number): Promise<AuditYozuvi[]>;

  /* ── Bosqichlar sozlamasi ── */
  bosqichlar(): Promise<BosqichTuri[]>;
  bosqichlarniSaqla(b: BosqichTuri[]): Promise<void>;

  /** Ulanishni tekshirish */
  salomatlik(): Promise<{ ok: boolean; batafsil: string }>;
}

/* ═══════════════════════ XOTIRA (fallback) ═══════════════════════ */

/**
 * Ishlab chiqish uchun xotira saqlash.
 * Modul darajasidagi obyekt — Vercel'da bir nechta so'rov bitta
 * "issiq" funksiya nusxasiga tushsa ishlaydi, lekin **kafolat yo'q**.
 * Shuning uchun ishlab chiqarishda DATABASE_URL majburiy.
 */
class XotiraSaqlash implements Saqlash {
  tur: "xotira" = "xotira";

  private xodimlar_ = new Map<string, Xodim>();
  private topshiriqlar_ = new Map<string, Topshiriq>();
  private partiyalar_ = new Map<string, Partiya>();
  private sifatlar_ = new Map<string, SifatTekshiruv>();
  private ombor_ = new Map<string, OmborYozuvi>();
  private jonatish_ = new Map<string, Jonatish>();
  private audit_: AuditYozuvi[] = [];
  private bosqichlar_: BosqichTuri[] | null = null;

  async xodimlar() { return [...this.xodimlar_.values()]; }
  async xodimQosh(x: Xodim) { this.xodimlar_.set(x.id, x); return x; }
  async xodimYangila(id: string, o: Partial<Xodim>) {
    const bor = this.xodimlar_.get(id);
    if (!bor) return null;
    const y = { ...bor, ...o };
    this.xodimlar_.set(id, y);
    return y;
  }
  async xodimTop(id: string) { return this.xodimlar_.get(id) ?? null; }

  async topshiriqlar() {
    return [...this.topshiriqlar_.values()].sort((a, b) => b.yaratilganVaqt.localeCompare(a.yaratilganVaqt));
  }
  async topshiriqQosh(t: Topshiriq) { this.topshiriqlar_.set(t.id, t); return t; }
  async topshiriqYangila(id: string, o: Partial<Topshiriq>) {
    const bor = this.topshiriqlar_.get(id);
    if (!bor) return null;
    const y = { ...bor, ...o };
    this.topshiriqlar_.set(id, y);
    return y;
  }
  async topshiriqTop(id: string) { return this.topshiriqlar_.get(id) ?? null; }

  async partiyalar() {
    return [...this.partiyalar_.values()]
      .filter((p) => !p.arxiv)
      .sort((a, b) => b.yaratilganVaqt.localeCompare(a.yaratilganVaqt));
  }
  async partiyaQosh(p: Partiya) { this.partiyalar_.set(p.id, p); return p; }
  async partiyaYangila(id: string, o: Partial<Partiya>) {
    const bor = this.partiyalar_.get(id);
    if (!bor) return null;
    const y = { ...bor, ...o };
    this.partiyalar_.set(id, y);
    return y;
  }
  async partiyaTop(id: string) { return this.partiyalar_.get(id) ?? null; }
  async partiyaQrTop(token: string) {
    return [...this.partiyalar_.values()].find((p) => p.qrToken === token) ?? null;
  }

  async sifatlar(partiyaId?: string) {
    const h = [...this.sifatlar_.values()];
    return (partiyaId ? h.filter((s) => s.partiyaId === partiyaId) : h)
      .sort((a, b) => b.vaqt.localeCompare(a.vaqt));
  }
  async sifatQosh(s: SifatTekshiruv) { this.sifatlar_.set(s.id, s); return s; }

  async omborYozuvlari() {
    return [...this.ombor_.values()].sort((a, b) => b.vaqt.localeCompare(a.vaqt));
  }
  async omborQosh(o: OmborYozuvi) { this.ombor_.set(o.id, o); return o; }

  async jonatishlar(partiyaId?: string) {
    const h = [...this.jonatish_.values()];
    return (partiyaId ? h.filter((j) => j.partiyaId === partiyaId) : h)
      .sort((a, b) => b.vaqt.localeCompare(a.vaqt));
  }
  async jonatishQosh(j: Jonatish) { this.jonatish_.set(j.id, j); return j; }
  async jonatishYangila(id: string, o: Partial<Jonatish>) {
    const bor = this.jonatish_.get(id);
    if (!bor) return null;
    const y = { ...bor, ...o };
    this.jonatish_.set(id, y);
    return y;
  }

  async auditYoz(a: AuditYozuvi) {
    this.audit_.push(a);
    if (this.audit_.length > 5000) this.audit_ = this.audit_.slice(-5000);
  }
  async auditlar(obyektId?: string, limit = 200) {
    const h = obyektId ? this.audit_.filter((a) => a.obyektId === obyektId) : this.audit_;
    return [...h].reverse().slice(0, limit);
  }

  async bosqichlar() {
    const { STANDART_BOSQICHLAR } = await import("../../src/shared/ishlab.ts");
    return this.bosqichlar_ ?? [...STANDART_BOSQICHLAR];
  }
  async bosqichlarniSaqla(b: BosqichTuri[]) { this.bosqichlar_ = b; }

  async salomatlik() {
    return { ok: true, batafsil: "xotira (DATABASE_URL yo'q — ma'lumot saqlanmaydi)" };
  }
}

/* ═══════════════════════ POSTGRES ═══════════════════════ */

/**
 * Postgres saqlash — `DATABASE_URL` mavjud bo'lsa.
 *
 * SXEMA: bu fayl o'zi jadval yaratadi (`init()`), alohida migratsiya
 * vositasi kerak emas. Har jadvalda JSONB `data` ustuni bor —
 * shuning uchun model o'zgarganda migratsiya kerak bo'lmaydi.
 * Bu tanlov ongli: kichik loyihada JSONB + indekslar yetarli,
 * va sxema evolyutsiyasi og'riqsiz.
 *
 * Indekslar: `qr_token` (QR qidiruv), `holat`, `partiya_id`.
 */
class PostgresSaqlash implements Saqlash {
  tur: "postgres" = "postgres";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private pool: any;
  private tayyor = false;

  constructor(url: string) {
    // Dinamik import — `pg` bo'lmasa server yiqilmasin
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require("pg");
    this.pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
      ssl: url.includes("sslmode=require") || url.includes("neon.tech") || url.includes("supabase")
        ? { rejectUnauthorized: false }
        : undefined,
    });
  }

  private async init() {
    if (this.tayyor) return;
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS xodim (
        id TEXT PRIMARY KEY, data JSONB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS topshiriq (
        id TEXT PRIMARY KEY, data JSONB NOT NULL,
        holat TEXT, yaratilgan TIMESTAMPTZ DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS partiya (
        id TEXT PRIMARY KEY, data JSONB NOT NULL,
        qr_token TEXT UNIQUE, holat TEXT, arxiv BOOLEAN DEFAULT false,
        yaratilgan TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS partiya_qr_idx ON partiya (qr_token);
      CREATE TABLE IF NOT EXISTS sifat (
        id TEXT PRIMARY KEY, data JSONB NOT NULL, partiya_id TEXT
      );
      CREATE INDEX IF NOT EXISTS sifat_partiya_idx ON sifat (partiya_id);
      CREATE TABLE IF NOT EXISTS ombor (
        id TEXT PRIMARY KEY, data JSONB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jonatish (
        id TEXT PRIMARY KEY, data JSONB NOT NULL, partiya_id TEXT
      );
      CREATE TABLE IF NOT EXISTS audit (
        id TEXT PRIMARY KEY, data JSONB NOT NULL, obyekt_id TEXT,
        vaqt TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS audit_obyekt_idx ON audit (obyekt_id);
      CREATE TABLE IF NOT EXISTS sozlama (
        kalit TEXT PRIMARY KEY, qiymat JSONB NOT NULL
      );
    `);
    this.tayyor = true;
  }

  private async q<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    await this.init();
    const r = await this.pool.query(sql, params);
    return r.rows as T[];
  }

  /* ── Xodimlar ── */
  async xodimlar() {
    const r = await this.q<{ data: Xodim }>("SELECT data FROM xodim");
    return r.map((x) => x.data);
  }
  async xodimQosh(x: Xodim) {
    await this.q("INSERT INTO xodim (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = $2", [x.id, x]);
    return x;
  }
  async xodimYangila(id: string, o: Partial<Xodim>) {
    const bor = await this.xodimTop(id);
    if (!bor) return null;
    return this.xodimQosh({ ...bor, ...o });
  }
  async xodimTop(id: string) {
    const r = await this.q<{ data: Xodim }>("SELECT data FROM xodim WHERE id = $1", [id]);
    return r[0]?.data ?? null;
  }

  /* ── Topshiriqlar ── */
  async topshiriqlar() {
    const r = await this.q<{ data: Topshiriq }>("SELECT data FROM topshiriq ORDER BY yaratilgan DESC");
    return r.map((x) => x.data);
  }
  async topshiriqQosh(t: Topshiriq) {
    await this.q(
      "INSERT INTO topshiriq (id, data, holat) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET data = $2, holat = $3",
      [t.id, t, t.holat],
    );
    return t;
  }
  async topshiriqYangila(id: string, o: Partial<Topshiriq>) {
    const bor = await this.topshiriqTop(id);
    if (!bor) return null;
    return this.topshiriqQosh({ ...bor, ...o });
  }
  async topshiriqTop(id: string) {
    const r = await this.q<{ data: Topshiriq }>("SELECT data FROM topshiriq WHERE id = $1", [id]);
    return r[0]?.data ?? null;
  }

  /* ── Partiyalar ── */
  async partiyalar() {
    const r = await this.q<{ data: Partiya }>(
      "SELECT data FROM partiya WHERE arxiv IS NOT TRUE ORDER BY yaratilgan DESC",
    );
    return r.map((x) => x.data);
  }
  async partiyaQosh(p: Partiya) {
    await this.q(
      "INSERT INTO partiya (id, data, qr_token, holat, arxiv) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO UPDATE SET data = $2, qr_token = $3, holat = $4, arxiv = $5",
      [p.id, p, p.qrToken, p.joriyBosqichId, p.arxiv ?? false],
    );
    return p;
  }
  async partiyaYangila(id: string, o: Partial<Partiya>) {
    const bor = await this.partiyaTop(id);
    if (!bor) return null;
    return this.partiyaQosh({ ...bor, ...o });
  }
  async partiyaTop(id: string) {
    const r = await this.q<{ data: Partiya }>("SELECT data FROM partiya WHERE id = $1", [id]);
    return r[0]?.data ?? null;
  }
  async partiyaQrTop(token: string) {
    const r = await this.q<{ data: Partiya }>("SELECT data FROM partiya WHERE qr_token = $1", [token]);
    return r[0]?.data ?? null;
  }

  /* ── Sifat ── */
  async sifatlar(partiyaId?: string) {
    const r = partiyaId
      ? await this.q<{ data: SifatTekshiruv }>("SELECT data FROM sifat WHERE partiya_id = $1 ORDER BY data->>'vaqt' DESC", [partiyaId])
      : await this.q<{ data: SifatTekshiruv }>("SELECT data FROM sifat ORDER BY data->>'vaqt' DESC");
    return r.map((x) => x.data);
  }
  async sifatQosh(s: SifatTekshiruv) {
    await this.q("INSERT INTO sifat (id, data, partiya_id) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET data = $2", [s.id, s, s.partiyaId]);
    return s;
  }

  /* ── Ombor ── */
  async omborYozuvlari() {
    const r = await this.q<{ data: OmborYozuvi }>("SELECT data FROM ombor ORDER BY data->>'vaqt' DESC");
    return r.map((x) => x.data);
  }
  async omborQosh(o: OmborYozuvi) {
    await this.q("INSERT INTO ombor (id, data) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET data = $2", [o.id, o]);
    return o;
  }

  /* ── Jo'natish ── */
  async jonatishlar(partiyaId?: string) {
    const r = partiyaId
      ? await this.q<{ data: Jonatish }>("SELECT data FROM jonatish WHERE partiya_id = $1 ORDER BY data->>'vaqt' DESC", [partiyaId])
      : await this.q<{ data: Jonatish }>("SELECT data FROM jonatish ORDER BY data->>'vaqt' DESC");
    return r.map((x) => x.data);
  }
  async jonatishQosh(j: Jonatish) {
    await this.q("INSERT INTO jonatish (id, data, partiya_id) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET data = $2", [j.id, j, j.partiyaId]);
    return j;
  }
  async jonatishYangila(id: string, o: Partial<Jonatish>) {
    const r = await this.q<{ data: Jonatish }>("SELECT data FROM jonatish WHERE id = $1", [id]);
    const bor = r[0]?.data;
    if (!bor) return null;
    return this.jonatishQosh({ ...bor, ...o });
  }

  /* ── Audit ── */
  async auditYoz(a: AuditYozuvi) {
    await this.q("INSERT INTO audit (id, data, obyekt_id) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [a.id, a, a.obyektId]);
  }
  async auditlar(obyektId?: string, limit = 200) {
    const r = obyektId
      ? await this.q<{ data: AuditYozuvi }>("SELECT data FROM audit WHERE obyekt_id = $1 ORDER BY vaqt DESC LIMIT $2", [obyektId, limit])
      : await this.q<{ data: AuditYozuvi }>("SELECT data FROM audit ORDER BY vaqt DESC LIMIT $1", [limit]);
    return r.map((x) => x.data);
  }

  /* ── Bosqichlar ── */
  async bosqichlar() {
    const { STANDART_BOSQICHLAR } = await import("../../src/shared/ishlab.ts");
    const r = await this.q<{ qiymat: BosqichTuri[] }>("SELECT qiymat FROM sozlama WHERE kalit = 'bosqichlar'");
    return r[0]?.qiymat ?? [...STANDART_BOSQICHLAR];
  }
  async bosqichlarniSaqla(b: BosqichTuri[]) {
    await this.q(
      "INSERT INTO sozlama (kalit, qiymat) VALUES ('bosqichlar', $1) ON CONFLICT (kalit) DO UPDATE SET qiymat = $1",
      [b],
    );
  }

  async salomatlik() {
    try {
      const r = await this.q<{ n: string }>("SELECT count(*)::text AS n FROM partiya");
      return { ok: true, batafsil: `postgres · ${r[0]?.n ?? 0} partiya` };
    } catch (e) {
      return { ok: false, batafsil: `postgres xato: ${(e as Error).message}` };
    }
  }
}

/* ═══════════════════════ TANLASH ═══════════════════════ */

let joriy: Saqlash | null = null;

/**
 * Saqlash qatlamini olish.
 * `DATABASE_URL` bo'lsa Postgres, aks holda xotira.
 */
export function saqlash(): Saqlash {
  if (joriy) return joriy;
  const url = (process.env.DATABASE_URL ?? "").trim();
  if (url) {
    try {
      joriy = new PostgresSaqlash(url);
      return joriy;
    } catch (e) {
      console.error("[saqlash] postgres ulanmadi, xotiraga o'tildi:", (e as Error).message);
    }
  }
  joriy = new XotiraSaqlash();
  return joriy;
}
