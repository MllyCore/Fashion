/**
 * ATELIER.OS — Workspace (ish maydoni)
 * =====================================
 * Dizayn tizimi yuboragan tayyor dizayn ishlari:
 * preview (PDF) + cut (DXF) + ish varaqasi (JSON) + manba (ixtiyoriy).
 *
 * Preview va cut — MAJBURIY. Preview ishchilar tekshiradigan hujjat,
 * cut — plotter kesadigan fayl. Chizimdan (PDF) cut generatsiya qilinmaydi.
 */

import { useEffect, useState } from "react";
import { Card, Badge, Btn, EmptyState, Alert, StatusDot, Icon } from "../../shared/ui.tsx";
import {
  ishlarRoyxati, ishFayliYuklab, ishBackendUlangan, demoIshYuborish,
  type Ish, type IshFayl,
} from "./api.ts";
import { faoliyatQosh, vaqtMatni } from "../../shared/faoliyat.ts";
import { aiAuditRoyxati, aiHolati } from "../../shared/ai.ts";

const TUR_NOMI: Record<IshFayl["tur"], string> = {
  job: "Ish varaqasi",
  preview: "Preview",
  cut: "Cut (kesish)",
  source: "Manba",
  thumbnail: "Miniatyura",
};

const TUR_TONE: Record<IshFayl["tur"], "ok" | "accent" | "gold" | "neutral"> = {
  job: "accent",
  preview: "ok",
  cut: "ok",
  source: "neutral",
  thumbnail: "neutral",
};

const hajmMatni = (bayt: number) =>
  bayt < 1024 ? `${bayt} B` : bayt < 1024 * 1024 ? `${(bayt / 1024).toFixed(1)} KB` : `${(bayt / 1024 / 1024).toFixed(2)} MB`;

const sanaMatni = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("uz-UZ", { dateStyle: "medium", timeStyle: "short" });
};

