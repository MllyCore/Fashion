/**
 * ATELIER.OS — Ishlab chiqarish API (Vercel Function)
 * ==================================================
 *
 * MANZILLAR
 * ---------
 *   POST   /api/ish?yol=auth/kirish          — tizimga kirish (token oladi)
 *   GET    /api/ish?yol=auth/men             — joriy sessiya
 *   POST   /api/ish?yol=demo/yukla           — demo ssenariyni yuklash
 *   GET    /api/ish?yol=salomatlik           — holat (saqlash turi)
 *
 *   GET    /api/ish?yol=topshiriq            — ro'yxat
 *   POST   /api/ish?yol=topshiriq            — yaratish
 *   GET    /api/ish?yol=topshiriq&id=…       — bitta
 *   PATCH  /api/ish?yol=topshiriq&id=…       — tahrirlash
 *   POST   /api/ish?yol=topshiriq&id=…&amal=holat — holat o'zgartirish
 *
 *   GET    /api/ish?yol=partiya              — ro'yxat
 *   POST   /api/ish?yol=partiya              — yaratish
 *   GET    /api/ish?yol=partiya&id=…         — bitta (to'liq: sifat, jo'natish)
 *   PATCH  /api/ish?yol=partiya&id=…         — tahrirlash
 *   POST   /api/ish?yol=partiya&id=…&amal=bosqich — bosqich o'zgartirish
 *
 *   GET    /api/ish?yol=sifat&partiya=…      — tekshiruvlar
 *   POST   /api/ish?yol=sifat                — yozish
 *   GET    /api/ish?yol=ombor                — yozuvlar
 *   POST   /api/ish?yol=ombor                — kirim/chiqim
 *   GET    /api/ish?yol=jonatish&…           — jo'natishlar
 *   POST   /api/ish?yol=jonatish             — jo'natish yaratish
 *   GET    /api/ish?yol=audit&obyekt=…       — audit jurnali
 *   GET    /api/ish?yol=hisobot              — rahbar hisoboti
 *   GET    /api/ish?yol=qr&token=…           — QR sahifasi (ommaviy, auth yo'q)
 *
 * NEGA BITTA FAYL
 * ---------------
 * Vercel'da har fayl = har endpoint. 20 ta fayl o'rniga bitta router:
 * · umumiy autentifikatsiya, CORS, xato qayta ishlash bir joyda;
 * · route qo'shish uchun deploy konfiguratsiyasi kerak emas;
 * · `?yol=` naqsh `api/zavod.ts` bilan bir xil — izchil.
 */

import type { IncomingMessage, ServerResponse } from "node:http";
import {
  type Topshiriq, type Partiya, type SifatTekshiruv, type OmborYozuvi,
  type Jonatish, type FaylMeta, type TopshiriqHolati, type Rol,
  type BosqichTuri, type Xodim,
  TOPSHIRIQ_HOLAT_NOMI, ROLLAR, STANDART_BOSQICHLAR,
  raqamYasash, qrTokenYasash,
} from "../src/shared/ishlab.ts";
import { saqlash } from "./_lib/saqlash.ts";
import {
  yubor, cors, sessiyaOl, ruxsatTekshir, tokenYasash,
} from "./_lib/auth.ts";
import {
  id, hozir, holatniOzgartir, fayllarniTekshir, ozgarishlarniTop,
  auditYasa, bosqichgaOt, sifatniTekshir, qoldiqHisobla, manfiyQoldiqlar,
  jonatishniTekshir, hisobotYasa, MAKS_FAYL_BAYT, kengaytma,
} from "./_lib/domain.ts";
import { faylSaqlash, multipartOqi, chegaraOl } from "./_lib/fayllar.ts";
import { topshiriqniZavodgaYubor, allaqachonYuborilganmi, zavodKonfig } from "./_lib/zavod.ts";

/* ═══════════════════════ TIPLAR ═══════════════════════ */

interface So_rov extends IncomingMessage {
  query?: Record<string, string | string[]>;
  body?: unknown;
}
type Javob = ServerResponse;

/** Body'ni o'qish — Vercel ham oldindan parse qilishi, ham xom bo'lishi mumkin */
async function tananiOl(req: So_rov): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === "object") return req.body as Record<string, unknown>;
  const bolaklar: Buffer[] = [];
  for await (const b of req) bolaklar.push(Buffer.from(b));
  const matn = Buffer.concat(bolaklar).toString("utf8");
  if (!matn) return {};
  try {
    return JSON.parse(matn) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function q(req: So_rov, kalit: string): string | undefined {
  const v = req.query?.[kalit];
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() || undefined;
}

const matn = (v: unknown, standart = ""): string =>
  typeof v === "string" ? v.trim() : standart;

const son = (v: unknown, standart = 0): number => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : standart;
};

const mantiqiy = (v: unknown): boolean => v === true || v === "true" || v === 1;

/* ═══════════════════════ ASOSIY ═══════════════════════ */

