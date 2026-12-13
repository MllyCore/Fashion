/**
 * TexFlow CAD — Academy Page
 * Layout: modules list | lesson + quiz | AI simulator
 */

import { useState } from "react";
import { useAcademyStore, CERT_THRESHOLD } from "../../store/useAcademyStore";
import { useUIStore } from "../../store/useUIStore";
import { evaluate } from "../../services/api";
import type { CourseModule } from "../../types";
import { Btn, Card, Icon, Badge } from "../../components/ui";

/* ═══════ MODULES DATA ═══════ */
const MODULES: CourseModule[] = [
  {
    id: "m01",
    title: "Fabric Optimization & Marker Efficiency",
    titleUz: "Mato normasi va marker samaradorligi",
    durationMin: 12,
    xpReward: 50,
    content: [
      "Marker — bu mato qatlamiga lekalo bo'laklarini optimal joylashtirish sxemasi. To'g'ri marker tuzilishi mato sarfini 4–8% ga kamaytirishi mumkin.",
      "Chiqindi (waste %) ni kamaytirish uchun: lekalo zichligini (marker efficiency) oshiring, bir xil o'lchamdagi bo'laklarni yonma-yon joylashtiring va qo'shimcha toleransni 2% da saqlang.",
      "CLO 3D va Browzwear kabi dasturlarda simulate qilingan 3D fitting to'g'ridan-to'g'ri lekalo o'lchamiga ta'sir qiladi. Shuning uchun 3D tasdiqlash muhim.",
    ],
    quiz: {
      question: "Optimal marker efficiency foizi qancha deb belgilangan?",
      options: ["60% dan yuqori", "80% dan yuqori", "90% dan yuqori", "95% dan yuqori"],
      correctIndex: 2,
    },
  },
  {
    id: "m02",
    title: "3D Pattern Engineering & Fit",
    titleUz: "3D lekalo injeneriyasi va fitting",
    durationMin: 18,
    xpReward: 60,
    content: [
      "3D fitting — kiyimni virtual mannequin ustida sinab ko'rish jarayoni. Lectra Modaris, CLO 3D va Browzwear VStitcher shu jarayonni avtomatlashtiradi.",
      "Seam allowance (chok paylayi) har bir qirra bo'yicha farq qilishi mumkin: yelka chizig'i 8mm, yon chizig'i 12mm, etak 20mm — ular tikuv xatolarini kamaytiradi.",
      "Grainline (ip yo'nalishi) lekalo bo'lagining mato tolasiga nisbatan burchagi. Bu burchak kiyimning osilib turish holatiga, elastikligiga va estetik ko'rinishiga ta'sir qiladi.",
    ],
    quiz: {
      question: "3D fitting jarayonida qaysi parametr kiyimning osilib turish holatiga bevosita ta'sir qiladi?",
      options: ["Seam allowance miqdori", "Grainline burchagi", "Lekalo rangi", "Mato qalinligi"],
      correctIndex: 1,
    },
  },
  {
    id: "m03",
    title: "Print Technology & Quality Standards",
    titleUz: "Print texnologiyasi va sifat standartlari",
    durationMin: 10,
    xpReward: 40,
    content: [
      "Sublimatsiya — sintetik tolalar (polyester ≥90%) uchun mos. 180–210°C da gaz fazasiga o'tib, tolaga shimiladi. Paxta va tabiiy tolalarda ishlamaydi.",
      "DTG (Direct-to-Garment) va Screen Print — aralash va tabiiy tolalar uchun qo'llaniladi. Screen print ko'p tirajda arzonroq, DTG esa qisqa tirajda moslashuvchanroq.",
      "Sifat nazoratchisi (QC inspector) har bir partiyada brak turini aniqlab qayd qiladi: chok nuqsoni, print xatosi yoki mato teshigi. Brak 1% dan oshsa partiya qayta ko'riladi.",
    ],
    quiz: {
      question: "Qaysi print usuli 90% polyester matoda ishlaydi?",
      options: ["Screen print", "DTG", "Sublimatsiya", "Discharge"],
      correctIndex: 2,
    },
  },
];