export function Workspace() {
  const [ishlar, setIshlar] = useState<Ish[]>([]);
  const [tanlangan, setTanlangan] = useState<Ish | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [xato, setXato] = useState<string | null>(null);
  const [xabar, setXabar] = useState<string | null>(null);
  const [demoBand, setDemoBand] = useState(false);

  useEffect(() => {
    let faol = true;
    ishlarRoyxati()
      .then((lar) => {
        if (!faol) return;
        setIshlar(lar);
        setTanlangan(lar[0] ?? null);
      })
      .catch((e) => faol && setXato((e as Error).message))
      .finally(() => faol && setYuklanmoqda(false));
    return () => { faol = false; };
  }, []);

  const yuklabOl = async (f: IshFayl) => {
    if (!tanlangan) return;
    try {
      await ishFayliYuklab(tanlangan.id, f.nom);
    } catch (e) {
      setXato((e as Error).message);
    }
  };

  const demoYubor = async () => {
    setDemoBand(true);
    setXabar(null);
    try {
      const natija = await demoIshYuborish();
      setXabar(natija.xabar);
      if (natija.ok) faoliyatQosh("demo", `Demo ish yuborildi: TX-2501 · ${natija.xabar.slice(0, 60)}`);
      if (natija.ok && natija.yangiIsh) {
        setIshlar((lar) => [natija.yangiIsh!, ...lar]);
        setTanlangan(natija.yangiIsh);
      } else if (natija.ok) {
        const yangi = await ishlarRoyxati();
        setIshlar(yangi);
        setTanlangan(yangi[0] ?? null);
      }
    } catch (e) {
      setXato((e as Error).message);
    } finally {
      setDemoBand(false);
    }
  };

  const previewBor = (i: Ish) => i.files.some((f) => f.tur === "preview");
  const cutBor = (i: Ish) => i.files.some((f) => f.tur === "cut");

  return (
    <div className="space-y-4">
      {/* Tushuntirish */}
      <Alert tone="info" title="Ish maydoni — dizayn topshiruvi">
        Har bir tayyor dizayn <b>preview (PDF)</b> va <b>cut (DXF)</b> bilan majburiy keladi.
        Preview — ishchilar tekshiradigan yakuniy hujjat; cut — plotter kesadigan aniq o'lchamdagi fayl.
        Cut faylni PDF'dan generatsiya qilib bo'lmaydi. Manba (.cdr/.ai/.eps/.psd) saqlanadi,
        lekin ishchilarga ko'rsatilmaydi.
      </Alert>

      {/* Jarayondagi o'rni + kim birinchi bosadi */}
      <div className="grid gap-3 lg:grid-cols-[1fr_380px]">
        <Card idx="Jarayon" title="Ishlab chiqarish zanjiridagi o'rni" pad="p-4"
          right={
            <Btn size="sm" variant="dark" onClick={demoYubor} disabled={demoBand} title="To'liq yo'lni jonli ko'rsatish: paket → API → Workspace">
              {demoBand ? "Yaratilmoqda…" : "▶ Demo ish yuborish"}
            </Btn>
          }>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { nom: "Ideya", biz: false },
              { nom: "Lekalo", biz: true },
              { nom: "O'lchov / 3D", biz: true },
              { nom: "Ishlab chiqarish", biz: true },
              { nom: "Kontent", biz: false },
              { nom: "Savdo", biz: false },
            ].map((bosqich, idx) => (
              <div key={bosqich.nom} className="flex items-center gap-1.5">
                <div className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  bosqich.biz
                    ? "bg-accent text-white shadow-sm shadow-accent/20"
                    : "border border-line bg-surface text-mute"
                }`}>
                  {bosqich.nom}
                </div>
                {idx < 5 && <span className="text-[10px] text-mute/60">→</span>}
              </div>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] leading-relaxed text-mute">
            ATELIER.OS <b className="text-ink">Lekalo → O'lchov → Ishlab chiqarish</b> bosqichlarida
            ishlaydi: konstruktor kundalik lekalo chizadi, tayyor dizaynni ish paketi sifatida
            topshiradi — texnolog shu yerda qabul qiladi va plotterga yuboradi.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line/70 bg-surface px-3 py-2 text-[10px] text-mute">
            <span className="font-semibold text-ink">Kundalik oqim:</span>
            <span>09:00 konstruktor lekaloni ochadi</span>
            <span>→</span>
            <span>14:00 AI tahlil (sarf/norma/marker)</span>
            <span>→</span>
            <span>17:00 ish paketi yuboriladi</span>
            <span>→</span>
            <span>ertasiga 08:00 sex preview ni tekshirib, cut ni plotterga beradi</span>
          </div>
          {xabar && (
            <div className="mt-2 rounded-lg border border-ok/25 bg-ok-soft px-3 py-2 text-[11px] text-ok">
              {xabar}
            </div>
          )}
        </Card>

        <Card idx="Kim" title="Kim birinchi bosadi?" pad="p-4">
          <div className="space-y-2">
            {[
              { kim: "Konstruktor (dizayner)", nima: "Studioda lekaloni ochadi → «Ish paketi» tugmasi", vaqt: "har kuni, lekalo bosqichida" },
              { kim: "Dizayn tizimi (API)", nima: "Job sheet + fayllarni POST qiladi", vaqt: "dizayn tayyor bo'lganda" },
              { kim: "Texnolog (ishchi)", nima: "Workspace'da preview ni tekshiradi, cut ni plotterga beradi", vaqt: "ishlab chiqarish oldidan" },
            ].map((r) => (
              <div key={r.kim} className="rounded-xl border border-line/70 bg-surface px-3 py-2">
                <div className="text-[11px] font-semibold text-ink">{r.kim}</div>
                <div className="mt-0.5 text-[10px] leading-relaxed text-mute">{r.nima}</div>
                <div className="idx mt-0.5 text-[9px] text-accent">{r.vaqt}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Statistika */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card pad="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">Jami ishlar</div>
          <div className="mt-1 text-[26px] font-bold leading-none text-ink">{ishlar.length}</div>
        </Card>
        <Card pad="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">Yangi</div>
          <div className="mt-1 text-[26px] font-bold leading-none text-accent">
            {ishlar.filter((i) => i.holat === "yangi").length}
          </div>
        </Card>
        <Card pad="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">To'liq (preview + cut)</div>
          <div className="mt-1 text-[26px] font-bold leading-none text-ok">
            {ishlar.filter((i) => previewBor(i) && cutBor(i)).length}
          </div>
        </Card>
        <Card pad="p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">Ogohlantirish</div>
          <div className="mt-1 text-[26px] font-bold leading-none text-gold">
            {ishlar.reduce((s, i) => s + (i.ogohlantirish?.length ?? 0), 0)}
          </div>
        </Card>
      </div>

      {xato && <Alert tone="err" title="Xato">{xato}</Alert>}

      {yuklanmoqda ? (
        <Card><div className="py-10 text-center text-[13px] text-mute">Yuklanmoqda…</div></Card>
      ) : ishlar.length === 0 ? (
        <Card>
          <EmptyState
            icon="box"
            title="Hozircha ish yo'q"
            body="Dizayn tizimi ish varaqasi va fayllarni API orqali yuborganida, ish shu yerda ko'rinadi."
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
          {/* Ro'yxat */}
          <div className="space-y-2.5">
            {ishlar.map((i) => {
              const on = tanlangan?.id === i.id;
              return (
                <button key={i.id} onClick={() => setTanlangan(i)}
                  className={`smooth w-full rounded-2xl border p-4 text-left ${
                    on ? "border-accent/50 bg-accent-soft/50 shadow-sm" : "border-line/80 bg-white hover:border-line-2"
                  }`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="idx text-[11px] font-bold text-accent">{i.designCode}</span>
                    <Badge tone={i.holat === "yangi" ? "gold" : "neutral"}>{i.holat}</Badge>
                  </div>
                  <div className="mt-1 truncate text-[13px] font-semibold text-ink">
                    {i.name} <span className="text-mute">· v{i.version}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-mute">
                    <StatusDot tone={previewBor(i) ? "ok" : "err"} />
                    <span>preview</span>
                    <StatusDot tone={cutBor(i) ? "ok" : "err"} />
                    <span>cut</span>
                    <span className="ml-auto">{i.files.length} fayl</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tafsilot */}
          {tanlangan && (
            <div className="space-y-4">
              <Card
                idx={tanlangan.designCode}
                title={`${tanlangan.name} · v${tanlangan.version}`}
                right={<Badge tone={tanlangan.holat === "yangi" ? "gold" : "neutral"}>{tanlangan.holat}</Badge>}
              >
                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-[12px] md:grid-cols-3">
                  <Maydon q="Dizayner" b={
                    tanlangan.designerId
                      ? `${tanlangan.designer || "—"} · ${tanlangan.designerId}`
                      : (tanlangan.designer || "—")
                  } />
                  <Maydon q="Kiyim turi" b={tanlangan.garmentType} />
                  <Maydon q="Qabul" b={sanaMatni(tanlangan.qabul)} />
                  <Maydon q="Mato" b={`${tanlangan.fabric.type || "—"} · ${tanlangan.fabric.colorName}`} />
                  <Maydon q="Rang" b={`${tanlangan.fabric.colorHex} · ${tanlangan.fabric.widthCm} sm`} />
                  <Maydon q="Sarf" b={`${tanlangan.consumption.metersPerUnit} m/dona · chiqindi ${tanlangan.consumption.wastePercent}%`} />
                  <Maydon q="Marker" b={`${tanlangan.marker.ratio} · ${tanlangan.marker.lengthMeters} m`} />
                  <Maydon q="Jami dona" b={String(Object.values(tanlangan.sizes).reduce((s, n) => s + n, 0))} />
                </div>

                {/* Razmerlar */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {Object.entries(tanlangan.sizes).map(([k, v]) => (
                    <span key={k} className={`idx rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                      v > 0 ? "border-accent/20 bg-accent-soft text-accent" : "border-line bg-surface text-mute/60"
                    }`}>
                      {k}: {v}
                    </span>
                  ))}
                </div>

                {tanlangan.notes && (
                  <div className="mt-3 rounded-xl border border-line/70 bg-surface px-3.5 py-2.5 text-[11.5px] leading-relaxed text-graphite">
                    <span className="font-semibold">Eslatma:</span> {tanlangan.notes}
                  </div>
                )}
              </Card>

              {/* Fayllar */}
              <Card idx="Fayllar" title="Topshirilgan fayllar">
                <div className="space-y-1.5">
                  {tanlangan.files.map((f) => (
                    <div key={f.nom} className="flex items-center gap-3 rounded-xl border border-line/70 bg-white px-3.5 py-2.5">
                      <Icon name={f.tur === "preview" ? "eye" : f.tur === "cut" ? "ruler" : "save"} className="h-4 w-4 shrink-0 text-accent" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-semibold text-ink">{f.nom}</div>
                        <div className="idx text-[9.5px] text-mute">{hajmMatni(f.hajm)}</div>
                      </div>
                      <Badge tone={TUR_TONE[f.tur]}>{TUR_NOMI[f.tur]}</Badge>
                      {(f.tur === "preview" || f.tur === "cut") && <Badge tone="ok">majburiy</Badge>}
                      <Btn size="sm" variant="secondary" onClick={() => yuklabOl(f)} title="Yuklab olish">
                        <Icon name="download" className="h-3.5 w-3.5" />
                      </Btn>
                    </div>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    previewBor(tanlangan) ? "border-ok/25 bg-ok-soft text-ok" : "border-danger/25 bg-danger-soft text-danger"
                  }`}>
                    <Icon name={previewBor(tanlangan) ? "check" : "alert"} className="h-3.5 w-3.5" />
                    Preview {previewBor(tanlangan) ? "bor" : "YO'Q — majburiy"}
                  </div>
                  <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                    cutBor(tanlangan) ? "border-ok/25 bg-ok-soft text-ok" : "border-danger/25 bg-danger-soft text-danger"
                  }`}>
                    <Icon name={cutBor(tanlangan) ? "check" : "alert"} className="h-3.5 w-3.5" />
                    Cut {cutBor(tanlangan) ? "bor" : "YO'Q — majburiy"}
                  </div>
                </div>

                {tanlangan.ogohlantirish?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {tanlangan.ogohlantirish.map((o) => (
                      <div key={o} className="flex items-start gap-2 rounded-lg border border-gold/25 bg-gold-soft px-3 py-2 text-[11px] text-[#7c3a06]">
                        <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                        {o}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {/* Hamkor aloqasi */}
              <Card idx="Aloqa" title="Hamkor aloqasi">
                <div className="text-[12px] leading-relaxed text-graphite">
                  Fayl noto'g'ri bo'lsa yoki dizayn o'zgarsa — dizayn tomoni mas'ul shaxsiga
                  murojaat qiling. Kontakt ma'lumotlari hamkor shartnomasida ko'rsatiladi
                  (har bir ish uchun ish varaqasidagi <b>designer</b> ham mas'ul).
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11.5px] text-mute">
                  <Icon name="users" className="h-3.5 w-3.5" />
                  Dizayner: <b className="text-ink">{tanlangan.designer || "ko'rsatilmagan"}</b>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* AI audit jurnali */}
      <Card idx="AI" title="AI audit jurnali"
        right={<Badge tone="accent">{aiHolati().siyosat}</Badge>}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-graphite">
          <span className="flex items-center gap-1.5">
            <StatusDot tone={aiHolati().model ? "ok" : "idle"} />
            {aiHolati().model ? `Lokal model: ${aiHolati().manzil}` : "Ekspert tizimi (offline ishlaydi)"}
          </span>
          <span className="flex items-center gap-1.5">
            <StatusDot tone="ok" />
            Tashqi AI taqiqlangan — ma'lumot chiqmaydi
          </span>
        </div>
        <div className="mt-3 space-y-1">
          {aiAuditRoyxati().slice(0, 6).map((y) => (
            <div key={y.id} className="flex items-center gap-2 text-[10px] text-mute">
              <span className={`idx rounded px-1.5 py-0.5 text-[8px] font-semibold ${
                y.manba === "lokal-model" ? "bg-accent-soft text-accent" : "bg-surface text-mute"
              }`}>{y.manba}</span>
              <span className="idx w-16 shrink-0">{y.modul}</span>
              <span className="truncate flex-1">{y.izoh}</span>
              <span className="idx shrink-0 text-faint">{vaqtMatni(y.vaqt)}</span>
            </div>
          ))}
          {aiAuditRoyxati().length === 0 && (
            <div className="text-[10.5px] text-mute">Hozircha AI so'rovlari bo'lmadi.</div>
          )}
        </div>
      </Card>

      {/* API holati */}
      <div className="flex items-center gap-2 px-1 text-[10px] text-mute">
        <StatusDot tone={ishBackendUlangan() ? "ok" : "idle"} />
        {ishBackendUlangan()
          ? "API ulangan · ishlar serverdan yuklanmoqda"
          : "Mock rejim · API ulanmagan (VITE_API_URL sozlang)"}
      </div>
    </div>
  );
}

function Maydon({ q, b }: { q: string; b: string }) {
  return (
    <div>
      <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-mute">{q}</div>
      <div className="mt-0.5 text-[12px] font-semibold text-ink">{b}</div>
    </div>
  );
}
