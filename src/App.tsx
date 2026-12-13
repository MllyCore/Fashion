import { useEffect, useMemo, useState } from "react";
import { Logo, Toasts, Icon, StatusDot, Alert, Badge } from "./components/ui";
import { XatolikChegarasi } from "./components/ErrorBoundary";
import { Studio } from "./sectors/studio/Studio";
import { EdTech } from "./sectors/edtech/EdTech";
import { TezKunda } from "./sectors/placeholder/TezKunda";
import { SEKTORLAR, sektorOlish, type SektorId } from "./sectors/registry";
import { useAcademyStore, CERT_THRESHOLD } from "./store/useAcademyStore";
import { isBackendConnected } from "./services/api";

import studioImg from "./assets/studio-table.jpg";
import academyImg from "./assets/academy.jpg";

/* ═══════════════════════════════════════════════════════════════
   HERO — 1-2 sektor uchun kengaytirilgan, 3-5 uchun ixcham
   ═══════════════════════════════════════════════════════════════ */

const HERO = {
  1: {
    img: studioImg,
    gradient: "from-[#0b1220] via-[#101c2e] to-[#1a2d45]",
    xususiyatlar: ["Bezier lekalo", "Real-time 3D", "Area hisob", "8× mato rangi"],
  },
  2: {
    img: academyImg,
    gradient: "from-[#0b1220] via-[#1a2333] to-[#2a3d2f]",
    xususiyatlar: ["AI simulyator", "XP tizimi", "Sertifikat", "3 modul"],
  },
} as const;

const SANOAT_ASBOBLARI = [
  { guruh: "3D kiyim va fitting", asoslar: ["CLO 3D", "Browzwear", "Style3D", "Optitex"] },
  { guruh: "Lekalo CAD / grading", asoslar: ["Lectra Modaris", "Gerber AccuMark", "Gemini", "Assyst"] },
  { guruh: "Grafika va bosma", asoslar: ["Illustrator", "CorelDRAW", "Photoshop"] },
  { guruh: "PLM va ishlab chiqarish", asoslar: ["Centric PLM", "Kubix Link", "YuniquePLM"] },
] as const;

/* ═══════════════════════════════════════════════════════════════
   ASOSIY ILOVA
   ═══════════════════════════════════════════════════════════════ */

