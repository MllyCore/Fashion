/**
 * ATELIER.OS — Ishlab chiqarish moduli (UI)
 * =========================================
 *
 * Bu sahifa ishlab chiqarish zanjirini boshqaradi:
 *
 *   kirish → topshiriq (fayl bilan) → partiya → bosqichlar → sifat
 *          → ombor → jo'natish → QR → hisobot → audit → sozlamalar
 *
 * MUHIM: bu yerda **hech qanday hisob-kitob yo'q**. Barcha qoidalar
 * serverda (`api/_lib/domain.ts`) — UI faqat ko'rsatadi va yuboradi.
 * Sababi: brauzerdagi ruxsat tekshiruvi xavfsizlik hisoblanmaydi.
 *
 * Zavodga yuborish ham serverda: fayllar serverda saqlanadi, paket
 * serverda yasaladi, `X-API-Key` hech qachon brauzerga chiqmaydi.
 */

import { useCallback, useEffect, useState } from "react";
import { Card, Btn, Badge, Icon, Alert, EmptyState } from "../../shared/ui.tsx";
import {
  type Xodim, type Topshiriq, type TopshiriqHolati,
  ROL_NOMI, TOPSHIRIQ_HOLAT_NOMI, TOPSHIRIQ_OTISHLAR, otishRuxsat, ruxsatBormi,
} from "../../shared/ishlab.ts";
import * as api from "./api.ts";
import { Oyna, Maydon, KIRISH, Fakt } from "./ui-qism.tsx";
import {
  Partiyalar, Sifat, Ombor, Jonatishlar, HisobotSahifa, AuditSahifa, Sozlamalar,
} from "./sahifalar.tsx";

type Sahifa = "topshiriq" | "partiya" | "sifat" | "ombor" | "jonatish" | "hisobot" | "audit" | "sozlama";

const SAHIFALAR: { id: Sahifa; nom: string; icon: string; harakat?: Parameters<typeof ruxsatBormi>[1] }[] = [
  { id: "topshiriq", nom: "Topshiriqlar", icon: "template", harakat: "topshiriq.korish" },
  { id: "partiya", nom: "Partiyalar", icon: "layers", harakat: "partiya.korish" },
  { id: "sifat", nom: "Sifat", icon: "shield", harakat: "sifat.yozish" },
  { id: "ombor", nom: "Ombor", icon: "box", harakat: "ombor.kirim" },
  { id: "jonatish", nom: "Jo'natish", icon: "truck", harakat: "jonatish.yaratish" },
  { id: "hisobot", nom: "Hisobot", icon: "chart", harakat: "hisobot.korish" },
  { id: "audit", nom: "Audit", icon: "list", harakat: "hisobot.korish" },
  { id: "sozlama", nom: "Sozlamalar", icon: "settings", harakat: "foydalanuvchi.boshqar" },
];

export function Ishlab() {
  const [xodim, setXodim] = useState<Xodim | null>(null);
  const [tayyor, setTayyor] = useState(false);
  const [sahifa, setSahifa] = useState<Sahifa>("topshiriq");

  /* Sessiyani tiklash */
  useEffect(() => {
    if (!api.tokenOlish()) { setTayyor(true); return; }
    api.men()
      .then(setXodim)
      .catch(() => api.chiqish())
      .finally(() => setTayyor(true));
  }, []);

  if (!tayyor) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2.5 text-[13px] text-mute">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
          Sessiya tekshirilmoqda…
        </div>
      </div>
    );
  }

  if (!xodim) return <Kirish otingan={(x) => { setXodim(x); setSahifa("topshiriq"); }} />;

  const korinadigan = SAHIFALAR.filter((s) => !s.harakat || ruxsatBormi(xodim.rol, s.harakat));

  return (
    <div className="flex flex-col gap-4 fade-up">
      {/* ── Sarlavha ── */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
            Ishlab chiqarish
          </div>
          <h1 className="mt-1.5 text-[30px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[38px]">
            Ishlab chiqarish
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-mute">
            Topshiriqdan jo'natishgacha — bir zanjirda. Har bir harakat serverda
            qayd etiladi, zavodga paket serverdan ketadi.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">
              {xodim.ism.slice(0, 1).toUpperCase()}
            </span>
            <div className="leading-tight">
              <div className="text-[11.5px] font-semibold text-ink">{xodim.ism}</div>
              <div className="idx text-[9px] uppercase tracking-[0.1em] text-mute">{ROL_NOMI[xodim.rol]}</div>
            </div>
          </div>
          <Btn variant="ghost" size="sm" onClick={() => { api.chiqish(); setXodim(null); }}>
            <Icon name="logout" className="h-3.5 w-3.5" />
            Chiqish
          </Btn>
        </div>
      </div>

      {/* ── Bo'limlar ── */}
      <div className="-mx-1 flex flex-wrap gap-1 overflow-x-auto px-1 pb-1">
        {korinadigan.map((s) => (
          <button
            key={s.id}
            onClick={() => setSahifa(s.id)}
            className={`smooth flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12.5px] font-semibold ${
              sahifa === s.id
                ? "bg-ink text-white shadow-sm"
                : "bg-surface text-graphite hover:bg-surface-2"
            }`}
          >
            <Icon name={s.icon} className="h-3.5 w-3.5" />
            {s.nom}
          </button>
        ))}
      </div>

      {sahifa === "topshiriq" && <Topshiriqlar xodim={xodim} />}
      {sahifa === "partiya" && <Partiyalar xodim={xodim} />}
      {sahifa === "sifat" && <Sifat />}
      {sahifa === "ombor" && <Ombor xodim={xodim} />}
      {sahifa === "jonatish" && <Jonatishlar xodim={xodim} />}
      {sahifa === "hisobot" && <HisobotSahifa />}
      {sahifa === "audit" && <AuditSahifa />}
      {sahifa === "sozlama" && <Sozlamalar xodim={xodim} yangilandi={setXodim} />}
    </div>
  );
}

