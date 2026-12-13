import { useEffect } from "react";
import { useAppStore, CERT_XP } from "./store/useAppStore";
import { Logo, Toasts, Icon, Btn, Badge } from "./components/ui";
import { Studio } from "./sectors/studio/Studio";
import { EdTech } from "./sectors/edtech/EdTech";

import studioImg from "./assets/studio-table.jpg";
import academyImg from "./assets/academy.jpg";

const FOCUS_SECTORS = [
  {
    idx: "01",
    tab: "3D Studio",
    title: "TexFlow CAD Studio — 3D Modeling va Pattern CAD",
    sub: "Lectra Modaris, Gerber AccuMark, CLO 3D va Browzwear VStitcher logikasiga yaqinlashadigan CAD ish maydoni: lekalo nuqtalari, Bezier egri chiziqlar, seam allowance, grainline, notch va real-time 3D mannequin preview.",
    meta: "PHASE 1 · CAD / 3D / TEXTURE / FIT",
    api: "POST /api/ml/calculate",
    img: studioImg,
  },
  {
    idx: "02",
    tab: "Academy",
    title: "TexFlow Academy — Operator, Patternmaker va 3D Designer uchun trening",
    sub: "Nazariya, modul testlari, AI simulyator, XP va sertifikatlash. Avval Studio bilan bog‘langan o‘quv oqimi quriladi: pattern, fabric optimization, fitting va 3D workflow bo‘yicha amaliy mashg‘ulotlar.",
    meta: "PHASE 1 · EDTECH / CERTIFICATION / AI COACH",
    api: "POST /api/edtech/evaluate",
    img: academyImg,
  },
] as const;

const INDUSTRY_STACK = [
  {
    group: "3D kiyim va fitting",
    items: ["CLO 3D", "Browzwear VStitcher", "Style3D", "Optitex 3D"],
  },
  {
    group: "Pattern CAD / grading",
    items: ["Lectra Modaris", "Gerber AccuMark", "Gemini CAD", "Assyst"],
  },
  {
    group: "Graphic / print / artwork",
    items: ["Adobe Illustrator", "CorelDRAW", "Photoshop"],
  },
  {
    group: "PLM / production flow",
    items: ["Centric PLM", "Lectra Kubix Link", "Gerber YuniquePLM"],
  },
];

const NEXT_PHASE = [
  {
    title: "Phase 2 — Factory Flow",
    body: "QR batch, workshop stepper, QC va warehouse birgalikda alohida ishlab chiqarish platformasi sifatida ajratiladi.",
    tag: "Sektor 3–5 keyinroq",
  },
  {
    title: "Phase 2 — Mobile Ops",
    body: "QC planshet/telefon interfeysi va ombor KPI/dashboard keyingi iteratsiyada mobile ops sifatida kuchaytiriladi.",
    tag: "Ops Suite",
  },
];

