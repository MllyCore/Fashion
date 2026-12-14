/**
 * ATELIER.OS — Fayl saqlash (server)
 * ==================================
 *
 * MUAMMO: topshiriq oqimi zavodga **haqiqiy fayl** yuborishi kerak
 * (job.json + preview.pdf + cut.dxf). Eski `ZavodOynasi` paketni
 * brauzerda yasab, darhol yuborardi — lekin serverda saqlanmaydi.
 * Natijada «topshiriq» yaratilib, keyin zavodga yuborilganda fayl
 * yo'q bo'lib qoladi.
 *
 * YECHIM: ikki orqa tomon, bitta interfeys:
 *
 *   1. `Baza`   — fayl bayti bazada (bytea). Kichik fayllar uchun
 *      qulay: alohida obyekt saqlash (S3) shart emas. 50 MB gacha
 *      ishlaydi, lekin katta hajmda baza shishadi.
 *   2. `Xotira` — baza yo'q bo'lsa. Demo rejim.
 *
 * ⚠️ HALOL CHEGARA: ishlab chiqarishda **S3/R2** kerak. Baza ichida
 * 50 MB fayllar saqlash PostgreSQL uchun to'g'ri yechim emas (vacuum,
 * backup hajmi, WAL). Kodda `S3` uchun joy qoldirilgan, lekin
 * amalga oshirilmagan — buni yozib qo'yamiz, yashirmaymiz.
 */

import { createHash } from "node:crypto";

export interface SaqlanganFayl {
  id: string;
  nom: string;
  tur: string;
  hajmBayt: number;
  sha256: string;
  yuklanganVaqt: string;
}

export interface FaylSaqlash {
  tur: "baza" | "xotira";
  /** Faylni saqlash — bayt massivi */
  saqla(nom: string, baytlar: Buffer, tur?: string): Promise<SaqlanganFayl>;
  /** Faylni olish */
  ol(id: string): Promise<{ meta: SaqlanganFayl; baytlar: Buffer } | null>;
  /** Faylni o'chirish */
  ochir(id: string): Promise<boolean>;
}

/** Kengaytmadan MIME turini aniqlash */
export function mimeTuri(nom: string): string {
  const i = nom.lastIndexOf(".");
  const k = i > 0 ? nom.slice(i + 1).toLowerCase() : "";
  const xarita: Record<string, string> = {
    dxf: "application/dxf",
    pdf: "application/pdf",
    json: "application/json",
    glb: "model/gltf-binary",
    gltf: "model/gltf+json",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    zip: "application/zip",
    csv: "text/csv",
    txt: "text/plain",
    svg: "image/svg+xml",
    plt: "application/octet-stream",
    ai: "application/illustrator",
    eps: "application/postscript",
  };
  return xarita[k] ?? "application/octet-stream";
}

/* ═══════════════════════ XOTIRA ═══════════════════════ */

class XotiraFayllar implements FaylSaqlash {
  tur: "xotira" = "xotira";
  private xarita = new Map<string, { meta: SaqlanganFayl; baytlar: Buffer }>();

  async saqla(nom: string, baytlar: Buffer, tur?: string): Promise<SaqlanganFayl> {
    const sha = createHash("sha256").update(baytlar).digest("hex");
    const meta: SaqlanganFayl = {
      id: sha.slice(0, 24),
      nom,
      tur: tur ?? mimeTuri(nom),
      hajmBayt: baytlar.length,
      sha256: sha,
      yuklanganVaqt: new Date().toISOString(),
    };
    this.xarita.set(meta.id, { meta, baytlar });
    return meta;
  }

  async ol(id: string) {
    return this.xarita.get(id) ?? null;
  }

  async ochir(id: string) {
    return this.xarita.delete(id);
  }
}

/* ═══════════════════════ BAZA (Postgres bytea) ═══════════════════════ */

class BazaFayllar implements FaylSaqlash {
  tur: "baza" = "baza";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private pool: any;
  private tayyor = false;

