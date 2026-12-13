/**
 * ATELIER.OS — Dizayn tizimi kutubxonasi
 * =======================================
 * Figma'ning variables va components paneli kabi: barcha token va
 * komponentlar bir joyda. Nusxa olish, ko'rish va qo'llash mumkin.
 */

import { useState } from "react";
import {
  ASOSIY_RANGLAR, HOLAT_RANGLARI, SHRIFT_TOKENS, MASOFA_TOKENS,
  RADIUS_TOKENS, SOYA_TOKENS, HARAKAT_TOKENS, KOMPONENTLAR, MATO_TOKENLARI,
} from '../../shared/tokens.ts';
import { MATO_GURUHLARI } from '../../studio/data/fabrics.ts';
import {
  Card, Icon, Btn, Badge, StatusDot, Stat, ProgressBar, Alert,
  EmptyState, Segmented, Toggle,
} from '../../shared/ui.tsx';
import { useUIStore } from '../../shared/uiStore.ts';
import { useStudioStore } from '../../studio/store.ts';

type Bolim = "rang" | "shrift" | "masofa" | "radius" | "soya" | "harakat" | "komponentlar" | "mato";

const BOLIMLAR: { kalit: Bolim; nom: string; ikon: string }[] = [
  { kalit: "rang",          nom: "Ranglar",       ikon: "layers" },
  { kalit: "mato",          nom: "Mato palitrasi",ikon: "box" },
  { kalit: "shrift",        nom: "Tipografiya",   ikon: "book" },
  { kalit: "masofa",        nom: "Masofa",        ikon: "grid" },
  { kalit: "radius",        nom: "Radius",        ikon: "template" },
  { kalit: "soya",          nom: "Soyalar",       ikon: "layers" },
  { kalit: "harakat",       nom: "Harakat",       ikon: "play" },
  { kalit: "komponentlar",  nom: "Komponentlar",  ikon: "spark" },
];

