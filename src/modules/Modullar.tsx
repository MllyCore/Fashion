/**
 * ATELIER.OS — Modullar / Handoff sahifasi
 * =========================================
 * Faqat bizning modul faol. Tashqi jamoalar modullari kodi `src/modules/`
 * ichida saqlanadi, lekin asosiy ilovaga ulanmagan.
 */

import { useState } from "react";
import { BIZNING_MODULLAR, TASHQI_MODULLAR, HOLAT_NOMI, type ModulMeta } from "./registry";
import { Card, Icon, Badge, Alert } from "../shared/ui.tsx";

export function Modullar({ studioOchish, sahifaOchish }: {
  studioOchish: () => void;
  sahifaOchish?: (id: string) => void;
}) {
  const [tanlangan, setTanlangan] = useState<ModulMeta | null>(null);

  return (
    <div className="flex flex-col gap-5 fade-up">

      {/* Sarlavha */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
            Jamoa taqsimoti
          </div>
          <h1 className="mt-1.5 text-[30px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[38px]">
            Modullar
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-mute">
            ATELIER.OS beshta mustaqil moduldan iborat. Har birini alohida jamoa
            ishlab chiqadi — hech kim boshqasining papkasiga tegmaydi.
          </p>
        </div>
        <button
          onClick={studioOchish}
          className="smooth flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[12.5px] font-semibold text-white shadow-sm hover:bg-accent-2"
        >
          <Icon name="palette" className="h-3.5 w-3.5" />
          AI Studio'ni ochish
        </button>
      </div>

      {/* Bizning modul — katta karta */}
      {BIZNING_MODULLAR.map((m) => (
        <div key={m.id} className="relative overflow-hidden rounded-2xl gradient-accent p-6 shadow-apple-lg">
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-24 right-32 h-44 w-44 rounded-full bg-white/[0.04]" />

          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 max-w-2xl">
              <div className="flex items-center gap-2">
                <span className="idx rounded-full bg-white/15 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-white">
                  {HOLAT_NOMI[m.holat]}
                </span>
                <span className="idx text-[9.5px] font-medium uppercase tracking-[0.14em] text-accent-bright">
                  {m.jamoa}
                </span>
              </div>
              <h2 className="mt-3 text-[24px] font-bold tracking-[-0.03em] text-white md:text-[28px]">
                {m.toliqNom}
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">{m.tavsif}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.vazifalar.map((v) => (
                  <span key={v} className="idx rounded border border-white/15 bg-white/[0.07] px-2 py-1 text-[10px] text-white/70">
                    {v}
                  </span>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <span className="idx rounded bg-black/20 px-2 py-1 text-[9.5px] text-white/60">{m.papka}</span>
                {m.api.map((a) => (
                  <span key={a} className="idx rounded bg-black/20 px-2 py-1 text-[9.5px] text-accent-bright">{a}</span>
                ))}
              </div>
            </div>

            <button
              onClick={studioOchish}
              className="smooth flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[12.5px] font-bold text-accent shadow-sm hover:bg-white/90"
            >
              Ochish <Icon name="chevronRight" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}

      {/* Tashqi modullar */}
      <div>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <div className="idx text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
              Boshqa jamoalar
            </div>
            <h2 className="mt-1 text-[18px] font-semibold tracking-[-0.02em] text-ink">
              {TASHQI_MODULLAR.length} modul · ishlaydi
            </h2>
          </div>
          <Badge tone="ok">Faol</Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {TASHQI_MODULLAR.map((m) => (
            <button
              key={m.id}
              onClick={() => setTanlangan(tanlangan?.id === m.id ? null : m)}
              className={`group flex flex-col gap-2 rounded-2xl border p-4 text-left smooth ${
                tanlangan?.id === m.id
                  ? "border-accent/40 bg-accent-soft/50 shadow-apple"
                  : "border-line/70 bg-white shadow-apple hover:border-accent/30 hover:shadow-apple-lg"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-graphite">
                  <Icon
                    name={m.id === "academy" ? "book" : m.id === "profile" ? "users" : m.id === "dashboard" ? "chart" : "palette"}
                    className="h-4 w-4"
                  />
                </span>
                <Icon name="check" className="h-3 w-3 text-ok" />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-ink">{m.nom}</div>
                <div className="mt-0.5 text-[10.5px] leading-snug text-mute">{m.jamoa}</div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line/70 pt-2">
                <span className="idx text-[9px] text-faint">{m.papka.replace("src/modules/", "")}</span>
                {sahifaOchish && m.id !== "studio" ? (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); sahifaOchish(m.id === "design-system" ? "tizim" : m.id); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); sahifaOchish(m.id === "design-system" ? "tizim" : m.id); } }}
                    className="idx flex cursor-pointer items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[8.5px] font-semibold text-white smooth hover:bg-accent-2"
                  >
                    Ochish <Icon name="chevronRight" className="h-2.5 w-2.5" />
                  </span>
                ) : (
                  <span className="idx rounded bg-surface px-1.5 py-0.5 text-[8.5px] font-semibold uppercase tracking-wider text-mute">
                    {HOLAT_NOMI[m.holat]}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Tanlangan tashqi modul tafsiloti */}
      {tanlangan && tanlangan.holat !== "bizniki" && (
        <Card
          title={`${tanlangan.toliqNom} — ${tanlangan.jamoa}`}
          right={
            <button onClick={() => setTanlangan(null)} className="text-[11px] font-medium text-mute hover:text-ink">
              Yopish
            </button>
          }
        >
          <p className="text-[12.5px] leading-relaxed text-mute">{tanlangan.tavsif}</p>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-faint">Vazifalar</div>
              <ul className="space-y-1.5">
                {tanlangan.vazifalar.map((v) => (
                  <li key={v} className="flex items-start gap-2 text-[12px] leading-snug text-graphite">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                    {v}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-faint">Integratsiya</div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between rounded-lg bg-surface px-2.5 py-1.5">
                  <span className="text-[10.5px] text-mute">Papka</span>
                  <span className="idx text-[10px] font-semibold text-ink">{tanlangan.papka}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-surface px-2.5 py-1.5">
                  <span className="text-[10.5px] text-mute">Kirish fayli</span>
                  <span className="idx truncate text-[10px] font-semibold text-ink">{tanlangan.kirish}</span>
                </div>
                {tanlangan.api.map((a) => (
                  <div key={a} className="flex items-center justify-between rounded-lg bg-surface px-2.5 py-1.5">
                    <span className="text-[10.5px] text-mute">API</span>
                    <span className="idx text-[10px] font-semibold text-accent">{a}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {sahifaOchish && (
              <button
                onClick={() => sahifaOchish(tanlangan.id === "design-system" ? "tizim" : tanlangan.id)}
                className="smooth flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-2 text-[11.5px] font-semibold text-white hover:bg-accent-2"
              >
                Modulni ochish <Icon name="arrow" className="h-3 w-3" />
              </button>
            )}
            <span className="idx rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] text-mute">
              {tanlangan.jamoa}
            </span>
          </div>

          <div className="mt-4">
            <Alert tone="info" title="Jamoa qoidasi">
              Modul allaqachon <code className="idx rounded bg-white px-1 py-0.5">app/App.tsx</code> ga ulangan.
              Har bir jamoa faqat o&apos;z papkasida ishlaydi: <code className="idx rounded bg-white px-1 py-0.5">{tanlangan.papka}</code>.
              Kod konflikti bo&apos;lmaydi.
            </Alert>
          </div>
        </Card>
      )}

      {/* Qoidalar */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {[
          {
            i: "layers",
            t: "Alohida papka",
            d: "Har bir modul o'z papkasida. Boshqasining kodiga tegish taqiqlanadi.",
          },
          {
            i: "settings",
            t: "Yagona shared qatlam",
            d: "UI kit, tiplar va API faqat shared/ da. Modul o'z UI'sini yozmaydi.",
          },
          {
            i: "check",
            t: "Registry orqali ulash",
            d: "Har bir modul reestrda ro'yxatga olingan — holat va egasi aniq.",
          },
        ].map((q) => (
          <div key={q.t} className="rounded-2xl border border-line/80 bg-white p-4 shadow-apple">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Icon name={q.i} className="h-4 w-4" />
            </span>
            <div className="mt-2.5 text-[12.5px] font-semibold text-ink">{q.t}</div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{q.d}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