  constructor(url: string) {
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
      CREATE TABLE IF NOT EXISTS fayl (
        id TEXT PRIMARY KEY,
        nom TEXT NOT NULL,
        tur TEXT NOT NULL,
        hajm INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        bayt BYTEA NOT NULL,
        yaratilgan TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS fayl_sha_idx ON fayl (sha256);
    `);
    this.tayyor = true;
  }

  async saqla(nom: string, baytlar: Buffer, tur?: string): Promise<SaqlanganFayl> {
    await this.init();
    const sha = createHash("sha256").update(baytlar).digest("hex");
    const rid = sha.slice(0, 24);

    /* Idempotentlik: bir xil SHA bo'lsa qayta yozmaymiz */
    const bor = await this.pool.query("SELECT id FROM fayl WHERE id = $1", [rid]);
    if (bor.rowCount > 0) {
      const m = await this.ol(rid);
      if (m) return m.meta;
    }

    const meta: SaqlanganFayl = {
      id: rid,
      nom,
      tur: tur ?? mimeTuri(nom),
      hajmBayt: baytlar.length,
      sha256: sha,
      yuklanganVaqt: new Date().toISOString(),
    };
    await this.pool.query(
      "INSERT INTO fayl (id, nom, tur, hajm, sha256, bayt) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING",
      [meta.id, meta.nom, meta.tur, meta.hajmBayt, meta.sha256, baytlar],
    );
    return meta;
  }

  async ol(id: string) {
    await this.init();
    const r = await this.pool.query("SELECT id, nom, tur, hajm, sha256, yaratilgan, bayt FROM fayl WHERE id = $1", [id]);
    const q = r.rows[0];
    if (!q) return null;
    return {
      meta: {
        id: q.id,
        nom: q.nom,
        tur: q.tur,
        hajmBayt: q.hajm,
        sha256: q.sha256,
        yuklanganVaqt: new Date(q.yaratilgan).toISOString(),
      } as SaqlanganFayl,
      baytlar: q.bayt as Buffer,
    };
  }

  async ochir(id: string) {
    await this.init();
    const r = await this.pool.query("DELETE FROM fayl WHERE id = $1", [id]);
    return (r.rowCount ?? 0) > 0;
  }
}

/* ═══════════════════════ TANLASH ═══════════════════════ */

let joriy: FaylSaqlash | null = null;

export function faylSaqlash(): FaylSaqlash {
  if (joriy) return joriy;
  const url = (process.env.DATABASE_URL ?? "").trim();
  if (url) {
    try {
      joriy = new BazaFayllar(url);
      return joriy;
    } catch (e) {
      console.error("[fayllar] baza ulanmadi, xotiraga o'tildi:", (e as Error).message);
    }
  }
  joriy = new XotiraFayllar();
  return joriy;
}

/* ═══════════════════════ YUKLASH PARSERI ═══════════════════════ */

/**
 * multipart/form-data ni o'qish — fayl yuklash uchun.
 *
 * Vercel Functions'da `request.formData()` mavjud, lekin Node handler
 * (IncomingMessage) uchun o'zimiz parse qilamiz. Bu qism **minimal**:
 * faqat `name` va fayl bayti kerak, boshqa maydonlar tashlab yuboriladi.
 *
 * ⚠️ Bu to'liq RFC 7578 parser emas. Fayl nomi va bayti uchun
 * yetarli, lekin juda murakkab multipart (ichma-ich, kodlash)
 * holatlarda ishlamasligi mumkin. Ishlab chiqarishda `busboy`
 * yoki `formidable` ishlatilishi tavsiya etiladi.
 */
export async function multipartOqi(
  chegara: string,
  baytlar: Buffer,
): Promise<{ nom: string; faylNom: string; tur: string; data: Buffer }[]> {
  const natija: { nom: string; faylNom: string; tur: string; data: Buffer }[] = [];
  const ajratgich = Buffer.from(`--${chegara}`);
  const qismlar = ayir(baytlar, ajratgich);

  for (const qism of qismlar) {
    const sarlavhaTugash = qism.indexOf("\r\n\r\n");
    if (sarlavhaTugash < 0) continue;
    const sarlavha = qism.subarray(0, sarlavhaTugash).toString("utf8");
    let data = qism.subarray(sarlavhaTugash + 4);
    /* Oxirgi \r\n ni olib tashlaymiz */
    if (data.length >= 2 && data[data.length - 2] === 13 && data[data.length - 1] === 10) {
      data = data.subarray(0, data.length - 2);
    }
    const nomM = /name="([^"]*)"/i.exec(sarlavha);
    if (!nomM) continue;
    const faylM = /filename="([^"]*)"/i.exec(sarlavha);
    if (!faylM) continue;   // fayl emas — tashlab yuboramiz
    const turM = /Content-Type:\s*([^\r\n]+)/i.exec(sarlavha);

    natija.push({
      nom: nomM[1],
      faylNom: faylM[1],
      tur: turM ? turM[1].trim() : mimeTuri(faylM[1]),
      data,
    });
  }
  return natija;
}

/** Buffer'ni ajratgich bo'yicha bo'lish */
function ayir(buf: Buffer, ajratgich: Buffer): Buffer[] {
  const natija: Buffer[] = [];
  let boshlanish = 0;
  while (true) {
    const idx = buf.indexOf(ajratgich, boshlanish);
    if (idx < 0) break;
    if (boshlanish > 0) {
      natija.push(buf.subarray(boshlanish, idx));
    }
    boshlanish = idx + ajratgich.length + 2; // \r\n
  }
  return natija;
}

/** Content-Type sarlavhasidan chegara (boundary) olish */
export function chegaraOl(contentType: string | undefined): string | null {
  if (!contentType) return null;
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  return m ? (m[1] ?? m[2] ?? "").trim() : null;
}