/* ═══════════════════════════ KIRISH ═══════════════════════════ */

function Kirish({ otingan }: { otingan: (x: Xodim) => void }) {
  const [nom, setNom] = useState("");
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");
  const [sal, setSal] = useState<api.Salomatlik | null>(null);

  useEffect(() => { api.salomatlik().then(setSal).catch(() => setSal(null)); }, []);

  const yubor = async () => {
    const t = nom.trim();
    if (t.length < 2) { setXato("Ism kamida 2 belgi bo'lsin"); return; }
    setBand(true); setXato("");
    try {
      const n = await api.kirish(t);
      api.tokenSaqla(n.token);
      otingan(n.xodim);
    } catch (e) {
      setXato(e instanceof api.ApiXato ? e.message : "Kirish amalga oshmadi");
    } finally { setBand(false); }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 py-8 fade-up">
      <Card className="p-6">
        <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">Kirish</div>
        <h2 className="mt-1.5 text-[24px] font-bold tracking-[-0.03em] text-ink">Ishlab chiqarish</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-mute">
          Ismingizni kiriting. Birinchi kirgan xodim administrator bo'ladi.
        </p>

        <label className="mt-5 block text-[12px] font-semibold text-graphite">Ism</label>
        <input
          value={nom}
          onChange={(e) => { setNom(e.target.value); setXato(""); }}
          onKeyDown={(e) => { if (e.key === "Enter") void yubor(); }}
          placeholder="Masalan: Dilnoza Karimova"
          className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13.5px] text-ink outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/15"
          autoFocus
        />
        {xato && <div className="mt-2 text-[12px] font-medium text-danger">{xato}</div>}

        <Btn className="mt-4 w-full" onClick={yubor} disabled={band}>
          {band ? "Tekshirilmoqda…" : "Kirish"}
          {!band && <Icon name="arrow" className="h-3.5 w-3.5" />}
        </Btn>

        {sal && (
          <div className="mt-4 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-[11.5px] leading-relaxed text-mute">
            <div className="flex items-center gap-1.5">
              <span className={`h-1.5 w-1.5 rounded-full ${sal.saqlash === "postgres" ? "bg-ok" : "bg-gold"}`} />
              <span className="font-semibold text-graphite">
                Saqlash: {sal.saqlash === "postgres" ? "PostgreSQL" : "xotira (demo)"}
              </span>
            </div>
            {sal.saqlash === "xotira" && (
              <div className="mt-1">
                <code className="rounded bg-surface px-1 py-0.5 text-[10.5px] text-accent">DATABASE_URL</code>{" "}
                yo'q — server qayta ishga tushsa ma'lumot yo'qoladi.
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ═══════════════════════════ TOPSHIRIQLAR ═══════════════════════════ */

function Topshiriqlar({ xodim }: { xodim: Xodim }) {
  const [royxat, setRoyxat] = useState<Topshiriq[] | null>(null);
  const [xato, setXato] = useState("");
  const [ochiq, setOchiq] = useState<Topshiriq | null>(null);
  const [yangi, setYangi] = useState(false);

  const yukla = useCallback(async () => {
    try { setRoyxat(await api.topshiriqlar()); setXato(""); }
    catch (e) { setXato(e instanceof api.ApiXato ? e.message : "Yuklanmadi"); setRoyxat([]); }
  }, []);

  useEffect(() => { void yukla(); }, [yukla]);

  const yangilash = (t: Topshiriq) => {
    setRoyxat((r) => (r ?? []).map((x) => (x.id === t.id ? t : x)));
    setOchiq((o) => (o?.id === t.id ? t : o));
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12px] text-mute">
          {royxat === null ? "Yuklanmoqda…" : `${royxat.length} ta topshiriq`}
        </div>
        <div className="flex gap-2">
          <Btn variant="secondary" size="sm" onClick={() => void yukla()}>
            <Icon name="refresh" className="h-3.5 w-3.5" />
            Yangilash
          </Btn>
          {ruxsatBormi(xodim.rol, "topshiriq.yaratish") && (
            <Btn size="sm" onClick={() => setYangi(true)}>
              <Icon name="plus" className="h-3.5 w-3.5" />
              Yangi topshiriq
            </Btn>
          )}
        </div>
      </div>

      {xato && <Alert tone="err">{xato}</Alert>}

      {royxat?.length === 0 && !xato && (
        <Card className="p-8">
          <EmptyState
            icon="template"
            title="Hali topshiriq yo'q"
            body="Topshiriq — model, miqdor va fayllar to'plami. Zavodga aynan shu paket ketadi."
            action={ruxsatBormi(xodim.rol, "topshiriq.yaratish")
              ? <Btn onClick={() => setYangi(true)}><Icon name="plus" className="h-3.5 w-3.5" />Yaratish</Btn>
              : undefined}
          />
        </Card>
      )}

      <div className="grid gap-2.5 md:grid-cols-2">
        {(royxat ?? []).map((t) => (
          <TopshiriqKarta key={t.id} t={t} onClick={() => setOchiq(t)} />
        ))}
      </div>

      {yangi && (
        <YangiTopshiriq
          yopish={() => setYangi(false)}
          yaratildi={(t) => { setRoyxat((r) => [t, ...(r ?? [])]); setYangi(false); setOchiq(t); }}
        />
      )}

      {ochiq && (
        <TopshiriqOyna
          t={ochiq}
          xodim={xodim}
          yopish={() => setOchiq(null)}
          yangilandi={yangilash}
        />
      )}
    </div>
  );
}

function TopshiriqKarta({ t, onClick }: { t: Topshiriq; onClick: () => void }) {
  const holatTone = t.holat === "qabulQilindi" ? "ok" : t.holat === "radEtildi" ? "danger" : t.holat === "koribChiqildi" ? "accent" : "neutral";
  const zavod = (t as Topshiriq & { zavodOrderId?: string }).zavodOrderId;
  return (
    <button onClick={onClick} className="smooth rounded-xl border border-line bg-surface p-3.5 text-left hover:border-line-2 hover:shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="idx text-[9.5px] font-semibold uppercase tracking-[0.1em] text-mute">{t.raqam}</div>
          <div className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">{t.modelNomi}</div>
        </div>
        <Badge tone={holatTone}>{TOPSHIRIQ_HOLAT_NOMI[t.holat]}</Badge>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
        <span className="flex items-center gap-1"><Icon name="box" className="h-3 w-3" />{t.miqdor} dona</span>
        <span className="flex items-center gap-1"><Icon name="upload" className="h-3 w-3" />{t.fayllar?.length ?? 0} fayl</span>
        {zavod && <span className="flex items-center gap-1 font-medium text-ok"><Icon name="check" className="h-3 w-3" />{zavod}</span>}
      </div>
    </button>
  );
}

/* ── Yangi topshiriq — fayl yuklash bilan ── */

function YangiTopshiriq({ yopish, yaratildi }: { yopish: () => void; yaratildi: (t: Topshiriq) => void }) {
  const [modelNomi, setModelNomi] = useState("");
  const [modelKodi, setModelKodi] = useState("");
  const [miqdor, setMiqdor] = useState("1");
  const [izoh, setIzoh] = useState("");
  const [razmerlar, setRazmerlar] = useState<Record<string, string>>({});
  const [fayllar, setFayllar] = useState<api.YuklanganFayl[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(false);
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");
  const [ogoh, setOgoh] = useState("");

  const faylTanla = async (f: FileList | null) => {
    if (!f?.length) return;
    setYuklanmoqda(true); setXato("");
    try {
      const n = await api.faylYukla(Array.from(f));
      setFayllar((x) => [...x, ...n]);
      const xotira = n.find((y) => y.saqlash === "xotira");
      if (xotira) setOgoh("Fayl xotirada saqlandi — DATABASE_URL qo'shilsa ishonchli bo'ladi.");
    } catch (e) {
      setXato(e instanceof api.ApiXato ? e.message : "Fayl yuklanmadi");
    } finally { setYuklanmoqda(false); }
  };

  const yubor = async () => {
    if (modelNomi.trim().length < 2) { setXato("Model nomi kamida 2 belgi"); return; }
    const m = Number(miqdor);
    if (!Number.isFinite(m) || m < 1) { setXato("Miqdor 1 dan kichik bo'lmasin"); return; }
    setBand(true); setXato("");
    try {
      const rz: Record<string, number> = {};
      for (const [k, v] of Object.entries(razmerlar)) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) rz[k] = n;
      }
      const t = await api.topshiriqYarat({
        modelNomi: modelNomi.trim(),
        modelKodi: modelKodi.trim() || undefined,
        miqdor: m,
        razmerlar: Object.keys(rz).length ? rz : undefined,
        izoh: izoh.trim() || undefined,
        fayllar,
      });
      const o = (t as Topshiriq & { __ogoh?: string }).__ogoh;
      if (o) setOgoh(o);
      yaratildi(t);
    } catch (e) {
      setXato(e instanceof api.ApiXato ? e.message : "Topshiriq yaratilmadi");
    } finally { setBand(false); }
  };

  return (
    <Oyna sarlavha="Yangi topshiriq" yopish={yopish}>
      <div className="flex flex-col gap-3.5">
        {xato && <Alert tone="err">{xato}</Alert>}
        {ogoh && <Alert tone="warn">{ogoh}</Alert>}

        <div className="grid gap-3 sm:grid-cols-2">
          <Maydon nom="Model nomi *">
            <input value={modelNomi} onChange={(e) => setModelNomi(e.target.value)}
              placeholder="Raglan sviter" className={KIRISH} autoFocus />
          </Maydon>
          <Maydon nom="Model kodi">
            <input value={modelKodi} onChange={(e) => setModelKodi(e.target.value)}
              placeholder="SW-100" className={KIRISH} />
          </Maydon>
          <Maydon nom="Miqdor *">
            <input value={miqdor} onChange={(e) => setMiqdor(e.target.value)} inputMode="numeric"
              className={KIRISH} />
          </Maydon>
        </div>

        <Maydon nom="Razmerlar bo'yicha (ixtiyoriy)">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {["XS", "S", "M", "L", "XL", "XXL"].map((r) => (
              <input key={r} value={razmerlar[r] ?? ""} inputMode="numeric"
                onChange={(e) => setRazmerlar((s) => ({ ...s, [r]: e.target.value }))}
                placeholder={r}
                className="rounded-lg border border-line bg-surface px-2 py-1.5 text-center text-[12px] text-ink outline-none focus:border-accent/50" />
            ))}
          </div>
        </Maydon>

        {/* ── Fayllar ── */}
        <Maydon nom="Fayllar (job.json, preview.pdf, cut.dxf)">
          <label className="smooth flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line bg-surface-2/50 px-4 py-5 text-center hover:border-accent/40 hover:bg-accent-soft/30">
            <Icon name="upload" className="h-5 w-5 text-accent" />
            <span className="text-[12.5px] font-semibold text-graphite">
              {yuklanmoqda ? "Yuklanmoqda…" : "Fayl tanlash yoki sudrab tashlash"}
            </span>
            <span className="text-[10.5px] text-mute">
              DXF · PDF · JSON · GLB · PNG · ZIP — har biri 50 MB gacha
            </span>
            <input type="file" multiple className="hidden" disabled={yuklanmoqda}
              onChange={(e) => { void faylTanla(e.target.files); e.target.value = ""; }} />
          </label>

          {fayllar.length > 0 && (
            <div className="mt-2 flex flex-col gap-1.5">
              {fayllar.map((f, i) => (
                <div key={f.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                  <Icon name="file" className="h-3.5 w-3.5 shrink-0 text-mute" />
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-graphite">{f.nom}</span>
                  <span className="idx shrink-0 text-[10px] text-mute">{(f.hajmBayt / 1024).toFixed(0)} KB</span>
                  <button onClick={() => setFayllar((x) => x.filter((_, j) => j !== i))}
                    className="smooth shrink-0 rounded p-0.5 text-mute hover:bg-danger-soft hover:text-danger">
                    <Icon name="close" className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Maydon>

        <Maydon nom="Izoh">
          <textarea value={izoh} onChange={(e) => setIzoh(e.target.value)} rows={2}
            placeholder="Qo'shimcha talablar…"
            className={`${KIRISH} resize-none`} />
        </Maydon>

        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={yopish}>Bekor qilish</Btn>
          <Btn onClick={yubor} disabled={band || yuklanmoqda}>
            {band ? "Yaratilmoqda…" : "Yaratish"}
          </Btn>
        </div>
      </div>
    </Oyna>
  );
}

/* ── Topshiriq oynasi — qabul + zavodga yuborish ── */

function TopshiriqOyna({
  t, xodim, yopish, yangilandi,
}: { t: Topshiriq; xodim: Xodim; yopish: () => void; yangilandi: (t: Topshiriq) => void }) {
  const [band, setBand] = useState("");
  const [xato, setXato] = useState("");
  const [zavod, setZavod] = useState<api.ZavodNatija | null>(null);
  const [sal, setSal] = useState<api.ZavodHolati | null>(null);

  useEffect(() => {
    if (ruxsatBormi(xodim.rol, "topshiriq.korish")) api.zavodHolati().then(setSal).catch(() => setSal(null));
  }, [xodim.rol]);

  const zavodYuborilgan = Boolean((t as Topshiriq & { zavodOrderId?: string }).zavodOrderId);

  const holat = async (h: TopshiriqHolati) => {
    let sabab: string | undefined;
    if (h === "radEtildi") {
      sabab = window.prompt("Rad etish sababi (majburiy):") ?? undefined;
      if (!sabab?.trim()) return;
    }
    setBand(h); setXato("");
    try { yangilandi(await api.holatOzgartir(t.id, h, sabab)); }
    catch (e) { setXato(e instanceof api.ApiXato ? e.message : "Holat o'zgarmadi"); }
    finally { setBand(""); }
  };

  const yuborZavodga = async () => {
    setBand("zavod"); setXato(""); setZavod(null);
    try {
      const j = await api.zavodgaYubor(t.id);
      setZavod(j.natija);
      yangilandi(j.topshiriq);
    } catch (e) {
      setXato(e instanceof api.ApiXato ? e.message : "Zavodga yuborilmadi");
    } finally { setBand(""); }
  };

  return (
    <Oyna sarlavha={`${t.raqam} — ${t.modelNomi}`} yopish={yopish} keng>
      <div className="flex flex-col gap-3.5">
        {xato && <Alert tone="err">{xato}</Alert>}

        {/* Holat */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={t.holat === "qabulQilindi" ? "ok" : t.holat === "radEtildi" ? "danger" : t.holat === "koribChiqildi" ? "accent" : "neutral"}>
            {TOPSHIRIQ_HOLAT_NOMI[t.holat]}
          </Badge>
          {t.holat === "radEtildi" && t.qarorSabab && (
            <span className="text-[11.5px] text-danger">Sabab: {t.qarorSabab}</span>
          )}
          {zavodYuborilgan && (
            <Badge tone="ok">
              <Icon name="check" className="mr-1 h-3 w-3" />
              Zavodda: {(t as Topshiriq & { zavodOrderId?: string }).zavodOrderId}
            </Badge>
          )}
        </div>

        {/* Ma'lumot */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fakt nom="Miqdor" qiymat={`${t.miqdor} dona`} />
          <Fakt nom="Model kodi" qiymat={t.modelKodi || "—"} />
          <Fakt nom="Fayllar" qiymat={`${t.fayllar?.length ?? 0} ta`} />
          <Fakt nom="Yaratilgan" qiymat={new Date(t.yaratilganVaqt).toLocaleDateString("uz-UZ")} />
        </div>

        {/* Fayllar */}
        {(t.fayllar?.length ?? 0) > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Fayllar</div>
            <div className="flex flex-col gap-1.5">
              {t.fayllar.map((f) => (
                <div key={f.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                  <Icon name="file" className="h-3.5 w-3.5 shrink-0 text-mute" />
                  <span className="min-w-0 flex-1 truncate text-[11.5px] text-graphite">{f.nom}</span>
                  <span className="idx shrink-0 text-[10px] text-mute">{(f.hajmBayt / 1024).toFixed(0)} KB</span>
                  <button
                    onClick={() => void api.faylOlib(f.id).then((b) => {
                      const u = URL.createObjectURL(b);
                      const a = document.createElement("a");
                      a.href = u; a.download = f.nom; a.click();
                      URL.revokeObjectURL(u);
                    }).catch(() => setXato("Faylni olib bo'lmadi"))}
                    className="smooth shrink-0 rounded p-0.5 text-mute hover:bg-accent-soft hover:text-accent"
                    title="Yuklab olish"
                  >
                    <Icon name="download" className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── ZAVOD BLOKI ── */}
        <div className="rounded-xl border border-line bg-surface-2/40 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon name="box" className="h-4 w-4 text-accent" />
              <div className="text-[12.5px] font-semibold text-ink">Zavodga yuborish</div>
            </div>
            {sal && (
              <Badge tone={sal.sozlangan ? "ok" : "neutral"}>
                {sal.sozlangan ? "Kalit sozlangan" : "Demo rejim"}
              </Badge>
            )}
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-mute">
            Paket serverdan yasaladi: <code className="idx rounded bg-surface px-1">job.json</code>{" "}
            + <code className="idx rounded bg-surface px-1">preview.pdf</code>{" "}
            + <code className="idx rounded bg-surface px-1">cut.dxf</code>. API kalit brauzerga chiqmaydi.
          </p>
          {sal && !sal.sozlangan && <div className="mt-2 text-[11px] text-gold">{sal.izoh}</div>}

          {zavod && (
            <div className="mt-2.5">
              <Alert
                tone={zavod.holat === "qabulQilindi" ? "ok" : zavod.holat === "demo" ? "warn" : "err"}
                title={
                  zavod.holat === "qabulQilindi" ? `Zavod qabul qildi${zavod.orderId ? ` — ${zavod.orderId}` : ""}`
                    : zavod.holat === "demo" ? "Demo rejim" : "Yuborilmadi"
                }
              >
                <div>{zavod.xabar}</div>
                {zavod.ogohlantirishlar?.length ? (
                  <ul className="mt-1 list-disc pl-4">
                    {zavod.ogohlantirishlar.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                ) : null}
                {zavod.yuborilganlar?.length ? (
                  <div className="mt-1 text-[11px] opacity-80">
                    Qismlar: {zavod.yuborilganlar.join(", ")}
                    {zavod.hajmBayt ? ` · ${(zavod.hajmBayt / 1024).toFixed(0)} KB` : ""}
                  </div>
                ) : null}
              </Alert>
            </div>
          )}

          <Btn
            className="mt-2.5 w-full"
            variant={zavodYuborilgan ? "secondary" : "dark"}
            disabled={band === "zavod" || t.holat !== "qabulQilindi" || zavodYuborilgan}
            onClick={yuborZavodga}
          >
            <Icon name="upload" className="h-3.5 w-3.5" />
            {band === "zavod" ? "Yuborilmoqda…" : zavodYuborilgan ? "Allaqachon yuborilgan" : "Zavodga yuborish"}
          </Btn>
          {t.holat !== "qabulQilindi" && !zavodYuborilgan && (
            <div className="mt-1.5 text-center text-[10.5px] text-mute">
              Faqat qabul qilingan topshiriq yuboriladi
            </div>
          )}
        </div>

        {/* ── Holat o'tishlari ── */}
        {(TOPSHIRIQ_OTISHLAR[t.holat] ?? []).length > 0 && ruxsatBormi(xodim.rol, "topshiriq.qabul") && (
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            {(TOPSHIRIQ_OTISHLAR[t.holat] ?? []).map((h) => {
              const ruxsat = otishRuxsat(t.holat, h);
              return (
                <Btn
                  key={h}
                  size="sm"
                  variant={h === "radEtildi" ? "danger" : h === "qabulQilindi" ? "ok" : "secondary"}
                  disabled={!ruxsat || Boolean(band)}
                  onClick={() => void holat(h)}
                  title={ruxsat ? undefined : "Bu o'tish qoidaga mos emas"}
                >
                  {band === h ? "…" : TOPSHIRIQ_HOLAT_NOMI[h]}
                </Btn>
              );
            })}
          </div>
        )}
      </div>
    </Oyna>
  );
}