/* ═══════ XP PROGRESS BAR ═══════ */
function XpBar({ xp, pct, cert }: { xp: number; pct: number; cert: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div className="idx text-[40px] font-bold leading-none text-ink tnum">
          {xp}
          <span className="text-[16px] font-normal text-slate-400"> / {CERT_THRESHOLD} XP</span>
        </div>
        <div className={`idx text-[12px] font-semibold tnum ${cert ? "text-ok" : "text-gold"}`}>
          {cert ? "CERT READY" : `${CERT_THRESHOLD - xp} XP qoldi`}
        </div>
      </div>
      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-line bg-paper">
        <div
          className={`h-full rounded-full transition-all duration-700 ${cert ? "bg-ok" : "bg-gold"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ═══════ CERTIFICATE BADGE ═══════ */
function CertBadge({ cert }: { cert: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={cert ? "#15803d" : "#cbd5e1"} />
            <stop offset="100%" stopColor={cert ? "#166534" : "#94a3b8"} />
          </linearGradient>
        </defs>
        <path d="M40 4l7.5 5.6 9.3-1.4 3.4 8.8 8.4 4.4-1.6 9.2 6 7.2-6 7.2 1.6 9.2-8.4 4.4-3.4 8.8-9.3-1.4L40 76l-7.5-5.6-9.3 1.4-3.4-8.8-8.4-4.4 1.6-9.2-6-7.2 6-7.2-1.6-9.2 8.4-4.4 3.4-8.8 9.3 1.4z" fill="url(#cg)" />
        <circle cx="40" cy="40" r="22" fill="none" stroke="#fff" strokeWidth="1.4" strokeDasharray="3 3" opacity=".7" />
        <path d="M31 41l6 6 13-14" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" opacity={cert ? 1 : 0.3} />
      </svg>
      <div>
        <div className={`text-[15px] font-bold ${cert ? "text-ok" : "text-slate-400"}`}>
          {cert ? "Sertifikat faol" : "Sertifikat qulflangan"}
        </div>
        <p className="mt-1 text-[13px] leading-snug text-slate-500">
          {cert ? "TexFlow CAD operatori sertifikati ochildi." : `${CERT_THRESHOLD} XP to'planganda faollashadi.`}
        </p>
      </div>
    </div>
  );
}

/* ═══════ MODULE ITEM ═══════ */
function ModuleItem({
  mod, idx, active, done, onClick,
}: { mod: CourseModule; idx: number; active: boolean; done: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors ${active ? "bg-paper" : "hover:bg-paper/60"}`}
    >
      <span className={`idx mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded text-[11px] font-semibold ${done ? "bg-ok text-white" : active ? "bg-ink text-white" : "border border-line bg-white text-slate-400"}`}>
        {done ? <Icon name="check" className="h-3.5 w-3.5" /> : idx + 1}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold leading-snug text-ink">{mod.titleUz}</span>
        <span className="idx mt-1 block text-[11px] text-slate-400 tnum">
          {mod.durationMin} daqiqa · +{mod.xpReward} XP {done ? "· TUGALLANDI ✓" : ""}
        </span>
      </span>
    </button>
  );
}

/* ═══════ MAIN EDTECH COMPONENT ═══════ */
export function EdTech() {
  const academy   = useAcademyStore();
  const ui        = useUIStore();

  const [activeIdx, setActiveIdx] = useState(0);
  const [picked,    setPicked]    = useState<number | null>(null);

  /* simulator sliders */
  const [rollWidth,   setRollWidth]   = useState(150);
  const [markerDens,  setMarkerDens]  = useState(0.86);
  const [extraTol,    setExtraTol]    = useState(3);
  const [simBusy,     setSimBusy]     = useState(false);
  const [simResult,   setSimResult]   = useState<Awaited<ReturnType<typeof evaluate>> | null>(null);

  const mod  = MODULES[activeIdx];
  const cert = academy.xp >= CERT_THRESHOLD;
  const pct  = Math.min(100, Math.round((academy.xp / CERT_THRESHOLD) * 100));

  const pickAnswer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === mod.quiz.correctIndex) {
      academy.completeModule(mod.id, mod.xpReward);
      ui.toast(`+${mod.xpReward} XP`, "To'g'ri javob — modul yakunlandi", "ok");
    } else {
      ui.toast("Noto'g'ri javob", "XP berilmadi — qayta urinib ko'ring", "warn");
    }
  };

  const runSim = async () => {
    setSimBusy(true);
    const r = await evaluate({ rollWidth, markerDensity: markerDens, extraTolerance: extraTol });
    setSimResult(r);
    setSimBusy(false);
    academy.addXp(r.xpEarned);
    ui.toast(`+${r.xpEarned} XP`, r.pass ? "Chiqindi norma ichida" : "AI Agent tavsiyalarini ko'ring", r.pass ? "ok" : "warn");
  };

  return (
    <div className="flex flex-col gap-4">

      {/* ── XP + Certificate ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card idx="02.1" title="XP va sertifikat holati" className="lg:col-span-8">
          <XpBar xp={academy.xp} pct={pct} cert={cert} />
          <div className="mt-3 flex flex-wrap gap-2">
            {MODULES.map(mm => (
              <span
                key={mm.id}
                className={`idx inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[10px] font-medium uppercase tracking-wider ${
                  academy.isCompleted(mm.id)
                    ? "border-ok/30 bg-ok/10 text-ok"
                    : "border-line bg-paper text-slate-500"
                }`}
              >
                {academy.isCompleted(mm.id)
                  ? <Icon name="check" className="h-3 w-3" />
                  : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                }
                {mm.titleUz}
              </span>
            ))}
          </div>
        </Card>
        <Card idx="02.2" title="Sertifikat" className="lg:col-span-4">
          <CertBadge cert={cert} />
        </Card>
      </div>

      {/* ── Lessons Area ── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 animate-fade-in">
        <div className="lg:col-span-4 space-y-4">
          <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-2">Kurs Mundarijasi</h4>
          <Card title="Modullar" className="overflow-hidden" pad="p-0">
            <ul className="divide-y divide-slate-100">
              {MODULES.map((mm, i) => (
                <li key={mm.id}>
                  <ModuleItem
                    mod={mm} idx={i}
                    active={i === activeIdx}
                    done={academy.isCompleted(mm.id)}
                    onClick={() => { setActiveIdx(i); setPicked(null); }}
                  />
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <Card title={`Dars — ${mod.titleUz}`} className="border-none shadow-xl shadow-slate-200/40 overflow-visible">
            <div className="relative">
              <div className="absolute -left-10 top-0 hidden lg:block">
                 <span className="idx text-[64px] font-black text-slate-100 leading-none select-none">
                    {String(activeIdx + 1).padStart(2, "0")}
                 </span>
              </div>
              <div className="space-y-4">
                {mod.content.map((p, i) => (
                  <p key={i} className="text-[15px] leading-relaxed text-slate-600 font-medium">
                    {p}
                  </p>
                ))}
              </div>
            </div>

            {/* Premium Quiz Block */}
            <div className="mt-10 rounded-2xl bg-slate-900 p-8 shadow-2xl relative overflow-hidden">
              <div className="absolute right-0 top-0 h-32 w-32 translate-x-10 -translate-y-10 rounded-full bg-gold/10 blur-3xl" />
              <div className="relative z-10">
                <div className="flex items-center gap-3">
                  <Badge className="bg-amber-500 text-slate-950 border-none">Knowledge Check</Badge>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">+{mod.xpReward} XP Reward</span>
                </div>
                <p className="mt-4 text-[18px] font-bold text-white tracking-tight leading-snug">
                   {mod.quiz.question}
                </p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {mod.quiz.options.map((opt, i) => {
                    const chosen = picked === i;
                    const correct = picked !== null && i === mod.quiz.correctIndex;
                    return (
                      <button
                        key={opt}
                        onClick={() => pickAnswer(i)}
                        disabled={picked !== null}
                        className={`group flex min-h-[56px] items-center rounded-xl border-2 px-5 py-4 text-left text-[14px] font-bold transition-all duration-300 ${
                          correct ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                          : chosen ? "border-rose-500 bg-rose-500/10 text-rose-400"
                          : "border-slate-800 bg-slate-800/50 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        <span className={`idx mr-4 flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-black ${correct ? "bg-emerald-500 text-white" : chosen ? "bg-rose-500 text-white" : "bg-slate-700 text-slate-500 group-hover:bg-slate-600 group-hover:text-slate-300"}`}>
                           {String.fromCharCode(65 + i)}
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <div className="mt-6 animate-fade-in flex items-center justify-center py-4 border-t border-slate-800/50">
                    {picked === mod.quiz.correctIndex
                      ? <span className="flex items-center gap-2 font-bold text-emerald-400"><Icon name="check" className="h-5 w-5" /> Tabriklaymiz! To'g'ri javob uchun +{mod.xpReward} XP berildi.</span>
                      : <span className="flex items-center gap-2 font-bold text-rose-400"><Icon name="alert" className="h-5 w-5" /> Noto'g'ri javob. To'g'ri javob: <span className="text-white underline">{mod.quiz.options[mod.quiz.correctIndex]}</span></span>
                    }
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>


      {/* ── AI Simulator ── */}
      <Card
        idx="02.5"
        title="Amaliyot simulyatori — AI Agent"
        right={<span className="idx text-[10px] text-slate-400">POST /api/v1/academy/evaluate</span>}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { label: "Rulon eni", unit: "sm", val: rollWidth, min: 90, max: 180, step: 1, set: setRollWidth, disp: `${rollWidth}` },
            { label: "Lekalo zichligi", unit: "", val: markerDens, min: 0.60, max: 0.98, step: 0.01, set: setMarkerDens, disp: markerDens.toFixed(2) },
            { label: "Qo'shimcha o'lcham", unit: "%", val: extraTol, min: 0, max: 12, step: 0.5, set: setExtraTol, disp: `${extraTol}` },
          ].map(s => (
            <div key={s.label} className="rounded-md border border-line bg-paper px-4 py-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{s.label}</span>
                <span className="idx text-[18px] font-bold text-ink tnum">{s.disp}{s.unit}</span>
              </div>
              <input
                type="range" min={s.min} max={s.max} step={s.step} value={s.val}
                onChange={e => s.set(+e.target.value)}
                className="mt-3 h-1.5 w-full cursor-pointer accent-[#0f4c5c]"
              />
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-5">
          <div className="md:col-span-2">
            <Btn variant="primary" className="h-14 w-full text-[14px]" onClick={runSim} disabled={simBusy}>
              {simBusy ? "AI Agent baholayapti…" : "Simulyatorni baholash"}
              {!simBusy && <Icon name="play" />}
            </Btn>
            <p className="idx mt-2 text-[11px] leading-relaxed text-slate-400">
              Natija AI Agent orqali baholanadi · +15 yoki +60 XP
            </p>
          </div>

          <div className="md:col-span-3">
            {simResult ? (
              <div className={`h-full rounded-md border p-4 ${simResult.pass ? "border-ok/40 bg-ok/5" : "border-gold/40 bg-gold/5"}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${simResult.pass ? "bg-ok" : "bg-gold"}`} />
                    <span className={`idx text-[11px] font-bold uppercase tracking-[0.14em] ${simResult.pass ? "text-ok" : "text-gold"}`}>
                      {simResult.pass ? "Norma ichida" : "Normadan yuqori"}
                    </span>
                  </div>
                  <div className="idx text-[28px] font-bold leading-none tnum text-ink">
                    {simResult.wastePct.toFixed(1)}<span className="text-[14px] text-slate-400">%</span>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {simResult.advice.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-[13px] leading-snug">
                      <Icon name={a.tone === "ok" ? "check" : "spark"} className={`mt-0.5 h-4 w-4 shrink-0 ${a.tone === "ok" ? "text-ok" : "text-gold"}`} />
                      <span className="text-slate-600">{a.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex h-full min-h-[110px] items-center justify-center rounded-md border border-dashed border-line bg-paper px-4 text-center">
                <p className="text-[13px] text-slate-400">
                  Sliderlarni sozlang va AI Agent baholash natijasini ko'ring. Chiqindi 8% dan past bo'lsa +60 XP.
                </p>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
