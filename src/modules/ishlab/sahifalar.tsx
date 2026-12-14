/**
 * ATELIER.OS — Ishlab chiqarish: bo'lim sahifalari
 * ===============================================
 *
 * Har bir sahifa serverga tayanadi — hisob-kitob yo'q, faqat ko'rsatish
 * va yozish. Server rad etsa, xato ko'rsatiladi (yashirmaymiz).
 *
 * Tamoyil: har sahifada **hech bo'lmaganda bitta haqiqiy amal** bor.
 * Faqat o'qish sahifalari (hisobot, audit) — jadval + filtr.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, Btn, Badge, Icon, Alert, EmptyState, ProgressBar } from "../../shared/ui.tsx";
import {
  type Partiya, type SifatTekshiruv, type Jonatish,
  type Hisobot, type AuditYozuvi, type Xodim, type Rol,
  ROL_NOMI, ROLLAR, USTUVORLIK_NOMI, BRAK_TURI_NOMI, JONATISH_HOLAT_NOMI,
  brakFoizi, kechikkanmi, ruxsatBormi,
} from "../../shared/ishlab.ts";
import QRCode from "qrcode";
import * as api from "./api.ts";
import { Oyna, Maydon, KIRISH, Fakt, xatoMatni } from "./ui-qism.tsx";

/* ═══════════════════════════ PARTIYALAR ═══════════════════════════ */