export default async function handler(req: So_rov, res: Javob) {
  if (cors(req, res)) {
    res.statusCode = 204;
    res.end();
    return;
  }

  const db = saqlash();
  const yol = q(req, "yol") ?? "";
  const id_ = q(req, "id");
  const amal = q(req, "amal");
  const usul = (req.method ?? "GET").toUpperCase();

  try {
    /* ─────────── SALOMATLIK (auth yo'q) ─────────── */
    if (yol === "salomatlik") {
      const s = await db.salomatlik();
      yubor(res, s.ok ? 200 : 503, {
        ok: s.ok,
        data: {
          saqlash: db.tur,
          batafsil: s.batafsil,
          /** Ishlab chiqarishga tayyormi */
          ishlabChiqarishgaTayyor: db.tur === "postgres",
          ogoh: db.tur === "xotira"
            ? "DATABASE_URL yo'q — ma'lumot server qayta ishga tushganda yo'qoladi. Demo rejim."
            : null,
        },
      });
      return;
    }

    /* ─────────── AUTH ─────────── */
    if (yol === "auth/kirish") {
      if (usul !== "POST") return yubor(res, 405, { ok: false, xato: "POST kerak" });
      const body = await tananiOl(req);
      const nom = matn(body.nom);
      if (nom.length < 2) {
        return yubor(res, 400, { ok: false, xato: "Ism kamida 2 belgidan iborat bo'lsin", xatolar: { nom: "Ism kiriting" } });
      }

      const xodimlar = await db.xodimlar();
      let xodim = xodimlar.find((x) => x.ism.toLowerCase() === nom.toLowerCase());

      if (!xodim) {
        /* Birinchi foydalanuvchi — admin. Keyingilari koruvchi bo'lib qo'shiladi. */
        const birinchi = xodimlar.length === 0;
        const rolIstagan = matn(body.rol) as Rol;
        const rol: Rol = birinchi
          ? "admin"
          : ROLLAR.includes(rolIstagan) ? rolIstagan : "koruvchi";

        xodim = {
          id: id(),
          ism: nom,
          rol,
          faol: true,
          yaratilganVaqt: hozir(),
        };

        /* Faqat admin yangi xodim qo'sha oladi. Birinchisi bundan mustasno. */
        if (!birinchi) {
          const s = sessiyaOl(req);
          if (!s || s.rol !== "admin") {
            return yubor(res, 403, {
              ok: false,
              xato: birinchi
                ? "Xato"
                : "Yangi foydalanuvchi qo'shish uchun administrator ruxsati kerak",
            });
          }
          const audit = auditYasa(s.id, s.nom, "xodim", xodim.id, "yaratildi", [
            { maydon: "ism", eski: null, yangi: nom },
            { maydon: "rol", eski: null, yangi: rol },
          ]);
          await db.auditYoz(audit);
        }

        await db.xodimQosh(xodim);
      }

      if (!xodim.faol) {
        return yubor(res, 403, { ok: false, xato: "Foydalanuvchi faol emas" });
      }

      const token = tokenYasash({ id: xodim.id, rol: xodim.rol, nom: xodim.ism });
      return yubor(res, 200, {
        ok: true,
        data: { token, xodim, yangi: xodimlar.length === 0 },
      });
    }

    if (yol === "auth/men") {
      const s = sessiyaOl(req);
      if (!s) return yubor(res, 401, { ok: false, xato: "Sessiya yo'q" });
      const xodim = await db.xodimTop(s.id);
      if (!xodim) return yubor(res, 401, { ok: false, xato: "Xodim topilmadi" });
      return yubor(res, 200, { ok: true, data: xodim });
    }

    /* ─────────── FAYL YUKLASH ─────────── */
    if (yol === "fayl/yukla") {
      if (usul !== "POST") return yubor(res, 405, { ok: false, xato: "POST kerak" });
      const s = ruxsatTekshir(req, res, "topshiriq.yaratish");
      if (!s) return;

      const chegara = chegaraOl(req.headers["content-type"] as string | undefined);
      if (!chegara) {
        return yubor(res, 400, {
          ok: false,
          xato: "multipart/form-data kutilgan — Content-Type da boundary yo'q",
        });
      }

      /* Xom baytlarni o'qish */
      const bolaklar: Buffer[] = [];
      let jami = 0;
      for await (const b of req) {
        const buf = Buffer.from(b);
        jami += buf.length;
        if (jami > MAKS_FAYL_BAYT) {
          return yubor(res, 413, {
            ok: false,
            xato: `Fayl juda katta — maksimum ${(MAKS_FAYL_BAYT / 1024 / 1024).toFixed(0)} MB`,
          });
        }
        bolaklar.push(buf);
      }

      const qismlar = await multipartOqi(chegara, Buffer.concat(bolaklar));
      if (!qismlar.length) {
        return yubor(res, 400, { ok: false, xato: "Fayl topilmadi (form-data da file qismi yo'q)" });
      }

      const db = faylSaqlash();
      const saqlangan: FaylMeta[] = [];

      for (const q of qismlar) {
        const tur = kengaytma(q.faylNom);
        if (!tur) {
          return yubor(res, 400, { ok: false, xato: `Fayl kengaytmasi yo'q: ${q.faylNom}` });
        }
        const meta = await db.saqla(q.faylNom, q.data, q.tur);
        saqlangan.push({
          id: meta.id,
          nom: q.faylNom,
          tur,
          hajmBayt: meta.hajmBayt,
          yuklanganVaqt: meta.yuklanganVaqt,
          tekshirilgan: true,
        });
      }

      return yubor(res, 201, {
        ok: true,
        data: saqlangan,
        saqlash: db.tur,
        ogoh: db.tur === "xotira"
          ? "Fayl xotirada — server qayta ishga tushsa yo'qoladi. DATABASE_URL qo'shing."
          : undefined,
      });
    }

    /* ─────────── FAYL YUKLAB OLISH ─────────── */
    if (yol === "fayl/ol") {
      const s = ruxsatTekshir(req, res, "topshiriq.korish");
      if (!s) return;
      const faylId = q(req, "fayl");
      if (!faylId) return yubor(res, 400, { ok: false, xato: "fayl parametri kerak" });

      const db = faylSaqlash();
      const natija = await db.ol(faylId);
      if (!natija) return yubor(res, 404, { ok: false, xato: "Fayl topilmadi" });

      res.statusCode = 200;
      res.setHeader("Content-Type", natija.meta.tur);
      res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(natija.meta.nom)}"`);
      res.setHeader("Content-Length", String(natija.meta.hajmBayt));
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.end(natija.baytlar);
      return;
    }

    /* ─────────── ZAVOD HOLATI (kalit bormi — brauzerga aytmaydi kalitni) ─────────── */
    if (yol === "zavod/holat") {
      const s = ruxsatTekshir(req, res, "topshiriq.korish");
      if (!s) return;
      const k = zavodKonfig();
      return yubor(res, 200, {
        ok: true,
        data: {
          /** Kalit bormi — faqat boolean, qiymat EMAS */
          sozlangan: k.bor,
          manzil: k.manzil,
          izoh: k.bor
            ? "Zavod kaliti serverda sozlangan — yuborish mumkin"
            : "FACTORY_API_KEY yo'q — yuborish demo rejimda ishlaydi",
        },
      });
    }

    /* ─────────── OMMAVIY QR SAHIFASI (auth yo'q, maxfiy ma'lumot yo'q) ─────────── */
    if (yol === "qr") {
      const token = q(req, "token");
      if (!token) return yubor(res, 400, { ok: false, xato: "QR token yo'q" });
      const p = await db.partiyaQrTop(token);
      if (!p || p.arxiv) {
        return yubor(res, 404, {
          ok: false,
          xato: "QR kod yaroqsiz yoki bekor qilingan. Partiya topilmadi.",
        });
      }

      const bosqichlar = await db.bosqichlar();
      const tartib = [...bosqichlar].sort((a, b) => a.tartib - b.tartib);
      const joriy = tartib.find((b) => b.id === p.joriyBosqichId);

      /* ⚠️ OMMAVIY: faqat status ma'lumoti. Mijoz, masul xodim,
         muddat, narx, izoh — CHIQMAYDI. */
      return yubor(res, 200, {
        ok: true,
        data: {
          partiyaRaqam: p.raqam,
          modelNomi: p.modelNomi,
          joriyBosqich: joriy?.nom ?? "Noma'lum",
          joriyBosqichId: p.joriyBosqichId,
          bosqichlar: tartib.map((b) => ({
            nom: b.nom,
            tugagan: b.tartib < (joriy?.tartib ?? 0),
            joriy: b.id === p.joriyBosqichId,
          })),
          rejaMiqdor: p.rejaMiqdor,
          haqiqiyMiqdor: p.haqiqiyMiqdor ?? 0,
          yangilangan: p.yangilanganVaqt,
        },
      });
    }

    /* ═══════════ BARCHA QOLGANLARI — AUTH KERAK ═══════════ */

    if (yol === "topshiriq") {
      /* ── Ro'yxat ── */
      if (usul === "GET" && !id_) {
        const s = ruxsatTekshir(req, res, "topshiriq.korish");
        if (!s) return;
        const hammasi = await db.topshiriqlar();
        return yubor(res, 200, { ok: true, data: hammasi });
      }

      /* ── Bitta ── */
      if (usul === "GET" && id_) {
        const s = ruxsatTekshir(req, res, "topshiriq.korish");
        if (!s) return;
        const t = await db.topshiriqTop(id_);
        if (!t) return yubor(res, 404, { ok: false, xato: "Topshiriq topilmadi" });
        const audit = await db.auditlar(id_, 100);
        return yubor(res, 200, { ok: true, data: { topshiriq: t, audit } });
      }

      /* ── Yaratish ── */
      if (usul === "POST" && !id_ && !amal) {
        const s = ruxsatTekshir(req, res, "topshiriq.yaratish");
        if (!s) return;
        const body = await tananiOl(req);

        const fayllar = Array.isArray(body.fayllar) ? (body.fayllar as FaylMeta[]) : [];
        const tekshiruv = fayllarniTekshir(fayllar);

        const miqdor = son(body.miqdor);
        if (miqdor <= 0) {
          return yubor(res, 400, {
            ok: false, xato: "Miqdor 0 dan katta bo'lishi kerak",
            xatolar: { miqdor: "Miqdorni kiriting" },
          });
        }
        if (!matn(body.modelNomi)) {
          return yubor(res, 400, {
            ok: false, xato: "Mahsulot modeli ko'rsatilmagan",
            xatolar: { modelNomi: "Model nomini kiriting" },
          });
        }

        const mavjud = await db.topshiriqlar();
        const yil = new Date().getFullYear();
        const shuYil = mavjud.filter((t) => t.raqam.includes(`-${yil}-`)).length;

        const yangi: Topshiriq = {
          id: id(),
          raqam: raqamYasash("ATL", shuYil + 1, yil),
          holat: "yangi",
          egasiId: s.id,
          egasiNomi: s.nom,
          modelNomi: matn(body.modelNomi),
          modelKodi: matn(body.modelKodi),
          razmerlar: (body.razmerlar as Record<string, number>) ?? {},
          miqdor,
          fayllar,
          izoh: matn(body.izoh) || undefined,
          yaratilganVaqt: hozir(),
          yangilanganVaqt: hozir(),
        };

        await db.topshiriqQosh(yangi);
        await db.auditYoz(auditYasa(s.id, s.nom, "topshiriq", yangi.id, "yaratildi", [
          { maydon: "raqam", eski: null, yangi: yangi.raqam },
          { maydon: "modelNomi", eski: null, yangi: yangi.modelNomi },
          { maydon: "miqdor", eski: null, yangi: miqdor },
        ]));

        return yubor(res, 201, {
          ok: true,
          data: yangi,
          /** Fayl muammosi bo'lsa ham yaratildi, lekin ogoh */
          ogoh: tekshiruv.ok ? undefined : tekshiruv.xabar,
        });
      }

      /* ── Tahrirlash ── */
      if (usul === "PATCH" && id_) {
        const s = ruxsatTekshir(req, res, "topshiriq.yaratish");
        if (!s) return;
        const bor = await db.topshiriqTop(id_);
        if (!bor) return yubor(res, 404, { ok: false, xato: "Topshiriq topilmadi" });
        if (bor.holat === "qabulQilindi") {
          return yubor(res, 409, { ok: false, xato: "Qabul qilingan topshiriqni tahrirlab bo'lmaydi" });
        }
        const body = await tananiOl(req);
        const ozgarish: Partial<Topshiriq> = {};
        for (const k of ["modelNomi", "modelKodi", "izoh", "razmerlar", "fayllar"] as const) {
          if (k in body) (ozgarish as Record<string, unknown>)[k] = body[k];
        }
        if ("miqdor" in body) {
          const m = son(body.miqdor);
          if (m <= 0) return yubor(res, 400, { ok: false, xato: "Miqdor 0 dan katta bo'lsin" });
          ozgarish.miqdor = m;
        }
        ozgarish.yangilanganVaqt = hozir();

        const yangilangan = await db.topshiriqYangila(id_, ozgarish);
        const farq = ozgarishlarniTop(bor as unknown as Record<string, unknown>, ozgarish);
        if (farq.length) {
          await db.auditYoz(auditYasa(s.id, s.nom, "topshiriq", id_, "yangilandi", farq));
        }
        return yubor(res, 200, { ok: true, data: yangilangan });
      }

      /* ── Zavodga yuborish ── */
      if (usul === "POST" && id_ && amal === "zavodga") {
        const s = ruxsatTekshir(req, res, "topshiriq.qabul");
        if (!s) return;

        const t = await db.topshiriqTop(id_);
        if (!t) return yubor(res, 404, { ok: false, xato: "Topshiriq topilmadi" });
        if (t.holat !== "qabulQilindi") {
          return yubor(res, 409, {
            ok: false,
            xato: `Zavodga faqat qabul qilingan topshiriq yuboriladi (hozir: ${TOPSHIRIQ_HOLAT_NOMI[t.holat] ?? t.holat})`,
          });
        }

        /* Takroriy himoya */
        const bor = await allaqachonYuborilganmi(t);
        if (bor.yuborilgan) {
          return yubor(res, 200, {
            ok: true,
            data: t,
            takroriy: true,
            xabar: `Bu topshiriq allaqachon yuborilgan${bor.orderId ? ` (zavod ish raqami: ${bor.orderId})` : ""}`,
          });
        }

        const natija = await topshiriqniZavodgaYubor(t, s.id, "atlier-os");

        /* Natijani topshiriqqa yozish */
        const yangilangan = await db.topshiriqYangila(id_, {
          ...(natija.orderId ? {
            zavodOrderId: natija.orderId,
            zavodYuborilganVaqt: natija.qabulVaqti ?? hozir(),
            zavodHolati: natija.holat,
            zavodIshHolati: natija.ishHolati,
          } : {
            zavodHolati: natija.holat,
          }),
          yangilanganVaqt: hozir(),
        } as Partial<Topshiriq>);

        await db.auditYoz(auditYasa(
          s.id, s.nom, "topshiriq", id_,
          natija.holat === "qabulQilindi" ? "zavod.yuborildi" : "zavod.xato",
          [
            { maydon: "zavodHolati", eski: null, yangi: natija.holat },
            ...(natija.orderId ? [{ maydon: "zavodOrderId", eski: null, yangi: natija.orderId }] : []),
            { maydon: "yuborilganlar", eski: null, yangi: natija.yuborilganlar ?? [] },
            ...(natija.idempotentlikKaliti
              ? [{ maydon: "idempotentlikKaliti", eski: null, yangi: natija.idempotentlikKaliti }]
              : []),
          ],
          natija.xabar,
        ));

        const kod = natija.holat === "qabulQilindi" ? 200
          : natija.holat === "demo" ? 200
          : natija.holat === "radEtildi" ? 422
          : 502;

        return yubor(res, kod, {
          ok: natija.holat === "qabulQilindi" || natija.holat === "demo",
          data: yangilangan,
          natija,
        });
      }

      /* ── Holat o'zgartirish ── */
      if (usul === "POST" && id_ && amal === "holat") {
        const body = await tananiOl(req);
        const yangi = matn(body.holat) as TopshiriqHolati;
        const sabab = matn(body.sabab) || undefined;

        const harakat = yangi === "qabulQilindi" ? "topshiriq.qabul"
          : yangi === "radEtildi" ? "topshiriq.rad"
          : "topshiriq.holat";
        const s = ruxsatTekshir(req, res, harakat);
        if (!s) return;

        const bor = await db.topshiriqTop(id_);
        if (!bor) return yubor(res, 404, { ok: false, xato: "Topshiriq topilmadi" });

        const natija = holatniOzgartir(bor, yangi, sabab, s.id, s.nom);
        if (!natija.ok) return yubor(res, 409, { ok: false, xato: natija.xato });

        const yangilangan = await db.topshiriqYangila(id_, {
          holat: yangi,
          qarorKimId: s.id,
          qarorKimNomi: s.nom,
          qarorVaqt: hozir(),
          qarorSabab: sabab,
          yangilanganVaqt: hozir(),
        });

        await db.auditYoz(auditYasa(s.id, s.nom, "topshiriq", id_, "holat", [
          { maydon: "holat", eski: bor.holat, yangi },
          { maydon: "sabab", eski: bor.qarorSabab ?? null, yangi: sabab ?? null },
        ], `${TOPSHIRIQ_HOLAT_NOMI[bor.holat as TopshiriqHolati] ?? bor.holat} → ${TOPSHIRIQ_HOLAT_NOMI[yangi as TopshiriqHolati] ?? yangi}`));

        return yubor(res, 200, { ok: true, data: yangilangan });
      }
    }

    /* ═══════════ PARTIYA ═══════════ */
    if (yol === "partiya") {
      if (usul === "GET" && !id_) {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        const hammasi = await db.partiyalar();
        return yubor(res, 200, { ok: true, data: hammasi });
      }

      if (usul === "GET" && id_) {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        const p = await db.partiyaTop(id_);
        if (!p) return yubor(res, 404, { ok: false, xato: "Partiya topilmadi" });
        const [sifat, jonatish, audit, bosqichlar] = await Promise.all([
          db.sifatlar(id_), db.jonatishlar(id_), db.auditlar(id_, 100), db.bosqichlar(),
        ]);
        return yubor(res, 200, { ok: true, data: { partiya: p, sifat, jonatish, audit, bosqichlar } });
      }

      if (usul === "POST" && !id_) {
        const s = ruxsatTekshir(req, res, "partiya.yaratish");
        if (!s) return;
        const body = await tananiOl(req);

        const reja = son(body.rejaMiqdor);
        if (reja <= 0) {
          return yubor(res, 400, {
            ok: false, xato: "Rejalashtirilgan miqdor kerak",
            xatolar: { rejaMiqdor: "Miqdorni kiriting" },
          });
        }
        if (!matn(body.modelNomi)) {
          return yubor(res, 400, {
            ok: false, xato: "Model nomi kerak", xatolar: { modelNomi: "Model nomini kiriting" },
          });
        }

        const mavjud = await db.partiyalar();
        const yil = new Date().getFullYear();
        const shuYil = mavjud.filter((p) => p.raqam.includes(`-${yil}-`)).length;
        const bosqichlar = await db.bosqichlar();
        const birinchi = [...bosqichlar].sort((a, b) => a.tartib - b.tartib)[0];

        const yangi: Partiya = {
          id: id(),
          raqam: raqamYasash("P", shuYil + 1, yil),
          qrToken: qrTokenYasash(),
          modelNomi: matn(body.modelNomi),
          modelKodi: matn(body.modelKodi),
          mijoz: matn(body.mijoz),
          rejaMiqdor: reja,
          haqiqiyMiqdor: 0,
          masulId: matn(body.masulId) || s.id,
          masulNomi: matn(body.masulNomi) || s.nom,
          muddat: matn(body.muddat) || new Date(Date.now() + 14 * 864e5).toISOString(),
          ustuvorlik: (matn(body.ustuvorlik) || "orta") as Partiya["ustuvorlik"],
          joriyBosqichId: birinchi?.id ?? "yangi",
          bosqichlar: [{
            bosqichId: birinchi?.id ?? "yangi",
            boshlandiVaqt: hozir(),
            masulId: matn(body.masulId) || s.id,
            masulNomi: matn(body.masulNomi) || s.nom,
            ozgartirganId: s.id,
            ozgartirganNomi: s.nom,
          }],
          topshiriqId: matn(body.topshiriqId) || undefined,
          loyihaId: matn(body.loyihaId) || undefined,
          fayllar: Array.isArray(body.fayllar) ? (body.fayllar as FaylMeta[]) : [],
          izoh: matn(body.izoh) || undefined,
          yaratilganVaqt: hozir(),
          yangilanganVaqt: hozir(),
        };

        await db.partiyaQosh(yangi);
        await db.auditYoz(auditYasa(s.id, s.nom, "partiya", yangi.id, "yaratildi", [
          { maydon: "raqam", eski: null, yangi: yangi.raqam },
          { maydon: "rejaMiqdor", eski: null, yangi: reja },
        ]));

        return yubor(res, 201, { ok: true, data: yangi });
      }

      if (usul === "PATCH" && id_) {
        const s = ruxsatTekshir(req, res, "partiya.tahrir");
        if (!s) return;
        const bor = await db.partiyaTop(id_);
        if (!bor) return yubor(res, 404, { ok: false, xato: "Partiya topilmadi" });

        const body = await tananiOl(req);
        const ozgarish: Partial<Partiya> = {};
        for (const k of [
          "modelNomi", "modelKodi", "mijoz", "muddat", "ustuvorlik",
          "masulId", "masulNomi", "izoh", "fayllar", "topshiriqId",
        ] as const) {
          if (k in body) (ozgarish as Record<string, unknown>)[k] = body[k];
        }
        if ("rejaMiqdor" in body) {
          const m = son(body.rejaMiqdor);
          if (m <= 0) return yubor(res, 400, { ok: false, xato: "Miqdor 0 dan katta bo'lsin" });
          ozgarish.rejaMiqdor = m;
        }
        if ("haqiqiyMiqdor" in body) {
          const m = son(body.haqiqiyMiqdor);
          if (m < 0) return yubor(res, 400, { ok: false, xato: "Miqdor manfiy bo'lmaydi" });
          ozgarish.haqiqiyMiqdor = m;
        }
        ozgarish.yangilanganVaqt = hozir();

        const yangilangan = await db.partiyaYangila(id_, ozgarish);
        const farq = ozgarishlarniTop(bor as unknown as Record<string, unknown>, ozgarish);
        if (farq.length) {
          await db.auditYoz(auditYasa(s.id, s.nom, "partiya", id_, "yangilandi", farq));
        }
        return yubor(res, 200, { ok: true, data: yangilangan });
      }

      /* ── Bosqich o'zgartirish ── */
      if (usul === "POST" && id_ && amal === "bosqich") {
        const s = ruxsatTekshir(req, res, "partiya.bosqich");
        if (!s) return;
        const body = await tananiOl(req);
        const maqsad = matn(body.bosqichId);
        if (!maqsad) return yubor(res, 400, { ok: false, xato: "bosqichId kerak" });

        const [bor, bosqichlar] = await Promise.all([db.partiyaTop(id_), db.bosqichlar()]);
        if (!bor) return yubor(res, 404, { ok: false, xato: "Partiya topilmadi" });

        const natija = bosqichgaOt(
          bor, maqsad, bosqichlar, s.id, s.nom,
          matn(body.masulId) || undefined,
          matn(body.masulNomi) || undefined,
          matn(body.izoh) || undefined,
        );
        if (!natija.ok || !natija.partiya) {
          return yubor(res, 409, { ok: false, xato: natija.xato });
        }

        const yangilangan = await db.partiyaYangila(id_, {
          joriyBosqichId: natija.partiya.joriyBosqichId,
          bosqichlar: natija.partiya.bosqichlar,
          yangilanganVaqt: natija.partiya.yangilanganVaqt,
        });

        await db.auditYoz(auditYasa(s.id, s.nom, "partiya", id_, "bosqich", [
          { maydon: "joriyBosqichId", eski: bor.joriyBosqichId, yangi: maqsad },
        ]));

        return yubor(res, 200, { ok: true, data: yangilangan });
      }
    }

    /* ═══════════ SIFAT ═══════════ */
    if (yol === "sifat") {
      if (usul === "GET") {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        const partiyaId = q(req, "partiya");
        return yubor(res, 200, { ok: true, data: await db.sifatlar(partiyaId) });
      }
      if (usul === "POST") {
        const s = ruxsatTekshir(req, res, "sifat.yozish");
        if (!s) return;
        const body = await tananiOl(req);
        const partiyaId = matn(body.partiyaId);
        if (!partiyaId) return yubor(res, 400, { ok: false, xato: "partiyaId kerak" });
        const p = await db.partiyaTop(partiyaId);
        if (!p) return yubor(res, 404, { ok: false, xato: "Partiya topilmadi" });

        const sifat: SifatTekshiruv = {
          id: id(),
          partiyaId,
          tekshirildi: son(body.tekshirildi),
          yaroqli: son(body.yaroqli),
          brak: son(body.brak),
          qaytaIshlash: son(body.qaytaIshlash),
          brakSababi: matn(body.brakSababi) || undefined,
          brakTuri: (matn(body.brakTuri) || undefined) as SifatTekshiruv["brakTuri"],
          tekshirganId: s.id,
          tekshirganNomi: s.nom,
          vaqt: hozir(),
          izoh: matn(body.izoh) || undefined,
        };

        const tekshiruv = sifatniTekshir(sifat);
        if (!tekshiruv.ok) {
          return yubor(res, 400, { ok: false, xato: tekshiruv.xato });
        }
        if (sifat.brak > 0 && !sifat.brakSababi) {
          return yubor(res, 400, {
            ok: false, xato: "Brak sababi majburiy",
            xatolar: { brakSababi: "Brak sababini yozing" },
          });
        }

        await db.sifatQosh(sifat);
        await db.auditYoz(auditYasa(s.id, s.nom, "sifat", sifat.id, "yaratildi", [
          { maydon: "tekshirildi", eski: null, yangi: sifat.tekshirildi },
          { maydon: "brak", eski: null, yangi: sifat.brak },
        ]));

        return yubor(res, 201, { ok: true, data: sifat, ogoh: tekshiruv.ogoh });
      }
    }

    /* ═══════════ OMBOR ═══════════ */
    if (yol === "ombor") {
      if (usul === "GET") {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        const yozuvlar = await db.omborYozuvlari();
        const qoldiqlar = qoldiqHisobla(yozuvlar);
        return yubor(res, 200, {
          ok: true,
          data: { yozuvlar, qoldiqlar, ogoh: manfiyQoldiqlar(qoldiqlar) },
        });
      }
      if (usul === "POST") {
        const body = await tananiOl(req);
        const harakat = matn(body.harakat) === "chiqim" ? "chiqim" : "kirim";
        const s = ruxsatTekshir(req, res, harakat === "kirim" ? "ombor.kirim" : "ombor.chiqim");
        if (!s) return;

        const miqdor = son(body.miqdor);
        if (miqdor <= 0) return yubor(res, 400, { ok: false, xato: "Miqdor 0 dan katta bo'lsin" });
        if (!matn(body.nom)) return yubor(res, 400, { ok: false, xato: "Nomi kerak" });

        const yozuv: OmborYozuvi = {
          id: id(),
          harakat,
          tur: matn(body.tur) === "mahsulot" ? "mahsulot" : "material",
          nom: matn(body.nom),
          birlik: matn(body.birlik) || "dona",
          miqdor,
          ombor: matn(body.ombor) || "Asosiy",
          partiyaId: matn(body.partiyaId) || undefined,
          sabab: matn(body.sabab) || undefined,
          kimId: s.id,
          kimNomi: s.nom,
          vaqt: hozir(),
        };

        await db.omborQosh(yozuv);
        await db.auditYoz(auditYasa(s.id, s.nom, "ombor", yozuv.id, harakat, [
          { maydon: "miqdor", eski: null, yangi: miqdor },
          { maydon: "nom", eski: null, yangi: yozuv.nom },
        ]));

        const qoldiqlar = qoldiqHisobla(await db.omborYozuvlari());
        return yubor(res, 201, {
          ok: true, data: yozuv,
          ogoh: manfiyQoldiqlar(qoldiqlar).length
            ? "Diqqat: ba'zi materiallarda qoldiq manfiy — chiqim kirimdan ko'p"
            : undefined,
        });
      }
    }

    /* ═══════════ JO'NATISH ═══════════ */
    if (yol === "jonatish") {
      if (usul === "GET") {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        const partiyaId = q(req, "partiya");
        return yubor(res, 200, { ok: true, data: await db.jonatishlar(partiyaId) });
      }
      if (usul === "POST") {
        const s = ruxsatTekshir(req, res, "jonatish.yaratish");
        if (!s) return;
        const body = await tananiOl(req);
        const partiyaId = matn(body.partiyaId);
        if (!partiyaId) return yubor(res, 400, { ok: false, xato: "partiyaId kerak" });

        const [p, mavjud] = await Promise.all([db.partiyaTop(partiyaId), db.jonatishlar(partiyaId)]);
        if (!p) return yubor(res, 404, { ok: false, xato: "Partiya topilmadi" });

        const miqdor = son(body.miqdor);
        const tekshiruv = jonatishniTekshir(p, mavjud, miqdor);
        if (!tekshiruv.ok) return yubor(res, 409, { ok: false, xato: tekshiruv.xato });

        const j: Jonatish = {
          id: id(),
          partiyaId,
          miqdor,
          qaytarilgan: 0,
          manzil: matn(body.manzil) || "Ko'rsatilmagan",
          transport: matn(body.transport) || undefined,
          kuzatuvRaqam: matn(body.kuzatuvRaqam) || undefined,
          holat: "tayyorlanmoqda",
          kimId: s.id,
          kimNomi: s.nom,
          vaqt: hozir(),
          izoh: matn(body.izoh) || undefined,
        };

        await db.jonatishQosh(j);
        await db.auditYoz(auditYasa(s.id, s.nom, "jonatish", j.id, "yaratildi", [
          { maydon: "miqdor", eski: null, yangi: miqdor },
          { maydon: "manzil", eski: null, yangi: j.manzil },
        ]));

        return yubor(res, 201, { ok: true, data: j, qolgan: tekshiruv.qolgan });
      }
    }

    /* ═══════════ AUDIT ═══════════ */
    if (yol === "audit") {
      const s = ruxsatTekshir(req, res, "partiya.korish");
      if (!s) return;
      const obyekt = q(req, "obyekt");
      const limit = Math.min(son(q(req, "limit"), 200), 1000);
      return yubor(res, 200, { ok: true, data: await db.auditlar(obyekt, limit) });
    }

    /* ═══════════ HISOBOT ═══════════ */
    if (yol === "hisobot") {
      const s = ruxsatTekshir(req, res, "hisobot.korish");
      if (!s) return;
      const [partiyalar, sifatlar, ombor, jonatishlar, bosqichlar] = await Promise.all([
        db.partiyalar(), db.sifatlar(), db.omborYozuvlari(), db.jonatishlar(), db.bosqichlar(),
      ]);
      return yubor(res, 200, {
        ok: true,
        data: hisobotYasa(partiyalar, sifatlar, ombor, jonatishlar, bosqichlar),
      });
    }

    /* ═══════════ BOSQICHLAR SOZLAMASI ═══════════ */
    if (yol === "bosqichlar") {
      if (usul === "GET") {
        const s = ruxsatTekshir(req, res, "partiya.korish");
        if (!s) return;
        return yubor(res, 200, { ok: true, data: await db.bosqichlar() });
      }
      if (usul === "POST") {
        const s = ruxsatTekshir(req, res, "bosqichlar.sozlash");
        if (!s) return;
        const body = await tananiOl(req);
        const kelgan = Array.isArray(body.bosqichlar) ? (body.bosqichlar as BosqichTuri[]) : null;
        if (!kelgan || kelgan.length < 2) {
          return yubor(res, 400, { ok: false, xato: "Kamida 2 bosqich kerak" });
        }
        /* Majburiy bosqichlar yo'qolmasin */
        const idlar = new Set(kelgan.map((b) => b.id));
        const yetish = STANDART_BOSQICHLAR.filter((b) => b.majburiy && !idlar.has(b.id));
        if (yetish.length) {
          return yubor(res, 400, {
            ok: false, xato: `Majburiy bosqichlar o'chirilmasin: ${yetish.map((b) => b.nom).join(", ")}`,
          });
        }
        const tartiblangan = kelgan
          .map((b, i) => ({ ...b, tartib: i }))
          .sort((a, b) => a.tartib - b.tartib);
        await db.bosqichlarniSaqla(tartiblangan);
        await db.auditYoz(auditYasa(s.id, s.nom, "sozlama", "bosqichlar", "yangilandi", [
          { maydon: "bosqichlar", eski: null, yangi: tartiblangan.map((b) => b.nom) },
        ]));
        return yubor(res, 200, { ok: true, data: tartiblangan });
      }
    }

    /* ═══════════ XODIMLAR ═══════════ */
    if (yol === "xodimlar") {
      if (usul === "GET") {
        const s = ruxsatTekshir(req, res, "hisobot.korish");
        if (!s) return;
        return yubor(res, 200, { ok: true, data: await db.xodimlar() });
      }
      if (usul === "PATCH") {
        const s = ruxsatTekshir(req, res, "foydalanuvchi.boshqar");
        if (!s) return;
        const body = await tananiOl(req);
        const xodimId = matn(body.id);
        if (!xodimId) return yubor(res, 400, { ok: false, xato: "id kerak" });
        const bor = await db.xodimTop(xodimId);
        if (!bor) return yubor(res, 404, { ok: false, xato: "Xodim topilmadi" });

        const ozgarish: Partial<Xodim> = {};
        if ("rol" in body) {
          const rol = matn(body.rol) as Rol;
          if (!ROLLAR.includes(rol)) return yubor(res, 400, { ok: false, xato: "Noto'g'ri rol" });
          ozgarish.rol = rol;
        }
        if ("faol" in body) ozgarish.faol = mantiqiy(body.faol);

        const yangilangan = await db.xodimYangila(xodimId, ozgarish);
        await db.auditYoz(auditYasa(s.id, s.nom, "xodim", xodimId, "yangilandi",
          ozgarishlarniTop(bor as unknown as Record<string, unknown>, ozgarish)));

        return yubor(res, 200, { ok: true, data: yangilangan });
      }
    }

    /* ═══════════ DEMO ═══════════ */
    if (yol === "demo/yukla") {
      if (usul !== "POST") return yubor(res, 405, { ok: false, xato: "POST kerak" });
      const s = ruxsatTekshir(req, res, "foydalanuvchi.boshqar");
      if (!s) return;

      const bosqichlar = await db.bosqichlar();
      const tartib = [...bosqichlar].sort((a, b) => a.tartib - b.tartib);
      const mavjud = await db.partiyalar();
      const yil = new Date().getFullYear();
      let n = mavjud.filter((p) => p.raqam.includes(`-${yil}-`)).length;

      const yaratildi: string[] = [];

      /* Partiya 1 — tikishda, kechikkan muddat */
      const p1: Partiya = {
        id: id(), raqam: raqamYasash("P", ++n, yil), qrToken: qrTokenYasash(),
        modelNomi: "Raglan sviter", modelKodi: "SW-001", mijoz: "Toshkent Tekstil MChJ",
        rejaMiqdor: 120, haqiqiyMiqdor: 0,
        masulId: s.id, masulNomi: s.nom,
        muddat: new Date(Date.now() - 2 * 864e5).toISOString(),
        ustuvorlik: "yuqori",
        joriyBosqichId: tartib[3]?.id ?? tartib[0].id,
        bosqichlar: tartib.slice(0, 4).map((b, i) => ({
          bosqichId: b.id,
          boshlandiVaqt: new Date(Date.now() - (6 - i) * 864e5).toISOString(),
          tugadiVaqt: i < 3 ? new Date(Date.now() - (5 - i) * 864e5).toISOString() : undefined,
          masulId: s.id, masulNomi: s.nom,
          ozgartirganId: s.id, ozgartirganNomi: s.nom,
        })),
        fayllar: [
          { id: id(), nom: "SW-001-andoza.dxf", tur: "dxf", hajmBayt: 48_000, yuklanganVaqt: hozir(), tekshirilgan: true },
          { id: id(), nom: "SW-001-ish-varaqasi.pdf", tur: "pdf", hajmBayt: 120_000, yuklanganVaqt: hozir(), tekshirilgan: true },
        ],
        yaratilganVaqt: new Date(Date.now() - 7 * 864e5).toISOString(),
        yangilanganVaqt: hozir(),
      };
      await db.partiyaQosh(p1);
      yaratildi.push(p1.raqam);

      /* Partiya 2 — sifat nazoratida */
      const p2: Partiya = {
        id: id(), raqam: raqamYasash("P", ++n, yil), qrToken: qrTokenYasash(),
        modelNomi: "Kechki libos", modelKodi: "DR-014", mijoz: "Samarqand Moda",
        rejaMiqdor: 60, haqiqiyMiqdor: 60,
        masulId: s.id, masulNomi: s.nom,
        muddat: new Date(Date.now() + 5 * 864e5).toISOString(),
        ustuvorlik: "orta",
        joriyBosqichId: tartib[4]?.id ?? tartib[3].id,
        bosqichlar: tartib.slice(0, 5).map((b, i) => ({
          bosqichId: b.id,
          boshlandiVaqt: new Date(Date.now() - (8 - i) * 864e5).toISOString(),
          tugadiVaqt: i < 4 ? new Date(Date.now() - (7 - i) * 864e5).toISOString() : undefined,
          masulId: s.id, masulNomi: s.nom,
          ozgartirganId: s.id, ozgartirganNomi: s.nom,
        })),
        fayllar: [
          { id: id(), nom: "DR-014-andoza.dxf", tur: "dxf", hajmBayt: 62_000, yuklanganVaqt: hozir(), tekshirilgan: true },
          { id: id(), nom: "DR-014-ish-varaqasi.pdf", tur: "pdf", hajmBayt: 210_000, yuklanganVaqt: hozir(), tekshirilgan: true },
        ],
        yaratilganVaqt: new Date(Date.now() - 9 * 864e5).toISOString(),
        yangilanganVaqt: hozir(),
      };
      await db.partiyaQosh(p2);
      yaratildi.push(p2.raqam);

      /* Sifat */
      await db.sifatQosh({
        id: id(), partiyaId: p2.id,
        tekshirildi: 100, yaroqli: 94, brak: 4, qaytaIshlash: 2,
        brakSababi: "Yon chokda tikuv uzilishi", brakTuri: "tikuv",
        tekshirganId: s.id, tekshirganNomi: s.nom, vaqt: hozir(),
        izoh: "Birinchi partiya tekshiruvi",
      });
      await db.sifatQosh({
        id: id(), partiyaId: p2.id,
        tekshirildi: 40, yaroqli: 39, brak: 1, qaytaIshlash: 0,
        brakSababi: "Mato rangida farq", brakTuri: "rang",
        tekshirganId: s.id, tekshirganNomi: s.nom, vaqt: hozir(),
      });

      /* Ombor */
      for (const [nom, tur, miqdor, harakat, birlik] of [
        ["Paxta trikotaj", "material", 240, "kirim", "m"],
        ["Paxta trikotaj", "material", 86, "chiqim", "m"],
        ["Raglan sviter", "mahsulot", 60, "kirim", "dona"],
        ["Kechki libos", "mahsulot", 60, "kirim", "dona"],
      ] as const) {
        await db.omborQosh({
          id: id(), harakat, tur, nom, birlik, miqdor, ombor: "Asosiy",
          partiyaId: tur === "mahsulot" ? p2.id : undefined,
          kimId: s.id, kimNomi: s.nom, vaqt: hozir(),
        });
      }

      /* Jo'natish — qisman */
      await db.jonatishQosh({
        id: id(), partiyaId: p2.id, miqdor: 25, qaytarilgan: 0,
        manzil: "Samarqand, Registon ko'chasi 12", transport: "Yuk mashinasi",
        holat: "yolda", kimId: s.id, kimNomi: s.nom, vaqt: hozir(),
      });

      await db.auditYoz(auditYasa(s.id, s.nom, "tizim", "demo", "yuklandi", [], `${yaratildi.length} partiya yaratildi`));

      return yubor(res, 201, {
        ok: true,
        data: { partiyalar: yaratildi, sifat: 2, ombor: 4, jonatish: 1 },
      });
    }

    /* ─────────── TOPILMADI ─────────── */
    return yubor(res, 404, { ok: false, xato: `Noma'lum yo'l: ${yol}` });
  } catch (e) {
    const xabar = e instanceof Error ? e.message : String(e);
    console.error("[api/ish]", xabar, e);
    return yubor(res, 500, { ok: false, xato: `Server xatosi: ${xabar}` });
  }
}

/**
 * Vercel Function sozlamasi.
 *
 * `maxDuration` — 60 s: fayl yuklash + zavodga yuborish (45 s timeout)
 * sig'ishi uchun. Hobby plan chegarasi 60 s.
 *
 * ⚠️ `bodyParser` BU YERDA ISHLATILMAYDI: Vercel Node Function'da JSON
 * body o'zi parse qilinadi, multipart esa biz `req` oqimidan o'qib
 * olamiz (`fayl/yukla`). Next.js uslubidagi `config.api` bu yerda
 * ma'nosiz — olib tashlandi.
 */
export const config = { maxDuration: 60 };