export default function App() {
  const sector = useAppStore((s) => s.sector);
  const setSector = useAppStore((s) => s.setSector);
  const xp = useAppStore((s) => s.xp);

  const activeSector = Math.min(sector, 1);
  const s = FOCUS_SECTORS[activeSector];
  const cert = xp >= CERT_XP;
  const xpPct = Math.min(100, Math.round((xp / CERT_XP) * 100));

  useEffect(() => {
    if (sector > 1) setSector(0);
  }, [sector, setSector]);

  return (
    <div className="min-h-screen bg-paper">
      {/* top bar */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-3 md:flex-row md:items-center md:gap-10 md:px-8">
          
          <div className="flex shrink-0 items-center gap-4">
            <div className="relative">
              <Logo size={36} />
              <div className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div className="leading-tight">
              <div className="text-[18px] font-black tracking-tighter text-slate-900">
                TEXFLOW<span className="text-amber-600">.</span>
              </div>
              <div className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400">
                CAD Systems
              </div>
            </div>
          </div>

          <nav className="flex flex-1 items-center gap-1.5 overflow-x-auto" aria-label="Sektorlar">
            {FOCUS_SECTORS.map((sec, i) => {
              const on = i === activeSector;
              return (
                <button
                  key={sec.idx}
                  onClick={() => setSector(i)}
                  className={`group relative flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-4 text-[13.5px] font-bold transition-all duration-300 ${
                    on
                      ? "bg-slate-900 text-white shadow-lg shadow-slate-900/20"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className={`idx text-[11px] ${on ? "text-amber-400" : "text-slate-300 transition-colors group-hover:text-slate-400"}`}>
                    {sec.idx}
                  </span>
                  {sec.tab}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-5">
            <div className="hidden flex-col items-end sm:flex">
              <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400">XP Mastery</div>
              <div className={`idx mt-0.5 text-[13px] font-extrabold tnum ${cert ? "text-emerald-600" : "text-slate-700"}`}>
                {cert ? "CERTIFIED PRO" : `${xp} / ${CERT_XP}`}
              </div>
            </div>
            <div className="group relative">
               <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:scale-105 hover:border-amber-500/30 hover:shadow-lg hover:shadow-amber-500/5">
                 <Icon name="spark" className={`h-5 w-5 ${cert ? "text-emerald-500" : "text-amber-500"}`} />
               </div>
               <div className="absolute right-0 top-12 min-w-[200px] origin-top-right scale-95 rounded-2xl border border-slate-200 bg-white p-4 opacity-0 shadow-2xl transition-all group-hover:scale-100 group-hover:opacity-100 pointer-events-none">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Progess to Certificate</div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full bg-amber-500 transition-all duration-1000" style={{ width: `${xpPct}%` }} />
                  </div>
               </div>
            </div>
          </div>
        </div>
      </header>

      {/* dynamic secondary nav/ribbon */}
      <div className="border-b border-slate-200/50 bg-slate-50 px-4 py-2">
         <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 md:px-8">
            <div className="flex items-center gap-2.5">
               <Badge className="bg-amber-100 text-amber-700 ring-amber-200">Phase 1</Badge>
               <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Active Workspace</span>
               <Icon name="arrow" className="h-3 w-3 text-slate-300 rotate-90" />
               <span className="text-[12px] font-bold text-slate-700">{s.tab}</span>
            </div>
            <div className="flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
               <span className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-emerald-500" /> System Online</span>
               <span className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-slate-300" /> DB Synced</span>
            </div>
         </div>
      </div>


      <main className="mx-auto max-w-[1440px] px-4 pb-20 pt-6 md:px-8">
        {/* Mobile Warning */}
        <div className="mb-4 hidden rounded-md border border-gold/40 bg-gold/10 px-4 py-3 text-[13px] text-gold-2 max-sm:block">
          <div className="flex gap-3">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-snug">
              <strong>Mobil qurilma aniqlandi:</strong> CAD Studio moduli katta ekranlar, planshet yoki sichqoncha bilan ishlashga moslashtirilgan. To'liq funksionallik uchun kompyuterdan kirish tavsiya etiladi.
            </p>
          </div>
        </div>

        {/* hero */}
        <div className="relative overflow-hidden rounded-md border border-ink-9 bg-ink-9">
          <img
            src={s.img}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-50 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-9 via-ink-9/92 to-ink/45" />
          <div className="relative flex flex-col gap-5 px-5 py-6 md:flex-row md:items-end md:justify-between md:px-8 md:py-9">
            <div className="max-w-4xl">
              <div className="idx flex items-center gap-3 text-[11px] tracking-[0.3em] text-gold-2">
                SEKTOR {s.idx}
                <span className="h-px w-10 bg-gold-2/50" />
                <span className="text-white/45">{s.meta}</span>
              </div>
              <h1 className="mt-3 text-[26px] font-extrabold leading-[1.05] tracking-tight text-white md:text-[40px]">
                {s.title}
              </h1>
              <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-white/70 md:text-sm">{s.sub}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="idx rounded-sm border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-white/65">
                  {s.api}
                </span>
                <span className="idx rounded-sm border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-white/65">
                  UX target: CAD operator + 3D designer + student
                </span>
              </div>
            </div>
            <div className="hidden shrink-0 text-right lg:block">
              <div className="idx text-[11px] leading-relaxed text-white/45">
                <div>BENCHMARK TOOLS</div>
                <div className="text-white/70">CLO 3D · Browzwear · Lectra · Gerber</div>
                <div className="mt-2">PHASE 1 DELIVERABLE</div>
                <div className="text-white/70">CAD + 3D + Academy</div>
              </div>
            </div>
          </div>
          <div className="scan pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-white/10 to-transparent" />
        </div>

        {/* main sectors */}
        <div className="mt-5">
          {activeSector === 0 && <Studio />}
          {activeSector === 1 && <EdTech />}
        </div>

        {/* benchmark tools section */}
        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-md border border-line bg-white p-4 lg:col-span-7">
            <div className="flex items-center gap-2">
              <Icon name="layers" className="h-4 w-4 text-gold" />
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink">Hozir sanoatda ishlatiladigan dasturlar</h2>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {INDUSTRY_STACK.map((group) => (
                <div key={group.group} className="rounded-md border border-line bg-paper p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">{group.group}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {group.items.map((item) => (
                      <span key={item} className="idx rounded-sm border border-line bg-white px-2 py-1 text-[11px] text-slate-500">
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-slate-500">
              Demak bizning maqsad — avval <span className="font-semibold text-ink">CLO/Browzwear</span> uslubidagi 3D workflow va
              <span className="font-semibold text-ink"> Lectra/Gerber</span> uslubidagi pattern CAD tajribasini web ichida yig‘ish.
              Keyin academy shu workflow bo‘yicha operator va designerlarni o‘qitadi.
            </p>
          </div>

          <div className="rounded-md border border-line bg-white p-4 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Icon name="box" className="h-4 w-4 text-gold" />
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink">Roadmap</h2>
            </div>
            <div className="mt-4 space-y-3">
              {NEXT_PHASE.map((item) => (
                <div key={item.title} className="rounded-md border border-line bg-paper p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-semibold text-ink">{item.title}</div>
                      <p className="mt-1 text-[12px] leading-relaxed text-slate-500">{item.body}</p>
                    </div>
                    <span className="idx shrink-0 rounded-sm border border-line bg-white px-2 py-1 text-[10px] text-gold">
                      {item.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md border border-gold/25 bg-gold/5 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">Tavsiya</div>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                Ha, siz aytgandek to‘g‘ri yo‘l: <span className="font-semibold text-ink">1–2 sektorni juda kuchli qilib bitiramiz</span>.
                3–5 sektorlarni keyin alohida ops-platforma yoki Phase 2 sifatida ajratish osonroq bo‘ladi.
              </p>
            </div>
            <Btn variant="ghost" className="mt-4 h-11 w-full">
              Phase 1 Scope Locked
            </Btn>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">
          <div className="flex flex-col gap-2 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <span>TexFlow CAD · Phase 1: Studio + Academy</span>
            <span className="idx">BENCHMARK: CLO 3D / Browzwear / Lectra / Gerber</span>
          </div>
        </div>
      </footer>

      <Toasts />
    </div>
  );
}