export function Library() {
  const ui = useUIStore();
  const studio = useStudioStore();
  const [bolim, setBolim] = useState<Bolim>("rang");
  const [nusxa, setNusxa] = useState<string | null>(null);

  /* Token qiymatini nusxalash */
  const nusxala = async (qiymat: string, yorliq?: string) => {
    try {
      await navigator.clipboard.writeText(qiymat);
      setNusxa(qiymat);
      setTimeout(() => setNusxa(null), 1600);
      ui.toast("Nusxalandi", yorliq ? `${yorliq} · ${qiymat}` : qiymat, "ok");
    } catch {
      ui.toast("Nusxalab bo'lmadi", "Brauzer ruxsat bermadi", "warn");
    }
  };

  return (
    <div className="flex flex-col gap-5 fade-up">

      {/* ═══ SARLAVHA ═══ */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="idx text-[10px] font-bold uppercase tracking-[0.2em] text-faint">Tizim</div>
          <h1 className="mt-1 text-[26px] font-bold tracking-[-0.03em] text-ink md:text-[32px]">
            Dizayn kutubxonasi
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-mute">
            Barcha rang, shrift, masofa va komponentlar yagona manbadan olinadi.
            Token o'zgarsa — butun interfeys avtomatik yangilanadi.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
          <Icon name="layers" className="h-4 w-4 text-ink" />
          <div>
            <div className="idx text-[9px] font-bold uppercase tracking-[0.12em] text-faint">Versiya</div>
            <div className="idx text-[11.5px] font-semibold text-ink">1.0 · monoxrom</div>
          </div>
        </div>
      </div>

      {/* ═══ BO'LIMLAR ═══ */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {BOLIMLAR.map((b) => {
          const on = bolim === b.kalit;
          return (
            <button
              key={b.kalit}
              onClick={() => setBolim(b.kalit)}
              className={`flex flex-col items-start gap-1.5 rounded-xl border p-2.5 text-left smooth ${
                on ? "border-accent bg-accent text-white" : "border-line bg-white text-graphite hover:border-line-2"
              }`}
            >
              <Icon name={b.ikon} className={`h-4 w-4 ${on ? "text-white" : "text-neutral-400"}`} />
              <span className="text-[11px] font-semibold leading-tight">{b.nom}</span>
            </button>
          );
        })}
      </div>

      {/* ═══ RANGLAR ═══ */}
      {bolim === "rang" && (
        <div className="flex flex-col gap-4">
          <Card title="Asosiy shkala" right={<Badge>{ASOSIY_RANGLAR.length} token</Badge>}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {ASOSIY_RANGLAR.map((r) => (
                <button
                  key={r.nom}
                  onClick={() => nusxala(r.qiymat, r.nom)}
                  className="group flex items-center gap-3 rounded-xl border border-line bg-white p-2 text-left smooth hover:border-line-2"
                >
                  <span
                    className="h-11 w-11 shrink-0 rounded-xl border border-line-2"
                    style={{ background: r.qiymat }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="idx block text-[11px] font-bold text-ink">{r.nom}</span>
                    <span className="idx block text-[10.5px] text-mute">{r.qiymat}</span>
                    <span className="block text-[10px] text-faint">{r.izoh}</span>
                  </span>
                  <Icon
                    name={nusxa === r.qiymat ? "check" : "copy"}
                    className={`h-3.5 w-3.5 shrink-0 ${nusxa === r.qiymat ? "text-ink" : "text-neutral-300 group-hover:text-ink"}`}
                  />
                </button>
              ))}
            </div>
          </Card>

          <Card title="Holat ranglari" right={<Badge>{HOLAT_RANGLARI.length} token</Badge>}>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {HOLAT_RANGLARI.map((r) => (
                <button
                  key={r.nom}
                  onClick={() => nusxala(r.qiymat, r.nom)}
                  className="flex items-center gap-3 rounded-xl border border-line bg-white p-2 text-left smooth hover:border-line-2"
                >
                  <span className="h-9 w-9 shrink-0 rounded-xl" style={{ background: r.qiymat }} />
                  <span className="min-w-0">
                    <span className="idx block text-[10.5px] font-bold text-ink">{r.nom}</span>
                    <span className="idx block text-[10px] text-mute">{r.qiymat}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <Alert tone="ok">Muvaffaqiyatli saqlandi</Alert>
              <Alert tone="warn">Chiqindi normadan yuqori</Alert>
              <Alert tone="err">Ulanishda xatolik</Alert>
            </div>
          </Card>
        </div>
      )}

      {/* ═══ MATO ═══ */}
      {bolim === "mato" && (
        <Card
          title="Mato palitrasi"
          right={<Badge>{MATO_TOKENLARI.length} rang · 5 guruh</Badge>}
        >
          <p className="mb-4 text-[12.5px] leading-relaxed text-mute">
            Interfeys monoxrom — yagona rang manbai bu matolar. Dizayner faqat
            mato rangiga e'tibor qaratadi, UI esa sokin qoladi.
          </p>

          <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-surface p-3">
            <span className="h-12 w-12 rounded-xl border border-line-2" style={{ background: studio.fabricColorHex }} />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ink">{studio.fabricColorName}</div>
              <div className="idx text-[11px] text-mute">{studio.fabricColorHex.toUpperCase()}</div>
            </div>
            <Badge>joriy tanlov</Badge>
          </div>

          <div className="space-y-4">
            {MATO_GURUHLARI.map((g) => {
              const ranglar = MATO_TOKENLARI.filter((m) => m.guruh === g.kalit);
              return (
                <div key={g.kalit}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-graphite">{g.nom}</span>
                    <span className="h-px flex-1 bg-line" />
                    <span className="idx text-[9.5px] text-faint">{ranglar.length}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {ranglar.map((r) => {
                      const faol = studio.fabricColorHex.toLowerCase() === r.hex.toLowerCase();
                      return (
                        <button
                          key={r.hex}
                          onClick={() => {
                            studio.setFabricColor(r.hex, r.nom);
                            ui.toast("Mato tanlandi", `${r.nomUz} · ${r.hex.toUpperCase()}`, "ok");
                          }}
                          className={`flex items-center gap-2.5 rounded-xl border p-2 text-left smooth ${
                            faol ? "border-ink bg-surface" : "border-line bg-white hover:border-line-2"
                          }`}
                        >
                          <span className="h-9 w-9 shrink-0 rounded-xl border border-line-2 shadow-sm" style={{ background: r.hex }} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[11px] font-semibold text-ink">{r.nomUz}</span>
                            <span className="idx block truncate text-[9.5px] text-mute">{r.nom}</span>
                          </span>
                          {faol && <Icon name="check" className="h-3.5 w-3.5 shrink-0 text-ink" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ═══ SHRIFT ═══ */}
      {bolim === "shrift" && (
        <Card title="Shrift shkalasi" right={<Badge>Inter · IBM Plex Mono</Badge>}>
          <div className="divide-y divide-line">
            {SHRIFT_TOKENS.map((s) => (
              <div key={s.nom} className="flex flex-wrap items-baseline justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className={`${s.klass} min-w-0 flex-1 truncate text-ink`}>
                  Atelier — kiyim dizayni
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="idx text-[10px] font-semibold text-ink">{s.nom}</span>
                  <span className="idx text-[9.5px] text-faint">{s.hajm} · {s.ogirlik} · {s.qator}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-line bg-surface p-3">
            <div className="idx text-[9.5px] font-bold uppercase tracking-[0.14em] text-faint">Qoida</div>
            <p className="mt-1 text-[12px] leading-relaxed text-graphite">
              Sarlavhalar — <span className="font-semibold">-0.03em</span> tracking bilan.
              Raqamlar har doim <span className="idx">tabular-nums</span> (`.tnum`) —
              jadvalda tekis turadi.
            </p>
          </div>
        </Card>
      )}

      {/* ═══ MASOFA ═══ */}
      {bolim === "masofa" && (
        <Card title="Masofa shkalasi" right={<Badge>4pt grid</Badge>}>
          <p className="mb-4 text-[12.5px] leading-relaxed text-mute">
            Barcha bo'shliqlar 4 ga karrali. Karta ichida 16–24, kartalar orasida 16.
          </p>
          <div className="space-y-2">
            {MASOFA_TOKENS.map((m) => (
              <div key={m.nom} className="flex items-center gap-3">
                <span className="idx w-20 shrink-0 text-[10px] font-semibold text-graphite">{m.nom}</span>
                <div className="h-3 rounded bg-ink" style={{ width: `${Math.min(m.qiymat * 4, 280)}px` }} />
                <span className="idx text-[10px] font-semibold text-ink tnum">{m.qiymat}px</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ═══ RADIUS ═══ */}
      {bolim === "radius" && (
        <Card title="Burchak radiusi" right={<Badge>{RADIUS_TOKENS.length} token</Badge>}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {RADIUS_TOKENS.map((r) => (
              <button
                key={r.nom}
                onClick={() => nusxala(r.qiymat, r.nom)}
                className="rounded-xl border border-line bg-white p-3 text-left smooth hover:border-line-2"
              >
                <div className={`h-14 w-full border border-line-2 bg-surface ${r.klass}`} />
                <div className="idx mt-2 text-[10px] font-bold text-ink">{r.nom}</div>
                <div className="idx text-[9.5px] text-mute">{r.qiymat}</div>
                <div className="mt-0.5 text-[9.5px] text-faint">{r.izoh}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* ═══ SOYA ═══ */}
      {bolim === "soya" && (
        <Card title="Soyalar" right={<Badge>{SOYA_TOKENS.length} daraja</Badge>}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SOYA_TOKENS.map((s) => (
              <div key={s.nom} className="rounded-xl border border-line bg-white p-3">
                <div className={`h-16 w-full rounded-xl border border-line bg-white ${s.klass}`} />
                <div className="idx mt-2.5 text-[10px] font-bold text-ink">{s.nom}</div>
                <div className="text-[10px] text-faint">{s.izoh}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* ═══ HARAKAT ═══ */}
      {bolim === "harakat" && (
        <Card title="Harakat va o'tishlar" right={<Badge>ease-out</Badge>}>
          <div className="divide-y divide-line">
            {HARAKAT_TOKENS.map((h) => (
              <div key={h.nom} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <div className="idx text-[11px] font-semibold text-ink">{h.nom}</div>
                  <div className="text-[10px] text-faint">{h.izoh}</div>
                </div>
                <button
                  onClick={() => nusxala(h.qiymat, h.nom)}
                  className="idx rounded-md border border-line px-2 py-1 text-[10px] text-graphite smooth hover:border-ink hover:text-ink"
                >
                  {h.qiymat}
                </button>
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-xl border border-line bg-surface p-3 text-[12px] leading-relaxed text-graphite">
            <span className="font-semibold text-ink">Qoida:</span> hover 120ms, sahifa
            o'tishi 220ms. Foydalanuvchi `prefers-reduced-motion` yoqsa — animatsiya o'chadi.
          </p>
        </Card>
      )}

      {/* ═══ KOMPONENTLAR ═══ */}
      {bolim === "komponentlar" && (
        <div className="flex flex-col gap-4">

          {/* Tugmalar */}
          <Card title="Button" right={<Badge>5 variant</Badge>}>
            <div className="flex flex-wrap items-center gap-2.5">
              <Btn variant="primary" onClick={() => ui.toast("Primary", "Asosiy harakat", "ok")}>Asosiy</Btn>
              <Btn variant="secondary">Ikkilamchi</Btn>
              <Btn variant="ghost">Shaffof</Btn>
              <Btn variant="danger">O'chirish</Btn>
              <Btn variant="primary" disabled>O'chirilgan</Btn>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <Btn variant="primary" size="sm">Kichik</Btn>
              <Btn variant="primary" size="md">O'rta</Btn>
              <Btn variant="primary" size="lg">Katta</Btn>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Badges */}
            <Card title="Badge va holat">
              <div className="flex flex-wrap gap-2">
                <Badge>Neytral</Badge>
                <Badge><Icon name="lock" className="h-2.5 w-2.5" /> Qulf</Badge>
                <Badge>01 · Studiya</Badge>
                <Badge><Icon name="check" className="h-2.5 w-2.5" /> Tayyor</Badge>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-3">
                {[
                  { t: "ok" as const, n: "Faol" },
                  { t: "warn" as const, n: "Kutilmoqda" },
                  { t: "idle" as const, n: "Bo'sh" },
                  { t: "err" as const, n: "Xato" },
                ].map((s) => (
                  <span key={s.n} className="flex items-center gap-1.5 text-[11px] text-graphite">
                    <StatusDot tone={s.t} /> {s.n}
                  </span>
                ))}
              </div>
            </Card>

            {/* Segmented + Toggle */}
            <Card title="Tanlov">
              <Segmented
                options={[
                  { value: "a", label: "Umumiy" },
                  { value: "b", label: "Loyihalar" },
                  { value: "c", label: "Sozlamalar" },
                ]}
                value={"a"}
                onChange={() => ui.toast("Tanlandi", "Segment ishlaydi", "info")}
              />
              <div className="mt-4 space-y-3">
                <Toggle checked onChange={() => {}} label="Avtosaqlash yoqilgan" />
                <Toggle checked={false} onChange={() => {}} label="Qorong'i mavzu" />
              </div>
            </Card>

            {/* Stat */}
            <Card title="Stat va progress">
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Jami dona" value={280} unit="dona" icon="box" sub="5 razmer" />
                <Stat label="Chiqindi" value="7.3" unit="%" icon="chart" trend={{ qiymat: "normada", yaxshi: true }} />
              </div>
              <div className="mt-3 space-y-2">
                <ProgressBar value={75} height="h-1.5" />
                <ProgressBar value={45} tone="ok" height="h-2" />
              </div>
            </Card>

            {/* Alerts */}
            <Card title="Xabarlar">
              <div className="space-y-2">
                <Alert tone="info" title="Ma'lumot">Backend hali ulanmagan.</Alert>
                <Alert tone="warn" title="Ogohlantirish">Chiqindi 8% dan yuqori.</Alert>
                <Alert tone="ok" title="Muvaffaqiyat">Loyiha saqlandi.</Alert>
                <Alert tone="err" title="Xatolik">Ulanishda muammo.</Alert>
              </div>
            </Card>
          </div>

          {/* Empty state */}
          <Card title="Empty State">
            <EmptyState
              icon="layers"
              title="Hali loyiha yo'q"
              body="Studiyada lekalo chizing va saqlang — loyihalar shu yerda paydo bo'ladi."
              action={<Btn variant="primary" size="sm"><Icon name="plus" className="h-3 w-3" /> Yangi loyiha</Btn>}
            />
          </Card>

          {/* Inventar */}
          <Card title="Komponentlar inventari" right={<Badge>{KOMPONENTLAR.length} komponent</Badge>}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    {["Komponent", "Guruh", "Tavsif", "Holatlar"].map((h) => (
                      <th key={h} className="py-2 pr-4 text-[9.5px] font-bold uppercase tracking-[0.12em] text-faint">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {KOMPONENTLAR.map((k) => (
                    <tr key={k.nom} className="border-b border-line/70 last:border-0 smooth hover:bg-surface">
                      <td className="py-2.5 pr-4 text-[12px] font-semibold text-ink">{k.nom}</td>
                      <td className="py-2.5 pr-4 text-[11px] text-mute">{k.guruh}</td>
                      <td className="py-2.5 pr-4 text-[11px] text-mute">{k.tavsif}</td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {k.holatlar.map((h) => (
                            <span key={h} className="idx rounded border border-line bg-surface px-1.5 py-0.5 text-[9px] text-graphite">
                              {h}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ═══ QO'LLANMA ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {[
          { i: "layers", t: "Yagona manba", d: "Rang yoki masofa faqat tokens.ts da o'zgaradi — komponentlarga tegmasdan." },
          { i: "grid", t: "4pt grid", d: "Barcha bo'shliqlar 4 ga karrali. Karta ichida 16–24, orasida 16." },
          { i: "users", t: "Matn ohangi", d: "Qisqa, aniq, foydalanuvchi tilida. Texnik atama faqat kerak bo'lsa." },
        ].map((q) => (
          <div key={q.t} className="rounded-xl border border-line bg-white p-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface text-ink">
              <Icon name={q.i} className="h-4 w-4" />
            </div>
            <div className="mt-2.5 text-[12.5px] font-semibold text-ink">{q.t}</div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{q.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