export function Partiyalar({ xodim }: { xodim: Xodim }) {
  const [royxat, setRoyxat] = useState<Partiya[] | null>(null);
  const [xato, setXato] = useState("");
  const [ochiq, setOchiq] = useState<string | null>(null);
  const [yangi, setYangi] = useState(false);

  const yukla = useCallback(async () => {
    try { setRoyxat(await api.partiyalar()); setXato(""); }
    catch (e) { setXato(xatoMatni(e)); setRoyxat([]); }
  }, []);

  useEffect(() => { void yukla(); }, [yukla]);

  const yangilash = (p: Partiya) => setRoyxat((r) => (r ?? []).map((x) => (x.id === p.id ? p : x)));

  const [bandDemo, setBandDemo] = useState(false);
  const demo = async () => {
    setBandDemo(true); setXato("");
    try {
      await api.demoYukla();
      await yukla();
    } catch (e) { setXato(xatoMatni(e)); } finally { setBandDemo(false); }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[12px] text-mute">
          {royxat === null ? "Yuklanmoqda…" : `${royxat.length} ta partiya`}
          {royxat && royxat.filter((p) => kechikkanmi(p.muddat, p.joriyBosqichId === "jonatildi")).length > 0 && (
            <Badge tone="danger">
              {royxat.filter((p) => kechikkanmi(p.muddat, p.joriyBosqichId === "jonatildi")).length} kechikkan
            </Badge>
          )}
        </div>
        <div className="flex gap-2">
          <Btn variant="secondary" size="sm" onClick={() => void yukla()}>
            <Icon name="refresh" className="h-3.5 w-3.5" />Yangilash
          </Btn>
          {ruxsatBormi(xodim.rol, "partiya.yaratish") && (
            <Btn size="sm" onClick={() => setYangi(true)}><Icon name="plus" className="h-3.5 w-3.5" />Yangi partiya</Btn>
          )}
        </div>
      </div>

      {xato && <Alert tone="err">{xato}</Alert>}

      {royxat?.length === 0 && !xato && (
        <Card className="p-8">
          <EmptyState icon="layers" title="Hali partiya yo'q"
            body="Partiya — ishlab chiqarishning asosiy birligi: bosqichlar, sifat, ombor, jo'natish shu atrofida."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {ruxsatBormi(xodim.rol, "partiya.yaratish") && (
                  <Btn onClick={() => setYangi(true)}><Icon name="plus" className="h-3.5 w-3.5" />Yaratish</Btn>
                )}
                <Btn variant="secondary" onClick={() => void demo()} disabled={bandDemo}>
                  <Icon name="spark" className="h-3.5 w-3.5" />
                  {bandDemo ? "Yuklanmoqda…" : "Demo ma'lumot yuklash"}
                </Btn>
              </div>
            } />
        </Card>
      )}

      <div className="grid gap-2.5 lg:grid-cols-2">
        {(royxat ?? []).map((p) => {
          const kech = kechikkanmi(p.muddat, p.joriyBosqichId === "jonatildi");
          return (
            <button key={p.id} onClick={() => setOchiq(p.id)}
              className={`smooth rounded-xl border bg-surface p-3.5 text-left hover:shadow-sm ${kech ? "border-danger/35" : "border-line hover:border-line-2"}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="idx text-[9.5px] font-semibold uppercase tracking-[0.1em] text-mute">{p.raqam}</div>
                  <div className="mt-0.5 truncate text-[13.5px] font-semibold text-ink">{p.modelNomi}</div>
                  <div className="mt-0.5 truncate text-[11px] text-mute">{p.mijoz || "Mijoz ko'rsatilmagan"}</div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={p.ustuvorlik === "shoshilinch" ? "danger" : p.ustuvorlik === "yuqori" ? "gold" : "neutral"}>
                    {USTUVORLIK_NOMI[p.ustuvorlik]}
                  </Badge>
                  {kech && <Badge tone="danger"><Icon name="clock" className="mr-0.5 h-2.5 w-2.5" />Kechikkan</Badge>}
                </div>
              </div>
              <div className="mt-2.5">
                <div className="mb-1 flex items-center justify-between text-[10.5px] text-mute">
                  <span>{p.joriyBosqichId}</span>
                  <span>{p.haqiqiyMiqdor ?? 0}/{p.rejaMiqdor}</span>
                </div>
                <ProgressBar value={Math.min(100, ((p.haqiqiyMiqdor ?? 0) / Math.max(1, p.rejaMiqdor)) * 100)} />
              </div>
            </button>
          );
        })}
      </div>

      {yangi && <YangiPartiya yopish={() => setYangi(false)}
        yaratildi={(p) => { setRoyxat((r) => [p, ...(r ?? [])]); setYangi(false); setOchiq(p.id); }}
        topshiriqlar={[]} />}
      {ochiq && <PartiyaOyna id={ochiq} xodim={xodim} yopish={() => setOchiq(null)} yangilandi={yangilash} />}
    </div>
  );
}

function YangiPartiya({
  yopish, yaratildi, topshiriqlar,
}: { yopish: () => void; yaratildi: (p: Partiya) => void; topshiriqlar: { id: string; nom: string }[] }) {
  const [d, setD] = useState({
    modelNomi: "", modelKodi: "", mijoz: "", rejaMiqdor: "100", muddat: "", izoh: "",
    ustuvorlik: "orta" as Partiya["ustuvorlik"], topshiriqId: "",
  });
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");

  const yubor = async () => {
    if (d.modelNomi.trim().length < 2) { setXato("Model nomi kamida 2 belgi"); return; }
    const m = Number(d.rejaMiqdor);
    if (!Number.isFinite(m) || m < 1) { setXato("Reja miqdori 1 dan kichik bo'lmasin"); return; }
    setBand(true); setXato("");
    try {
      const p = await api.partiyaYarat({
        modelNomi: d.modelNomi.trim(),
        modelKodi: d.modelKodi.trim() || undefined,
        mijoz: d.mijoz.trim() || undefined,
        rejaMiqdor: m,
        muddat: d.muddat || undefined,
        ustuvorlik: d.ustuvorlik,
        topshiriqId: d.topshiriqId || undefined,
        izoh: d.izoh.trim() || undefined,
      });
      yaratildi(p);
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(false); }
  };

  return (
    <Oyna sarlavha="Yangi partiya" yopish={yopish}>
      <div className="flex flex-col gap-3">
        {xato && <Alert tone="err">{xato}</Alert>}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Maydon nom="Model nomi *">
            <input value={d.modelNomi} onChange={(e) => setD({ ...d, modelNomi: e.target.value })}
              placeholder="Kardigan Premium" className={KIRISH} autoFocus />
          </Maydon>
          <Maydon nom="Model kodi">
            <input value={d.modelKodi} onChange={(e) => setD({ ...d, modelKodi: e.target.value })} className={KIRISH} />
          </Maydon>
          <Maydon nom="Mijoz">
            <input value={d.mijoz} onChange={(e) => setD({ ...d, mijoz: e.target.value })}
              placeholder="Mijoz nomi" className={KIRISH} />
          </Maydon>
          <Maydon nom="Reja miqdor *">
            <input value={d.rejaMiqdor} onChange={(e) => setD({ ...d, rejaMiqdor: e.target.value })}
              inputMode="numeric" className={KIRISH} />
          </Maydon>
          <Maydon nom="Muddat">
            <input type="date" value={d.muddat} onChange={(e) => setD({ ...d, muddat: e.target.value })} className={KIRISH} />
          </Maydon>
          <Maydon nom="Ustuvorlik">
            <select value={d.ustuvorlik} onChange={(e) => setD({ ...d, ustuvorlik: e.target.value as Partiya["ustuvorlik"] })}
              className={KIRISH}>
              {Object.entries(USTUVORLIK_NOMI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Maydon>
        </div>
        {topshiriqlar.length > 0 && (
          <Maydon nom="Bog'liq topshiriq">
            <select value={d.topshiriqId} onChange={(e) => setD({ ...d, topshiriqId: e.target.value })} className={KIRISH}>
              <option value="">— yo'q —</option>
              {topshiriqlar.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
            </select>
          </Maydon>
        )}
        <Maydon nom="Izoh">
          <textarea value={d.izoh} onChange={(e) => setD({ ...d, izoh: e.target.value })} rows={2}
            className={`${KIRISH} resize-none`} />
        </Maydon>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="ghost" onClick={yopish}>Bekor qilish</Btn>
          <Btn onClick={yubor} disabled={band}>{band ? "Yaratilmoqda…" : "Yaratish"}</Btn>
        </div>
      </div>
    </Oyna>
  );
}

function PartiyaOyna({
  id, xodim, yopish, yangilandi,
}: { id: string; xodim: Xodim; yopish: () => void; yangilandi: (p: Partiya) => void }) {
  const [detal, setDetal] = useState<api.PartiyaDetal | null>(null);
  const [xato, setXato] = useState("");
  const [band, setBand] = useState("");
  const [sifatOchiq, setSifatOchiq] = useState(false);
  const [qrOchiq, setQrOchiq] = useState(false);

  const yukla = useCallback(async () => {
    try { setDetal(await api.partiya(id)); setXato(""); }
    catch (e) { setXato(xatoMatni(e)); }
  }, [id]);

  useEffect(() => { void yukla(); }, [yukla]);

  const bosqich = async (bosqichId: string) => {
    setBand(bosqichId); setXato("");
    try {
      const p = await api.bosqichgaOt(id, bosqichId);
      yangilandi(p);
      await yukla();
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(""); }
  };

  if (!detal) {
    return (
      <Oyna sarlavha="Partiya" yopish={yopish}>
        {xato ? <Alert tone="err">{xato}</Alert> : <div className="py-8 text-center text-[13px] text-mute">Yuklanmoqda…</div>}
      </Oyna>
    );
  }

  const { partiya: p, bosqichlar, sifat } = detal;
  const joriyIdx = bosqichlar.findIndex((b) => b.id === p.joriyBosqichId);
  const keyingi = joriyIdx >= 0 ? bosqichlar[joriyIdx + 1] : undefined;
  const tekshirilgan = sifat.reduce((s, x) => s + x.tekshirildi, 0);
  const brak = sifat.reduce((s, x) => s + x.brak, 0);

  return (
    <Oyna sarlavha={`${p.raqam} — ${p.modelNomi}`} yopish={yopish} keng>
      <div className="flex flex-col gap-3.5">
        {xato && <Alert tone="err">{xato}</Alert>}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fakt nom="Reja" qiymat={`${p.rejaMiqdor} dona`} />
          <Fakt nom="Ishlangan" qiymat={`${p.haqiqiyMiqdor ?? 0} dona`} />
          <Fakt nom="Mijoz" qiymat={p.mijoz || "—"} />
          <Fakt nom="Muddat" qiymat={p.muddat || "—"} />
        </div>

        <Btn variant="secondary" size="sm" onClick={() => setQrOchiq(true)}>
          <Icon name="qr" className="h-3.5 w-3.5" />
          QR kod — ochiq sahifa
        </Btn>

        {/* Bosqichlar — ketma-ket */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Bosqichlar</div>
            <div className="text-[10.5px] text-mute">
              {joriyIdx + 1}/{bosqichlar.length}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            {bosqichlar.map((b, i) => {
              const otgan = i < joriyIdx;
              const joriy = i === joriyIdx;
              return (
                <div key={b.id}
                  className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 ${
                    joriy ? "border-accent/40 bg-accent-soft/50" : otgan ? "border-ok/25 bg-ok-soft/40" : "border-line bg-surface"
                  }`}>
                  <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    otgan ? "bg-ok text-white" : joriy ? "bg-accent text-white" : "bg-surface-2 text-mute"
                  }`}>
                    {otgan ? "✓" : i + 1}
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-[12px] ${joriy ? "font-semibold text-ink" : otgan ? "text-graphite" : "text-mute"}`}>
                    {b.nom}
                  </span>
                  {joriy && ruxsatBormi(xodim.rol, "partiya.bosqich") && keyingi && (
                    <Btn size="sm" variant="secondary" disabled={Boolean(band)}
                      onClick={() => void bosqich(keyingi.id)}>
                      {band === keyingi.id ? "…" : `${keyingi.nom}ga`}
                      <Icon name="arrow" className="h-3 w-3" />
                    </Btn>
                  )}
                  {joriy && <Badge tone="accent">Joriy</Badge>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sifat xulosasi */}
        <div className="rounded-xl border border-line bg-surface-2/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
              <Icon name="shield" className="h-4 w-4 text-accent" />Sifat nazorati
            </div>
            {ruxsatBormi(xodim.rol, "sifat.yozish") && (
              <Btn size="sm" variant="secondary" onClick={() => setSifatOchiq(true)}>
                <Icon name="plus" className="h-3 w-3" />Tekshiruv yozish
              </Btn>
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Fakt nom="Tekshirildi" qiymat={String(tekshirilgan)} />
            <Fakt nom="Brak" qiymat={String(brak)} />
            <Fakt nom="Brak foizi" qiymat={`${brakFoizi(tekshirilgan, brak)}%`} />
          </div>
          {sifat.length > 0 && (
            <div className="mt-2 flex flex-col gap-1">
              {sifat.slice(-3).reverse().map((s) => (
                <div key={s.id} className="flex items-center gap-2 text-[11px] text-mute">
                  <Icon name="check" className="h-3 w-3 text-ok" />
                  <span className="flex-1">{s.tekshirganNomi} — {s.tekshirildi} tekshirdi, {s.brak} brak</span>
                  <span className="idx text-[10px]">{new Date(s.vaqt).toLocaleDateString("uz-UZ")}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Jo'natishlar */}
        {detal.jonatish.length > 0 && (
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Jo'natishlar</div>
            <div className="flex flex-col gap-1">
              {detal.jonatish.map((j) => (
                <div key={j.id} className="flex items-center gap-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px]">
                  <Icon name="truck" className="h-3 w-3 text-mute" />
                  <span className="flex-1 truncate text-graphite">{j.manzil} — {j.miqdor} dona</span>
                  <Badge tone={j.holat === "yetkazildi" ? "ok" : j.holat === "qaytarildi" ? "danger" : "neutral"}>
                    {JONATISH_HOLAT_NOMI[j.holat]}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {qrOchiq && <QrOyna partiya={p} yopish={() => setQrOchiq(false)} />}

        {sifatOchiq && (
          <SifatForma partiyaId={id} yopish={() => setSifatOchiq(false)}
            saqlandi={async () => { setSifatOchiq(false); await yukla(); }} />
        )}
      </div>
    </Oyna>
  );
}

function SifatForma({ partiyaId, yopish, saqlandi }: { partiyaId: string; yopish: () => void; saqlandi: () => void }) {
  const [d, setD] = useState({ tekshirildi: "", yaroqli: "", brak: "", qaytaIshlash: "", brakSababi: "", brakTuri: "" });
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");

  const yubor = async () => {
    const t = Number(d.tekshirildi), y = Number(d.yaroqli), b = Number(d.brak), q = Number(d.qaytaIshlash || 0);
    if (![t, y, b].every(Number.isFinite)) { setXato("Sonlarni to'ldiring"); return; }
    if (y + b + q !== t) { setXato(`Yaroqli + brak + qayta ishlash = ${y + b + q}, tekshirilganga teng bo'lsin (${t})`); return; }
    if (b > 0 && !d.brakSababi.trim()) { setXato("Brak sababi majburiy"); return; }
    setBand(true); setXato("");
    try {
      await api.sifatYoz({
        partiyaId, tekshirildi: t, yaroqli: y, brak: b, qaytaIshlash: q,
        brakSababi: d.brakSababi.trim() || undefined,
        brakTuri: (d.brakTuri || undefined) as SifatTekshiruv["brakTuri"],
      });
      saqlandi();
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(false); }
  };

  return (
    <Oyna sarlavha="Sifat tekshiruvi" yopish={yopish}>
      <div className="flex flex-col gap-3">
        {xato && <Alert tone="err">{xato}</Alert>}
        <div className="grid grid-cols-2 gap-2.5">
          <Maydon nom="Tekshirildi *"><input value={d.tekshirildi} inputMode="numeric" onChange={(e) => setD({ ...d, tekshirildi: e.target.value })} className={KIRISH} autoFocus /></Maydon>
          <Maydon nom="Yaroqli *"><input value={d.yaroqli} inputMode="numeric" onChange={(e) => setD({ ...d, yaroqli: e.target.value })} className={KIRISH} /></Maydon>
          <Maydon nom="Brak *"><input value={d.brak} inputMode="numeric" onChange={(e) => setD({ ...d, brak: e.target.value })} className={KIRISH} /></Maydon>
          <Maydon nom="Qayta ishlash"><input value={d.qaytaIshlash} inputMode="numeric" onChange={(e) => setD({ ...d, qaytaIshlash: e.target.value })} className={KIRISH} /></Maydon>
        </div>
        <Maydon nom="Brak turi">
          <select value={d.brakTuri} onChange={(e) => setD({ ...d, brakTuri: e.target.value })} className={KIRISH}>
            <option value="">— tanlanmagan —</option>
            {Object.entries(BRAK_TURI_NOMI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Maydon>
        <Maydon nom="Brak sababi (brak > 0 bo'lsa majburiy)">
          <textarea value={d.brakSababi} onChange={(e) => setD({ ...d, brakSababi: e.target.value })} rows={2}
            className={`${KIRISH} resize-none`} placeholder="Nima uchun brak bo'ldi…" />
        </Maydon>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={yopish}>Bekor</Btn>
          <Btn onClick={yubor} disabled={band}>{band ? "Saqlanmoqda…" : "Saqlash"}</Btn>
        </div>
      </div>
    </Oyna>
  );
}

/* ═══════════════════════════ SIFAT ═══════════════════════════ */

export function Sifat() {
  const [royxat, setRoyxat] = useState<SifatTekshiruv[] | null>(null);
  const [xato, setXato] = useState("");

  useEffect(() => {
    api.sifatlar().then((r) => { setRoyxat(r); setXato(""); }).catch((e) => { setXato(xatoMatni(e)); setRoyxat([]); });
  }, []);

  const jami = useMemo(() => {
    const r = royxat ?? [];
    const t = r.reduce((s, x) => s + x.tekshirildi, 0);
    const b = r.reduce((s, x) => s + x.brak, 0);
    return { t, b, foiz: brakFoizi(t, b) };
  }, [royxat]);

  return (
    <div className="flex flex-col gap-3">
      {xato && <Alert tone="err">{xato}</Alert>}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <StatKarta nom="Tekshiruvlar" qiymat={String(royxat?.length ?? 0)} icon="shield" />
        <StatKarta nom="Jami tekshirildi" qiymat={String(jami.t)} icon="box" />
        <StatKarta nom="O'rtacha brak" qiymat={`${jami.foiz}%`} icon="alert"
          tone={jami.foiz > 10 ? "danger" : jami.foiz > 5 ? "gold" : "ok"} />
      </div>

      {royxat?.length === 0 && (
        <Card className="p-8">
          <EmptyState icon="shield" title="Hali tekshiruv yo'q"
            body="Tekshiruv partiya oynasidan yoziladi — sifat nazorati bosqichida." />
        </Card>
      )}

      {(royxat ?? []).length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="divide-y divide-line/70">
            {(royxat ?? []).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-[12px]">
                <span className="font-semibold text-ink">{s.tekshirganNomi}</span>
                <span className="text-mute">{s.tekshirildi} tekshirdi</span>
                <span className={s.brak > 0 ? "font-semibold text-danger" : "text-ok"}>{s.brak} brak</span>
                {s.brakTuri && <Badge tone="neutral">{BRAK_TURI_NOMI[s.brakTuri]}</Badge>}
                {s.brakSababi && <span className="min-w-0 flex-1 truncate text-[11px] text-mute">— {s.brakSababi}</span>}
                <span className="idx ml-auto shrink-0 text-[10px] text-faint">
                  {new Date(s.vaqt).toLocaleString("uz-UZ", { dateStyle: "short", timeStyle: "short" })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ═══════════════════════════ OMBOR ═══════════════════════════ */

export function Ombor({ xodim }: { xodim: Xodim }) {
  const [d, setD] = useState<api.OmborNatija | null>(null);
  const [xato, setXato] = useState("");
  const [ochiq, setOchiq] = useState(false);

  const yukla = useCallback(async () => {
    try { setD(await api.ombor()); setXato(""); }
    catch (e) { setXato(xatoMatni(e)); }
  }, []);

  useEffect(() => { void yukla(); }, [yukla]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12px] text-mute">{d ? `${d.qoldiqlar.length} qoldiq` : "Yuklanmoqda…"}</div>
        <div className="flex gap-2">
          <Btn variant="secondary" size="sm" onClick={() => void yukla()}><Icon name="refresh" className="h-3.5 w-3.5" />Yangilash</Btn>
          {(ruxsatBormi(xodim.rol, "ombor.kirim") || ruxsatBormi(xodim.rol, "ombor.chiqim")) && (
            <Btn size="sm" onClick={() => setOchiq(true)}><Icon name="plus" className="h-3.5 w-3.5" />Harakat</Btn>
          )}
        </div>
      </div>

      {xato && <Alert tone="err">{xato}</Alert>}
      {d?.ogoh?.length ? (
        <Alert tone="warn" title="Manfiy qoldiq">
          {d.ogoh.map((q) => q.nom).join(", ")} — chiqim kirimdan ko'p. Sababini tekshiring.
        </Alert>
      ) : null}

      {d && d.qoldiqlar.length === 0 && (
        <Card className="p-8">
          <EmptyState icon="box" title="Ombor bo'sh"
            body="Kirim yoki chiqim yozib boshlang. Qoldiq yozuvlardan hisoblanadi — qo'lda kiritilmaydi." />
        </Card>
      )}

      {d && d.qoldiqlar.length > 0 && (
        <Card className="overflow-hidden p-0">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-surface-2/60 text-[10px] uppercase tracking-[0.08em] text-mute">
              <tr>
                <th className="px-3.5 py-2 font-semibold">Nomi</th>
                <th className="px-3.5 py-2 font-semibold">Tur</th>
                <th className="px-3.5 py-2 font-semibold">Ombor</th>
                <th className="px-3.5 py-2 text-right font-semibold">Qoldiq</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {d.qoldiqlar.map((q, i) => (
                <tr key={i}>
                  <td className="px-3.5 py-2 font-medium text-ink">{q.nom}</td>
                  <td className="px-3.5 py-2 text-mute">{q.tur === "material" ? "Material" : "Mahsulot"}</td>
                  <td className="px-3.5 py-2 text-mute">{q.ombor}</td>
                  <td className={`px-3.5 py-2 text-right font-semibold tabular-nums ${q.miqdor < 0 ? "text-danger" : "text-ink"}`}>
                    {q.miqdor} {q.birlik}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {ochiq && <OmborForma yopish={() => setOchiq(false)} saqlandi={async () => { setOchiq(false); await yukla(); }} />}
    </div>
  );
}

function OmborForma({ yopish, saqlandi }: { yopish: () => void; saqlandi: () => void }) {
  const [d, setD] = useState({
    harakat: "kirim" as "kirim" | "chiqim", tur: "material" as "material" | "mahsulot",
    nom: "", birlik: "m", miqdor: "", ombor: "Asosiy", sabab: "",
  });
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");

  const yubor = async () => {
    if (d.nom.trim().length < 2) { setXato("Nomi kamida 2 belgi"); return; }
    const m = Number(d.miqdor);
    if (!Number.isFinite(m) || m <= 0) { setXato("Miqdor 0 dan katta bo'lsin"); return; }
    setBand(true); setXato("");
    try {
      await api.omborYoz({
        harakat: d.harakat, tur: d.tur, nom: d.nom.trim(), birlik: d.birlik.trim() || "dona",
        miqdor: m, ombor: d.ombor.trim() || "Asosiy", sabab: d.sabab.trim() || undefined,
      });
      saqlandi();
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(false); }
  };

  return (
    <Oyna sarlavha="Ombor harakati" yopish={yopish}>
      <div className="flex flex-col gap-3">
        {xato && <Alert tone="err">{xato}</Alert>}
        <div className="grid grid-cols-2 gap-2">
          <Btn variant={d.harakat === "kirim" ? "ok" : "secondary"} size="sm" onClick={() => setD({ ...d, harakat: "kirim" })}>Kirim</Btn>
          <Btn variant={d.harakat === "chiqim" ? "danger" : "secondary"} size="sm" onClick={() => setD({ ...d, harakat: "chiqim" })}>Chiqim</Btn>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Maydon nom="Nomi *"><input value={d.nom} onChange={(e) => setD({ ...d, nom: e.target.value })} placeholder="Paxta mato" className={KIRISH} autoFocus /></Maydon>
          <Maydon nom="Miqdor *"><input value={d.miqdor} inputMode="decimal" onChange={(e) => setD({ ...d, miqdor: e.target.value })} className={KIRISH} /></Maydon>
          <Maydon nom="Birlik"><input value={d.birlik} onChange={(e) => setD({ ...d, birlik: e.target.value })} placeholder="m / dona / kg" className={KIRISH} /></Maydon>
          <Maydon nom="Ombor"><input value={d.ombor} onChange={(e) => setD({ ...d, ombor: e.target.value })} className={KIRISH} /></Maydon>
          <Maydon nom="Tur">
            <select value={d.tur} onChange={(e) => setD({ ...d, tur: e.target.value as "material" | "mahsulot" })} className={KIRISH}>
              <option value="material">Material</option>
              <option value="mahsulot">Mahsulot</option>
            </select>
          </Maydon>
          <Maydon nom="Sabab"><input value={d.sabab} onChange={(e) => setD({ ...d, sabab: e.target.value })} className={KIRISH} /></Maydon>
        </div>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={yopish}>Bekor</Btn>
          <Btn onClick={yubor} disabled={band}>{band ? "Saqlanmoqda…" : "Saqlash"}</Btn>
        </div>
      </div>
    </Oyna>
  );
}

/* ═══════════════════════════ JO'NATISH ═══════════════════════════ */

export function Jonatishlar({ xodim }: { xodim: Xodim }) {
  const [royxat, setRoyxat] = useState<Jonatish[] | null>(null);
  const [partiyalar, setPartiyalar] = useState<Partiya[]>([]);
  const [xato, setXato] = useState("");
  const [ochiq, setOchiq] = useState(false);

  const yukla = useCallback(async () => {
    try {
      const [j, p] = await Promise.all([
        api.jonatishlar(),
        ruxsatBormi(xodim.rol, "partiya.korish") ? api.partiyalar() : Promise.resolve([] as Partiya[]),
      ]);
      setRoyxat(j); setPartiyalar(p); setXato("");
    } catch (e) { setXato(xatoMatni(e)); setRoyxat([]); }
  }, [xodim.rol]);

  useEffect(() => { void yukla(); }, [yukla]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12px] text-mute">{royxat ? `${royxat.length} jo'natish` : "Yuklanmoqda…"}</div>
        <div className="flex gap-2">
          <Btn variant="secondary" size="sm" onClick={() => void yukla()}><Icon name="refresh" className="h-3.5 w-3.5" />Yangilash</Btn>
          {ruxsatBormi(xodim.rol, "jonatish.yaratish") && (
            <Btn size="sm" onClick={() => setOchiq(true)} disabled={!partiyalar.length}>
              <Icon name="plus" className="h-3.5 w-3.5" />Jo'natish
            </Btn>
          )}
        </div>
      </div>

      {xato && <Alert tone="err">{xato}</Alert>}
      {ruxsatBormi(xodim.rol, "jonatish.yaratish") && !partiyalar.length && royxat !== null && (
        <Alert tone="info">Jo'natish uchun avval partiya yarating.</Alert>
      )}

      {royxat?.length === 0 && (
        <Card className="p-8">
          <EmptyState icon="truck" title="Hali jo'natish yo'q"
            body="Bir partiya bir necha jo'natmaga bo'linishi mumkin — server qoldiqni tekshiradi." />
        </Card>
      )}

      {(royxat ?? []).length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="divide-y divide-line/70">
            {(royxat ?? []).map((j) => {
              const p = partiyalar.find((x) => x.id === j.partiyaId);
              return (
                <div key={j.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-[12px]">
                  <Icon name="truck" className="h-3.5 w-3.5 text-mute" />
                  <span className="font-semibold text-ink">{j.miqdor} dona</span>
                  {p && <span className="idx text-[10.5px] text-mute">{p.raqam}</span>}
                  <span className="min-w-0 flex-1 truncate text-graphite">{j.manzil}</span>
                  {j.kuzatuvRaqam && <span className="idx text-[10px] text-faint">{j.kuzatuvRaqam}</span>}
                  <Badge tone={j.holat === "yetkazildi" ? "ok" : j.holat === "qaytarildi" ? "danger" : "neutral"}>
                    {JONATISH_HOLAT_NOMI[j.holat]}
                  </Badge>
                  <span className="idx shrink-0 text-[10px] text-faint">{new Date(j.vaqt).toLocaleDateString("uz-UZ")}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {ochiq && (
        <JonatishForma partiyalar={partiyalar} yopish={() => setOchiq(false)}
          saqlandi={async () => { setOchiq(false); await yukla(); }} />
      )}
    </div>
  );
}

function JonatishForma({
  partiyalar, yopish, saqlandi,
}: { partiyalar: Partiya[]; yopish: () => void; saqlandi: () => void }) {
  const [d, setD] = useState({
    partiyaId: partiyalar[0]?.id ?? "", miqdor: "", manzil: "", transport: "", kuzatuvRaqam: "", izoh: "",
  });
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState("");
  const [qolgan, setQolgan] = useState<number | null>(null);

  const yubor = async () => {
    if (!d.partiyaId) { setXato("Partiya tanlang"); return; }
    const m = Number(d.miqdor);
    if (!Number.isFinite(m) || m <= 0) { setXato("Miqdor 0 dan katta"); return; }
    if (d.manzil.trim().length < 3) { setXato("Manzil kamida 3 belgi"); return; }
    setBand(true); setXato("");
    try {
      const n = await api.jonatishYarat({
        partiyaId: d.partiyaId, miqdor: m, manzil: d.manzil.trim(),
        transport: d.transport.trim() || undefined,
        kuzatuvRaqam: d.kuzatuvRaqam.trim() || undefined,
        izoh: d.izoh.trim() || undefined,
      });
      setQolgan(n.qolgan);
      setTimeout(saqlandi, 900);
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(false); }
  };

  return (
    <Oyna sarlavha="Yangi jo'natish" yopish={yopish}>
      <div className="flex flex-col gap-3">
        {xato && <Alert tone="err">{xato}</Alert>}
        {qolgan !== null && <Alert tone="ok">Saqlandi. Partiyada qolgan: {qolgan} dona</Alert>}
        <Maydon nom="Partiya *">
          <select value={d.partiyaId} onChange={(e) => setD({ ...d, partiyaId: e.target.value })} className={KIRISH}>
            {partiyalar.map((p) => <option key={p.id} value={p.id}>{p.raqam} — {p.modelNomi}</option>)}
          </select>
        </Maydon>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Maydon nom="Miqdor *"><input value={d.miqdor} inputMode="numeric" onChange={(e) => setD({ ...d, miqdor: e.target.value })} className={KIRISH} autoFocus /></Maydon>
          <Maydon nom="Manzil *"><input value={d.manzil} onChange={(e) => setD({ ...d, manzil: e.target.value })} placeholder="Toshkent, Chilonzor" className={KIRISH} /></Maydon>
          <Maydon nom="Transport"><input value={d.transport} onChange={(e) => setD({ ...d, transport: e.target.value })} className={KIRISH} /></Maydon>
          <Maydon nom="Kuzatuv raqami"><input value={d.kuzatuvRaqam} onChange={(e) => setD({ ...d, kuzatuvRaqam: e.target.value })} className={KIRISH} /></Maydon>
        </div>
        <Maydon nom="Izoh"><textarea value={d.izoh} onChange={(e) => setD({ ...d, izoh: e.target.value })} rows={2} className={`${KIRISH} resize-none`} /></Maydon>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" onClick={yopish}>Bekor</Btn>
          <Btn onClick={yubor} disabled={band}>{band ? "Saqlanmoqda…" : "Jo'natish"}</Btn>
        </div>
      </div>
    </Oyna>
  );
}

/* ═══════════════════════════ HISOBOT ═══════════════════════════ */

export function HisobotSahifa() {
  const [h, setH] = useState<Hisobot | null>(null);
  const [xato, setXato] = useState("");

  useEffect(() => {
    api.hisobot().then((r) => { setH(r); setXato(""); }).catch((e) => setXato(xatoMatni(e)));
  }, []);

  if (xato) return <Alert tone="err">{xato}</Alert>;
  if (!h) return <div className="py-10 text-center text-[13px] text-mute">Hisobot yuklanmoqda…</div>;

  const bajarilgan = h.rejaJami > 0 ? Math.min(100, (h.haqiqiyJami / h.rejaJami) * 100) : 0;
  const jamiBosqich = h.bosqichlar.reduce((s, b) => s + b.soni, 0);

  return (
    <div className="flex flex-col gap-3">
      <Alert tone="info">
        Barcha raqamlar serverdagi saqlangan yozuvlardan hisoblanadi — qo'lda kiritilgan
        ko'rsatkich yo'q.
      </Alert>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatKarta nom="Faol partiyalar" qiymat={String(h.faolPartiyalar)} icon="layers" />
        <StatKarta nom="Kechikkan" qiymat={String(h.kechikkan)} icon="clock"
          tone={h.kechikkan > 0 ? "danger" : "ok"} />
        <StatKarta nom="Brak foizi" qiymat={`${h.brakFoiz}%`} icon="alert"
          tone={h.brakFoiz > 10 ? "danger" : h.brakFoiz > 5 ? "gold" : "ok"} />
        <StatKarta nom="Jo'natilgan" qiymat={String(h.jonatilganJami)} icon="truck" />
      </div>

      {/* Reja / haqiqiy */}
      <Card className="p-3.5">
        <div className="flex items-center justify-between text-[11.5px]">
          <span className="font-semibold text-graphite">Reja bajarilishi</span>
          <span className="tabular-nums text-mute">{h.haqiqiyJami} / {h.rejaJami} dona</span>
        </div>
        <div className="mt-2"><ProgressBar value={bajarilgan} /></div>
        <div className="mt-1 text-right text-[10.5px] text-mute">{bajarilgan.toFixed(1)}%</div>
      </Card>

      {/* Sifat */}
      <Card className="p-3.5">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Sifat nazorati</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Fakt nom="Tekshirildi" qiymat={String(h.tekshirilganJami)} />
          <Fakt nom="Yaroqli" qiymat={String(h.yaroqliJami)} />
          <Fakt nom="Brak" qiymat={String(h.brakJami)} />
          <Fakt nom="Qayta ishlash" qiymat={String(h.qaytaIshlashJami)} />
        </div>
      </Card>

      {/* Bosqichlar */}
      {h.bosqichlar.length > 0 && (
        <Card className="p-3.5">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Bosqichlar bo'yicha</div>
          <div className="flex flex-col gap-1.5">
            {h.bosqichlar.map((b) => (
              <div key={b.bosqichId} className="flex items-center gap-2.5">
                <span className="w-32 shrink-0 truncate text-[11.5px] text-graphite">{b.nom}</span>
                <div className="flex-1"><ProgressBar value={jamiBosqich > 0 ? (b.soni / jamiBosqich) * 100 : 0} /></div>
                <span className="w-8 shrink-0 text-right text-[11.5px] font-semibold tabular-nums text-ink">{b.soni}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Ombor */}
      <Card className="p-3.5">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Ombor qoldig'i</div>
        {h.qoldiqlar.length === 0 ? (
          <div className="text-[12px] text-mute">Qoldiq yo'q</div>
        ) : (
          <div className="flex flex-col gap-1">
            {h.qoldiqlar.slice(0, 10).map((q, i) => (
              <div key={i} className="flex items-center gap-2 text-[11.5px]">
                <span className="min-w-0 flex-1 truncate text-graphite">{q.nom}</span>
                <span className="idx text-[10px] text-mute">{q.ombor}</span>
                <span className={`w-20 shrink-0 text-right font-semibold tabular-nums ${q.miqdor < 0 ? "text-danger" : "text-ink"}`}>
                  {q.miqdor} {q.birlik}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Jo'natish */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <StatKarta nom="Jo'natilgan" qiymat={String(h.jonatilganJami)} icon="truck" tone="ok" />
        <StatKarta nom="Qolgan" qiymat={String(h.qolganJami)} icon="box" />
        <StatKarta nom="Qaytarilgan" qiymat={String(h.qaytarilganJami)} icon="refresh"
          tone={h.qaytarilganJami > 0 ? "gold" : "neutral"} />
      </div>
    </div>
  );
}

/* ═══════════════════════════ AUDIT ═══════════════════════════ */

export function AuditSahifa() {
  const [r, setR] = useState<AuditYozuvi[] | null>(null);
  const [xato, setXato] = useState("");
  const [qidiruv, setQidiruv] = useState("");

  useEffect(() => {
    api.audit(undefined, 300).then((x) => { setR(x); setXato(""); }).catch((e) => { setXato(xatoMatni(e)); setR([]); });
  }, []);

  const korinadigan = useMemo(() => {
    const q = qidiruv.trim().toLowerCase();
    if (!q) return r ?? [];
    return (r ?? []).filter((a) =>
      a.harakat.toLowerCase().includes(q) ||
      a.kimNomi.toLowerCase().includes(q) ||
      (a.izoh ?? "").toLowerCase().includes(q),
    );
  }, [r, qidiruv]);

  return (
    <div className="flex flex-col gap-3">
      {xato && <Alert tone="err">{xato}</Alert>}
      <div className="flex items-center gap-2">
        <input value={qidiruv} onChange={(e) => setQidiruv(e.target.value)}
          placeholder="Harakat yoki xodim bo'yicha qidirish…"
          className={`${KIRISH} flex-1`} />
        <span className="shrink-0 text-[11.5px] text-mute">{korinadigan.length} yozuv</span>
      </div>

      {r?.length === 0 && (
        <Card className="p-8"><EmptyState icon="list" title="Audit bo'sh" body="Har bir muhim harakat shu yerda qayd etiladi." /></Card>
      )}

      {korinadigan.length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="max-h-[70vh] divide-y divide-line/70 overflow-y-auto">
            {korinadigan.map((a) => (
              <div key={a.id} className="px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="idx rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-accent">{a.harakat}</span>
                  <span className="text-[12px] font-medium text-ink">{a.kimNomi}</span>
                  <span className="text-[11px] text-mute">{a.obyekt}</span>
                  <span className="idx ml-auto text-[10px] text-faint">
                    {new Date(a.vaqt).toLocaleString("uz-UZ", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                </div>
                {a.izoh && <div className="mt-0.5 text-[11.5px] leading-relaxed text-mute">{a.izoh}</div>}
                {a.ozgarishlar?.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {a.ozgarishlar.slice(0, 4).map((o, i) => (
                      <span key={i} className="idx rounded bg-surface-2 px-1.5 py-0.5 text-[9.5px] text-graphite">
                        {o.maydon}: {String(o.eski ?? "—").slice(0, 14)} → {String(o.yangi ?? "—").slice(0, 14)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/* ═══════════════════════════ SOZLAMALAR ═══════════════════════════ */

export function Sozlamalar({ xodim, yangilandi }: { xodim: Xodim; yangilandi: (x: Xodim) => void }) {
  const [xodimlar, setXodimlar] = useState<Xodim[] | null>(null);
  const [xato, setXato] = useState("");
  const [band, setBand] = useState("");
  const [zavod, setZavod] = useState<api.ZavodHolati | null>(null);
  const [sal, setSal] = useState<api.Salomatlik | null>(null);

  const yukla = useCallback(async () => {
    try {
      const [x, z, s] = await Promise.all([
        api.xodimlar(), api.zavodHolati(), api.salomatlik(),
      ]);
      setXodimlar(x); setZavod(z); setSal(s); setXato("");
    } catch (e) { setXato(xatoMatni(e)); }
  }, []);

  useEffect(() => { void yukla(); }, [yukla]);

  const rolOzgar = async (id: string, rol: Rol) => {
    setBand(id); setXato("");
    try {
      const x = await api.rolOzgartir(id, { rol });
      setXodimlar((l) => (l ?? []).map((y) => (y.id === x.id ? x : y)));
      if (x.id === xodim.id) yangilandi(x);
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(""); }
  };

  const faolOzgar = async (id: string, faol: boolean) => {
    setBand(id); setXato("");
    try {
      const x = await api.rolOzgartir(id, { faol });
      setXodimlar((l) => (l ?? []).map((y) => (y.id === x.id ? x : y)));
    } catch (e) { setXato(xatoMatni(e)); } finally { setBand(""); }
  };

  return (
    <div className="flex flex-col gap-3">
      {xato && <Alert tone="err">{xato}</Alert>}

      {/* Tizim holati */}
      <Card className="p-3.5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Tizim holati</div>
        <div className="mt-2 flex flex-col gap-1.5 text-[12px]">
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${sal?.saqlash === "postgres" ? "bg-ok" : "bg-gold"}`} />
            <span className="text-graphite">Baza:</span>
            <span className="font-semibold text-ink">{sal?.saqlash === "postgres" ? "PostgreSQL" : "xotira (demo)"}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${zavod?.sozlangan ? "bg-ok" : "bg-gold"}`} />
            <span className="text-graphite">Zavod:</span>
            <span className="font-semibold text-ink">{zavod?.sozlangan ? "kalit sozlangan" : "demo rejim"}</span>
          </div>
          {zavod && <div className="idx break-all pl-3.5 text-[10px] text-faint">{zavod.manzil}</div>}
          {sal?.ogoh && <div className="pl-3.5 text-[11px] text-gold">{sal.ogoh}</div>}
        </div>
      </Card>

      {/* Xodimlar */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-line px-3.5 py-2.5">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-mute">Xodimlar</div>
            <div className="text-[11px] text-mute">{xodimlar?.length ?? 0} ta</div>
          </div>
        </div>
        <div className="divide-y divide-line/70">
          {(xodimlar ?? []).map((x) => (
            <div key={x.id} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">
                {x.ism.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-ink">
                  {x.ism}
                  {x.id === xodim.id && <span className="ml-1.5 text-[10px] font-normal text-accent">(siz)</span>}
                </div>
                <div className="idx text-[10px] uppercase tracking-[0.08em] text-mute">{ROL_NOMI[x.rol]}</div>
              </div>
              <select value={x.rol} disabled={band === x.id || !x.faol}
                onChange={(e) => void rolOzgar(x.id, e.target.value as Rol)}
                className="shrink-0 rounded-lg border border-line bg-surface px-2 py-1 text-[11.5px] text-ink outline-none disabled:opacity-50">
                {ROLLAR.map((r) => <option key={r} value={r}>{ROL_NOMI[r]}</option>)}
              </select>
              <button onClick={() => void faolOzgar(x.id, !x.faol)} disabled={band === x.id || x.id === xodim.id}
                className={`smooth shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
                  x.faol ? "bg-ok-soft text-ok hover:bg-danger-soft hover:text-danger" : "bg-danger-soft text-danger"
                } disabled:opacity-40`}>
                {x.faol ? "Faol" : "Bloklangan"}
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Alert tone="info" title="Ruxsatlar serverda">
        Rolni o'zgartirish darhol kuchga kiradi — server har chaqiruvda rolni tekshiradi.
        Profildagi rol xavfsizlik hisoblanmaydi.
      </Alert>
    </div>
  );
}

/* ═══════════════════════════ UMUMIY ═══════════════════════════ */

function StatKarta({
  nom, qiymat, icon, tone = "neutral",
}: { nom: string; qiymat: string; icon: string; tone?: "neutral" | "ok" | "gold" | "danger" }) {
  const rang = { neutral: "text-accent", ok: "text-ok", gold: "text-gold", danger: "text-danger" }[tone];
  return (
    <Card className="p-3.5">
      <div className="flex items-center justify-between">
        <div className="idx text-[9.5px] font-semibold uppercase tracking-[0.1em] text-mute">{nom}</div>
        <Icon name={icon} className={`h-3.5 w-3.5 ${rang}`} />
      </div>
      <div className="mt-1.5 text-[22px] font-bold tabular-nums tracking-[-0.03em] text-ink">{qiymat}</div>
    </Card>
  );
}

/* ═══════════════════════════ QR ═══════════════════════════ */

/**
 * Partiya QR kodi.
 *
 * Ochiq sahifa — autentifikatsiya yo'q. Server faqat status
 * ma'lumotini beradi: mijoz, mas'ul xodim, muddat, izoh CHIQMAYDI.
 *
 * QR'da faqat token — partiya raqami ham emas. Token 20 belgi,
 * tasodifiy. Uni bilmagan odam sahifani ocholmaydi.
 */
export function QrOyna({ partiya, yopish }: { partiya: Partiya; yopish: () => void }) {
  const [rasm, setRasm] = useState("");
  const [xato, setXato] = useState("");
  const [korish, setKorish] = useState<api.QrMalumot | null>(null);

  const havola = `${window.location.origin}${window.location.pathname}#qr=${partiya.qrToken}`;

  useEffect(() => {
    QRCode.toDataURL(havola, { width: 512, margin: 2, errorCorrectionLevel: "M" })
      .then(setRasm)
      .catch((e) => setXato(`QR yasalmadi: ${e.message}`));
    /* Ochiq sahifa nima ko'rsatishini oldindan tekshiramiz —
       foydalanuvchi o'z ko'zi bilan ko'rsin. */
    api.qrOch(partiya.qrToken).then(setKorish).catch(() => setKorish(null));
  }, [havola, partiya.qrToken]);

  return (
    <Oyna sarlavha={`QR — ${partiya.raqam}`} yopish={yopish}>
      <div className="flex flex-col gap-3">
        {xato && <Alert tone="err">{xato}</Alert>}

        <div className="flex flex-col items-center gap-2.5 rounded-xl border border-line bg-white p-4">
          {rasm ? (
            <img src={rasm} alt={`QR kod — ${partiya.raqam}`} className="h-44 w-44" />
          ) : (
            <div className="grid h-44 w-44 place-items-center text-[12px] text-mute">Yasalmoqda…</div>
          )}
          <div className="idx break-all text-center text-[9.5px] text-mute">{havola}</div>
        </div>

        <div className="flex gap-2">
          <Btn variant="secondary" className="flex-1" onClick={() => void navigator.clipboard?.writeText(havola)}>
            <Icon name="copy" className="h-3.5 w-3.5" />Havolani nusxalash
          </Btn>
          <Btn className="flex-1" onClick={() => {
            const a = document.createElement("a");
            a.href = rasm; a.download = `qr-${partiya.raqam}.png`; a.click();
          }} disabled={!rasm}>
            <Icon name="download" className="h-3.5 w-3.5" />PNG yuklash
          </Btn>
        </div>

        {/* Ochiq sahifada nima ko'rinadi — halollik uchun */}
        <div className="rounded-xl border border-line bg-surface-2/40 p-3">
          <div className="text-[11px] font-semibold text-graphite">Ochiq sahifada ko'rinadi</div>
          {korish ? (
            <ul className="mt-1.5 flex flex-col gap-1 text-[11.5px] text-mute">
              <li>Model: <span className="font-medium text-ink">{korish.modelNomi}</span></li>
              <li>Joriy bosqich: <span className="font-medium text-ink">{korish.joriyBosqich}</span></li>
              <li>Miqdor: <span className="font-medium text-ink">{korish.haqiqiyMiqdor}/{korish.rejaMiqdor}</span></li>
            </ul>
          ) : (
            <div className="mt-1 text-[11.5px] text-mute">Tekshirib bo'lmadi</div>
          )}
          <div className="mt-2 border-t border-line pt-2 text-[10.5px] leading-relaxed text-mute">
            Mijoz, mas'ul xodim, muddat va izoh <span className="font-semibold text-danger">chiqmaydi</span>.
            Server bu maydonlarni javobga qo'shmaydi.
          </div>
        </div>
      </div>
    </Oyna>
  );
}