export default function App() {
  const [faolSektor, setFaolSektor] = useState<SektorId>(1);
  const [mobilYopildi, setMobilYopildi] = useState(false);

  const xp = useAcademyStore((s) => s.xp);

  const sektor = useMemo(() => sektorOlish(faolSektor), [faolSektor]);
  const sertifikat = xp >= CERT_THRESHOLD;
  const xpFoizi = Math.min(100, Math.round((xp / CERT_THRESHOLD) * 100));
  const hero = faolSektor === 1 || faolSektor === 2 ? HERO[faolSektor] : null;

  /* Klaviatura: 1–5 sektor almashtirish */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      const raqam = Number(e.key);
      if (raqam >= 1 && raqam <= 5) setFaolSektor(raqam as SektorId);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="min-h-screen bg-paper">

      {/* ═══════════════ YUQORI PANEL ═══════════════ */}
      <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1560px] flex-col gap-2.5 px-4 py-2.5 md:flex-row md:items-center md:gap-5 md:px-6">

          {/* Logotip */}
          <div className="flex shrink-0 items-center gap-3">
            <Logo size={34} />
            <div className="leading-none">
              <div className="text-[16px] font-extrabold tracking-tight text-ink">
                TEXFLOW<span className="text-gold">.</span>
                <span className="ml-1.5 text-[11px] font-semibold tracking-[0.18em] text-slate-400">CAD</span>
              </div>
              <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                Kiyim dizayni platformasi
              </div>
            </div>
          </div>

          {/* Navigatsiya — 5 sektor */}
          <nav className="flex flex-1 items-center gap-0.5 overflow-x-auto" aria-label="Sektorlar">
            {SEKTORLAR.map((sek) => {
              const on = sek.id === faolSektor;
              const tashqi = sek.holat === "tashqi";
              return (
                <button
                  key={sek.id}
                  onClick={() => setFaolSektor(sek.id)}
                  aria-current={on ? "page" : undefined}
                  title={tashqi ? `${sek.jamoa} tomonidan ishlab chiqilmoqda` : sek.toliqNom}
                  className={`group relative flex h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[12.5px] font-semibold smooth ${
                    on
                      ? "bg-ink text-white shadow-sm"
                      : tashqi
                      ? "text-slate-400 hover:bg-surface hover:text-slate-600"
                      : "text-slate-500 hover:bg-surface hover:text-ink"
                  }`}
                >
                  <span
                    className={`idx text-[10px] font-bold ${
                      on ? "text-gold-3" : tashqi ? "text-slate-300" : "text-gold"
                    }`}
                  >
                    0{sek.id}
                  </span>
                  {sek.nom}
                  {tashqi && (
                    <Icon name="lock" className={`h-2.5 w-2.5 ${on ? "text-white/50" : "text-slate-300"}`} />
                  )}
                </button>
              );
            })}
          </nav>

          {/* O'ng: XP */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              onClick={() => setFaolSektor(2)}
              className="hidden items-center gap-2.5 rounded-lg border border-line bg-white px-2.5 py-1.5 smooth hover:border-line-2 sm:flex"
              title="Akademiya progressi"
            >
              <Icon name={sertifikat ? "award" : "spark"} className={`h-4 w-4 ${sertifikat ? "text-ok" : "text-gold"}`} />
              <div className="text-left leading-none">
                <div className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">
                  {sertifikat ? "Sertifikat" : "Sertifikatga qadar"}
                </div>
                <div className={`idx mt-1 text-[11.5px] font-semibold tnum ${sertifikat ? "text-ok" : "text-ink"}`}>
                  {sertifikat ? "Tayyor" : `${xp} / ${CERT_THRESHOLD} XP`}
                </div>
              </div>
              <div className="h-6 w-1 overflow-hidden rounded-full bg-line">
                <div className={`h-full w-full rounded-full ${sertifikat ? "bg-ok" : "bg-gold"}`} style={{ height: `${xpFoizi}%`, marginTop: `${100 - xpFoizi}%` }} />
              </div>
            </button>

            <div className="flex items-center gap-2 rounded-lg bg-ink px-3 py-2 text-white">
              <StatusDot tone={sertifikat ? "ok" : "warn"} pulse={!sertifikat} />
              <span className="idx text-[12px] font-semibold tnum">{xp}</span>
              <span className="idx text-[9px] font-bold uppercase tracking-wider text-white/45">XP</span>
            </div>
          </div>
        </div>

        <div className="h-0.5 w-full bg-line">
          <div className={`h-full transition-all duration-700 ${sertifikat ? "bg-ok" : "bg-gold"}`} style={{ width: `${xpFoizi}%` }} />
        </div>
      </header>

      {/* ═══════════════ ASOSIY KONTENT ═══════════════ */}
      <main className="mx-auto max-w-[1560px] px-4 pb-14 pt-4 md:px-6">

        {/* Mobil ogohlantirish */}
        {!mobilYopildi && (
          <div className="mb-3 sm:hidden">
            <Alert tone="warn" title="Mobil qurilma">
              CAD Studio katta ekran va sichqoncha uchun. To'liq imkoniyatlar uchun kompyuterdan foydalaning.
            </Alert>
            <button onClick={() => setMobilYopildi(true)} className="mt-1.5 text-[11px] font-semibold text-slate-400">
              Tushundim, yopish
            </button>
          </div>
        )}

        {/* ─── Hero ─── */}
        <div className="relative overflow-hidden rounded-2xl border border-ink">
          {hero && (
            <img src={hero.img} alt="" aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-luminosity" />
          )}
          <div
            className={`absolute inset-0 ${
              hero ? `bg-gradient-to-r ${hero.gradient}` : "bg-gradient-to-r from-[#0b1220] via-[#101827] to-[#1c2635]"
            } opacity-95`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          <div className="scan pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/[0.07] to-transparent" />

          <div className="relative flex flex-col gap-5 px-5 py-6 md:flex-row md:items-end md:justify-between md:px-8 md:py-7">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="idx rounded border border-gold/40 bg-gold/10 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.2em] text-gold-3">
                  0{sektor.id} · {sektor.toliqNom}
                </span>
                {sektor.holat === "faol" ? (
                  <>
                    <StatusDot tone="ok" pulse />
                    <span className="idx text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">Faol</span>
                  </>
                ) : (
                  <span className="idx flex items-center gap-1.5 rounded border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-white/60">
                    <Icon name="lock" className="h-2.5 w-2.5" />
                    {sektor.jamoa}
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-[23px] font-extrabold leading-[1.12] tracking-tight text-white md:text-[32px]">
                {sektor.toliqNom}
                {sektor.holat === "faol" && " — bizning mas'uliyat"}
              </h1>
              <p className="mt-2 max-w-xl text-[12.5px] leading-relaxed text-white/65 md:text-[13px]">
                {sektor.tavsif}
              </p>

              {hero && (
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {hero.xususiyatlar.map((x) => (
                    <span key={x} className="idx rounded border border-white/12 bg-white/[0.06] px-2 py-1 text-[10px] font-medium text-white/70">
                      {x}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="hidden shrink-0 flex-col items-end gap-2 lg:flex">
              <div className="flex flex-wrap justify-end gap-1.5">
                {sektor.api.map((a) => (
                  <span key={a} className="idx rounded border border-white/12 bg-black/20 px-2 py-1 text-[9.5px] text-white/60">
                    {a}
                  </span>
                ))}
              </div>
              <div className="text-right">
                <div className="idx text-[9px] font-bold uppercase tracking-[0.16em] text-white/30">Sektor egasi</div>
                <div className="idx mt-0.5 text-[10.5px] text-white/55">{sektor.jamoa}</div>
              </div>
            </div>
          </div>
        </div>

        {/* ─── Sektor kontenti ─── */}
        <div className="mt-4">
          <XatolikChegarasi nom={sektor.toliqNom} key={faolSektor}>
            {faolSektor === 1 && <Studio />}
            {faolSektor === 2 && <EdTech />}
            {faolSektor >= 3 && <TezKunda sektor={sektor} />}
          </XatolikChegarasi>
        </div>

        {/* ─── Jamoa taqsimoti ─── */}
        <section className="mt-5">
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <div className="idx text-[9.5px] font-bold uppercase tracking-[0.22em] text-gold">Jamoa taqsimoti</div>
              <h2 className="mt-1 text-[17px] font-bold tracking-tight text-ink">Kim nimani ishlab chiqadi</h2>
            </div>
            <span className="idx hidden text-[10px] text-slate-400 sm:block">
              Har bir sektor mustaqil modul
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Bizning sektorlar */}
            <div className="rounded-xl border border-gold/25 bg-gradient-to-br from-gold/[0.06] to-transparent p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gold/15 text-gold">
                    <Icon name="spark" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">Bizning mas'uliyat</span>
                </div>
                <Badge className="border-gold/30 bg-white text-gold">2 sektor</Badge>
              </div>

              <div className="mt-3 space-y-2">
                {SEKTORLAR.filter((s) => s.holat === "faol").map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setFaolSektor(s.id)}
                    className="group flex w-full items-center gap-3 rounded-lg border border-line bg-white px-3 py-2.5 text-left smooth hover:border-gold/40 hover:shadow-sm"
                  >
                    <span className="idx flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ink text-[10px] font-bold text-white">
                      0{s.id}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold text-ink">{s.toliqNom}</span>
                      <span className="idx block text-[10px] text-slate-400">{s.papka}</span>
                    </span>
                    <span className="flex items-center gap-1 rounded bg-ok/10 px-1.5 py-0.5">
                      <span className="h-1 w-1 rounded-full bg-ok" />
                      <span className="idx text-[9px] font-bold uppercase tracking-wider text-ok">Faol</span>
                    </span>
                    <Icon name="chevronRight" className="h-3.5 w-3.5 shrink-0 text-slate-300 group-hover:text-gold" />
                  </button>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-slate-500">
                <Icon name="info" className="h-3 w-3 shrink-0" />
                Fokus: CAD aniqlik, 3D render sifati va UX
              </div>
            </div>

            {/* Tashqi jamoalar */}
            <div className="rounded-xl border border-line bg-white p-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-surface text-slate-400">
                    <Icon name="users" className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">Tashqi jamoalar</span>
                </div>
                <Badge className="border-line bg-surface text-slate-500">3 sektor</Badge>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {SEKTORLAR.filter((s) => s.holat === "tashqi").map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setFaolSektor(s.id)}
                    className="group flex flex-col gap-1.5 rounded-lg border border-line bg-surface p-3 text-left smooth hover:border-line-2 hover:bg-white"
                  >
                    <div className="flex items-center justify-between">
                      <span className="idx text-[10px] font-bold text-slate-400">0{s.id}</span>
                      <Icon name="lock" className="h-3 w-3 text-slate-300" />
                    </div>
                    <span className="text-[12px] font-semibold text-slate-700 group-hover:text-ink">{s.toliqNom}</span>
                    <span className="idx text-[9.5px] text-slate-400">{s.jamoa}</span>
                  </button>
                ))}
              </div>

              <div className="mt-3 rounded-lg border border-line bg-surface px-3 py-2">
                <p className="text-[11px] leading-relaxed text-slate-500">
                  Ular faqat o'z papkalarida ishlaydi: {SEKTORLAR.filter((s) => s.holat === "tashqi").map((s) => s.papka).join(" · ")}
                  {" "}— konflikt bo'lmaydi.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ─── Pastki ma'lumot ─── */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-line bg-white p-5 lg:col-span-7">
            <div className="flex items-center gap-2">
              <Icon name="layers" className="h-3.5 w-3.5 text-gold" />
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink">
                Sanoatda ishlatiladigan dasturlar
              </h2>
            </div>
            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SANOAT_ASBOBLARI.map((asbob) => (
                <div key={asbob.guruh} className="rounded-lg border border-line bg-surface p-3">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink">{asbob.guruh}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {asbob.asoslar.map((nom) => (
                      <span key={nom} className="idx rounded border border-line bg-white px-1.5 py-0.5 text-[10px] text-slate-500">
                        {nom}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-white p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Icon name="box" className="h-3.5 w-3.5 text-gold" />
              <h2 className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-ink">Integratsiya qoidasi</h2>
            </div>
            <div className="mt-3 space-y-2">
              {[
                { nom: "Har bir sektor — alohida papka", matn: "src/sectors/<nom>/ — konflikt yo'q" },
                { nom: "Umumiy store va API qatlami", matn: "store/ va services/ — faqat kelishilgan o'zgarish" },
                { nom: "Registry da ro'yxatga olish", matn: "holat: 'faol' — platforma avtomatik ko'rsatadi" },
              ].map((qoida, i) => (
                <div key={qoida.nom} className="flex gap-2.5 rounded-lg border border-line bg-surface p-2.5">
                  <span className="idx flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white text-[9px] font-bold text-slate-400">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-ink">{qoida.nom}</div>
                    <div className="idx text-[10px] leading-snug text-slate-400">{qoida.matn}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-[1560px] px-4 py-5 md:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <Logo size={22} />
              <div>
                <div className="text-[11px] font-bold tracking-tight text-ink">TEXFLOW CAD</div>
                <div className="idx text-[9px] uppercase tracking-[0.16em] text-slate-400">
                  Phase 1 · 2 sektor bizniki · 3 tashqi jamoa
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <span
                className={`idx inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider ${
                  isBackendConnected()
                    ? "border-ok/25 bg-ok/[0.05] text-ok"
                    : "border-gold/30 bg-gold/[0.06] text-[#92400e]"
                }`}
                title={
                  isBackendConnected()
                    ? "VITE_API_URL o'rnatilgan — Railway backendga ulanadi"
                    : "VITE_API_URL bo'sh — mock rejim ishlaydi"
                }
              >
                <StatusDot tone={isBackendConnected() ? "ok" : "warn"} />
                {isBackendConnected() ? "Backend ulangan" : "Mock rejim"}
              </span>
              <span className="h-3 w-px bg-line" />
              <span className="idx text-[10px] text-slate-400">React · TypeScript · Three.js · Zustand</span>
              <span className="h-3 w-px bg-line" />
              <span className="idx text-[10px] text-slate-400">Klaviatura: 1–5</span>
            </div>
          </div>
        </div>
      </footer>

      <Toasts />
    </div>
  );
}
