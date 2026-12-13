/**
 * ATELIER.OS — Dashboard
 * =======================
 * Bosh sahifa: KPI, tezkor harakatlar, mato palitrasi, loyihalar va progress.
 */

import { useMemo } from "react";
import { Card, Icon, Stat, Btn, Badge, ProgressBar, EmptyState, StatusDot } from '../../shared/ui.tsx';
import { useStudioStore, totalUnits } from '../../studio/store.ts';
import { useAcademyStore, CERT_THRESHOLD } from '../academy/store.ts';
import { useProfilStore, sanaFormat, toliqIsm } from '../profile/store.ts';
import { useLoyihalarStore, meningLoyihalarim } from '../loyihalar/store.ts';
import { KiyimSilueti, qorongRang, muqovaFoni } from '../../shared/KiyimSilueti.tsx';
import { korsatishMaydonlari } from '../loyihalar/store.ts';
import { MATO_PALITRASI, MATO_GURUHLARI } from '../../studio/data/fabrics.ts';
import { GARMENTS, SIZE_KEYS } from '../../shared/types.ts';

export function Dashboard({ ochish }: { ochish: (s: "studio" | "academy" | "profil" | "tizim") => void }) {
  const studio = useStudioStore();
  const akademiya = useAcademyStore();
  const profil = useProfilStore();
  /* Loyihalar — ommaviy ombordan, faqat o'zimizniki */
  const barchaLoyihalar = useLoyihalarStore((st) => st.loyihalar);
  const meningLoyihalar = meningLoyihalarim(
    barchaLoyihalar,
    toliqIsm(profil.ism, profil.familiya) || "Foydalanuvchi"
  );

  const total = totalUnits(studio.sizes);
  const sertifikat = akademiya.xp >= CERT_THRESHOLD;
  const xpFoiz = Math.min(100, Math.round((akademiya.xp / CERT_THRESHOLD) * 100));
  const ml = studio.calcResult;

  /* Palitrani guruhlar bo'yicha */
  const guruhlar = useMemo(
    () => MATO_GURUHLARI.map((g) => ({ ...g, ranglar: MATO_PALITRASI.filter((m) => m.guruh === g.kalit) })),
    [],
  );

  return (
    <div className="flex flex-col gap-4 fade-up">

      {/* ═══ XUSH KELIBSIZ ═══ */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-faint">ATELIER.OS</div>
          <h1 className="mt-1.5 text-[30px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[38px]">
            Xayrli kun, {profil.ism}
          </h1>
          <p className="mt-2 text-[13.5px] text-mute">
            {sanaFormat(Date.now())} · ish maydoni tayyor
          </p>
        </div>
        <div className="flex gap-2">
          <Btn variant="primary" size="md" onClick={() => ochish("studio")}>
            <Icon name="pencil" className="h-3.5 w-3.5" />
            Lekalo chizish
          </Btn>
          <Btn variant="secondary" size="md" onClick={() => ochish("academy")}>
            <Icon name="book" className="h-3.5 w-3.5" />
            Akademiya
          </Btn>
        </div>
      </div>

      {/* ═══ AKSENT PANEL ═══ */}
      <div className="relative overflow-hidden rounded-2xl gradient-accent p-5 md:p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/[0.04]" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="idx text-[9.5px] font-semibold uppercase tracking-[0.2em] text-accent-bright">
              Bugungi smena · {GARMENTS[studio.garmentType].labelUz}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-white">
              <span className="idx text-[32px] font-bold leading-none tracking-[-0.02em] tnum">{total}</span>
              <span className="text-[12px] text-white/60">dona tayyorlash rejasi</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-white/70">
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-accent-bright" />
                {studio.fabricColorName}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-gold-3" />
                {studio.pieces.length} bo'lak
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-white/50" />
                chiqindi {ml ? ml.wastePct.toFixed(1) : "—"}%
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => ochish("studio")}
              className="smooth flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[12px] font-semibold text-accent shadow-sm hover:bg-white/90"
            >
              <Icon name="pencil" className="h-3.5 w-3.5" />
              Lekalo chizish
            </button>
            <button
              onClick={() => ochish("academy")}
              className="smooth flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[12px] font-semibold text-white backdrop-blur hover:bg-white/15"
            >
              <Icon name="book" className="h-3.5 w-3.5" />
              Akademiya
            </button>
          </div>
        </div>
      </div>

      {/* ═══ KPI ═══ */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Ishlab chiqarish"
          value={total}
          unit="dona"
          icon="box"
          accent="accent"
          sub={`${Object.values(studio.sizes).filter((v) => v > 0).length} razmer faol`}
        />
        <Stat
          label="Mato sarfi"
          value={ml ? ml.meters.toFixed(1) : "—"}
          unit="m"
          icon="layers"
          accent="gold"
          sub={`${studio.pieces.length} lekalo bo'lagi`}
        />
        <Stat
          label="Chiqindi"
          value={ml ? ml.wastePct.toFixed(1) : "—"}
          unit="%"
          icon="chart"
          accent="ok"
          trend={ml ? { qiymat: ml.isWithinNorm ? "normada" : "yuqori", yaxshi: ml.isWithinNorm } : undefined}
        />
        <Stat
          label="Dona tannarxi"
          value={ml ? `${((ml.perUnit ?? 0) / 1000).toFixed(0)}k` : "—"}
          unit="so'm"
          icon="award"
          accent="accent"
          sub={studio.fabricColorName}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">

        {/* ═══ MATO PALITRASI ═══ */}
        <Card
          title="Mato palitrasi"
          
          className="lg:col-span-7"
          pad="p-4"
          right={
            <button
              onClick={() => ochish("studio")}
              className="idx flex items-center gap-1 text-[10px] font-semibold text-mute smooth hover:text-ink"
            >
              Studiyada ochish
              <Icon name="chevronRight" className="h-3 w-3" />
            </button>
          }
        >
          <div className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2">
            <div className="flex items-center gap-2.5">
              <span
                className="h-8 w-8 rounded-md border border-line-2"
                style={{ background: studio.fabricColorHex }}
              />
              <div>
                <div className="text-[11.5px] font-semibold text-ink">{studio.fabricColorName}</div>
                <div className="idx text-[10px] text-mute">{studio.fabricColorHex.toUpperCase()}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="idx text-[9px] font-bold uppercase tracking-[0.12em] text-faint">Kiyim</div>
              <div className="text-[11.5px] font-semibold text-ink">{GARMENTS[studio.garmentType].labelUz}</div>
            </div>
          </div>

          <div className="mt-3 space-y-2">
            {guruhlar.map((g) => (
              <div key={g.kalit}>
                <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-faint">{g.nom}</div>
                <div className="flex flex-wrap gap-1.5">
                  {g.ranglar.map((r) => {
                    const faol = studio.fabricColorHex.toLowerCase() === r.hex.toLowerCase();
                    return (
                      <button
                        key={r.hex}
                        onClick={() => studio.setFabricColor(r.hex, r.nom)}
                        title={`${r.nomUz} · ${r.nom}`}
                        style={{ background: r.hex }}
                        className={`h-7 w-7 rounded-md border-2 smooth ${
                          faol ? "border-ink scale-110 shadow-sm" : "border-line-2 hover:border-neutral-400 hover:scale-105"
                        }`}
                        aria-label={r.nomUz}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* ═══ AKADEMIYA PROGRESSI ═══ */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <Card title="O'qish progressi"  pad="p-4" right={<Badge>{akademiya.completedModules.length}/3</Badge>}>
            <div className="flex items-baseline justify-between">
              <div className="flex items-baseline gap-1">
                <span className="idx text-[30px] font-bold leading-none text-ink tnum">{akademiya.xp}</span>
                <span className="idx text-[12px] text-mute">/ {CERT_THRESHOLD} XP</span>
              </div>
              <span className={`idx text-[11px] font-semibold ${sertifikat ? "text-ok" : "text-mute"}`}>
                {sertifikat ? "Sertifikat faol" : `${CERT_THRESHOLD - akademiya.xp} qoldi`}
              </span>
            </div>
            <ProgressBar value={xpFoiz} tone={sertifikat ? "ok" : "accent"} height="h-2" className="mt-2.5" />
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["Mato normasi", "3D fitting", "Bosma texnologiyasi"].map((m, i) => {
                const tug = akademiya.completedModules.length > i;
                return (
                  <span
                    key={m}
                    className={`idx rounded border px-1.5 py-1 text-[9.5px] ${
                      tug ? "border-ink bg-ink text-white" : "border-line bg-surface text-mute"
                    }`}
                  >
                    {tug ? "✓ " : ""}{m}
                  </span>
                );
              })}
            </div>
            <Btn variant="secondary" size="sm" className="mt-3 w-full" onClick={() => ochish("academy")}>
              Davom etish
              <Icon name="arrow" className="h-3 w-3" />
            </Btn>
          </Card>

          {/* Profil */}
          <Card title="Hisob"  pad="p-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[13px] font-black text-white"
                style={{ background: profil.avatarRang }}
              >
                {profil.ism.charAt(0)}{profil.familiya.charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-ink">
                  {toliqIsm(profil.ism, profil.familiya)}
                </div>
                <div className="truncate text-[10.5px] text-mute">{profil.email}</div>
              </div>
              <button
                onClick={() => ochish("profil")}
                className="idx shrink-0 rounded-md border border-line px-2 py-1 text-[9.5px] font-semibold text-graphite smooth hover:border-ink hover:text-ink"
              >
                Ochish
              </button>
            </div>
          </Card>
        </div>
      </div>

      {/* ═══ RAZMER + LOYIHALAR ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">

        {/* Razmer matritsasi */}
        <Card title="Hajm taqsimoti"  className="lg:col-span-5" pad="p-4">
          <div className="space-y-1.5">
            {SIZE_KEYS.map((sz) => {
              const qiymat = studio.sizes[sz] ?? 0;
              const foiz = total ? (qiymat / Math.max(...Object.values(studio.sizes), 1)) * 100 : 0;
              return (
                <div key={sz} className="flex items-center gap-2">
                  <span className="idx w-7 shrink-0 text-[10px] font-semibold text-mute">{sz}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-ink smooth" style={{ width: `${foiz}%` }} />
                  </div>
                  <span className="idx w-8 shrink-0 text-right text-[10.5px] font-semibold text-ink tnum">{qiymat}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2">
            <span className="text-[11px] font-medium text-mute">Jami hajm</span>
            <span className="idx text-[14px] font-bold text-ink tnum">{total} dona</span>
          </div>
        </Card>

        {/* Loyihalar */}
        <Card
          title="Loyihalar"
          
          className="lg:col-span-7"
          pad="p-0"
          right={<Badge>{meningLoyihalar.length}</Badge>}
        >
          {meningLoyihalar.length === 0 ? (
            <EmptyState
              icon="layers"
              title="Hali loyiha yo'q"
              body="Birinchi lekalongizni chizing — saqlaganingizdan so'ng shu yerda ko'rinadi."
              action={
                <Btn variant="primary" size="sm" onClick={() => ochish("studio")}>
                  <Icon name="plus" className="h-3 w-3" />
                  Boshlash
                </Btn>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {meningLoyihalar.slice(0, 5).map((xom) => {
                /* Ko'rsatish maydonlari sahnadan — eski loyihalarda yo'q */
                const l = { ...xom, ...korsatishMaydonlari(xom) };
                return (
                <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 smooth hover:bg-surface">
                  {/* Muqova — loyiha turiga mos siluet bilan */}
                  <span
                    className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line"
                    style={{ background: muqovaFoni(l.matoRangHex, l.kiyimTuriKodi) }}
                    title={`${l.kiyimTuri} · ${l.matoRangNomi}`}
                  >
                    <KiyimSilueti
                      tur={l.kiyimTuriKodi}
                      rang={qorongRang(l.matoRangHex) ? "#ffffff" : "#0b1220"}
                      opasiti={0.85}
                      toldirish={qorongRang(l.matoRangHex) ? "rgba(255,255,255,0.16)" : "rgba(11,18,32,0.09)"}
                      className="h-7 w-7"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="idx truncate text-[11.5px] font-semibold text-ink">{l.nom}</div>
                    <div className="text-[10px] text-mute">
                      {l.kiyimTuri} · {l.bolaklarSoni} bo'lak · {sanaFormat(l.yaratilgan)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="idx text-[12px] font-bold text-ink tnum">{l.jami}</div>
                    <div className="idx text-[9px] text-faint">dona</div>
                  </div>
                  <StatusDot tone="ok" />
                </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* ═══ KO'NIKMALAR + TEZKOR ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card title="Kasbiy ko'nikmalar" className="lg:col-span-5" pad="p-4">
          <div className="space-y-2.5">
            {profil.konikmalar.slice(0, 5).map((k) => (
              <div key={k.nom}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-graphite">{k.nom}</span>
                  <span className="idx text-[10px] font-semibold text-ink tnum">{k.foiz}%</span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full gradient-accent smooth" style={{ width: `${k.foiz}%` }} />
                </div>
              </div>
            ))}
          </div>
          <button
            onClick={() => ochish("profil")}
            className="mt-3 flex w-full items-center justify-center gap-1 text-[10.5px] font-semibold text-mute smooth hover:text-ink"
          >
            Barcha ko'nikmalar <Icon name="chevronRight" className="h-3 w-3" />
          </button>
        </Card>

        <Card title="Sertifikatlar" className="lg:col-span-4" pad="p-4">
          <div className="space-y-2">
            {profil.sertifikatlar.slice(0, 3).map((sert) => (
              <div key={sert.id} className="flex items-start gap-2.5 rounded-xl border border-line bg-surface/60 p-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink text-white">
                  <Icon name="award" className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold text-ink">{sert.nom}</div>
                  <div className="idx truncate text-[9.5px] text-faint">{sert.kod} · {sert.sana}</div>
                </div>
              </div>
            ))}
            {profil.sertifikatlar.length === 0 && (
              <div className="py-4 text-center text-[11px] text-mute">Hali sertifikat yo'q</div>
            )}
          </div>
        </Card>

        <Card title="Modullar" className="lg:col-span-3" pad="p-4">
          <div className="space-y-1.5">
            {[
              { n: "AI Studio", i: "palette", s: "studio" as const, t: "Lekalo" },
              { n: "Akademiya", i: "book", s: "academy" as const, t: `${akademiya.completedModules.length}/15` },
              { n: "Profil", i: "users", s: "profil" as const, t: `${profil.konikmalar.length} ko'nikma` },
              { n: "Dizayn tizimi", i: "settings", s: "tizim" as const, t: "Tokenlar" },
            ].map((h) => (
              <button
                key={h.n}
                onClick={() => ochish(h.s)}
                className="group flex w-full items-center gap-2 rounded-xl border border-line bg-white px-2.5 py-2 text-left smooth hover:border-accent/30 hover:bg-accent-soft/50"
              >
                <Icon name={h.i} className="h-3.5 w-3.5 text-accent/70" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-medium text-graphite">{h.n}</span>
                  <span className="idx block text-[9px] text-faint">{h.t}</span>
                </span>
                <Icon name="chevronRight" className="h-3 w-3 text-neutral-300 group-hover:text-accent" />
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
