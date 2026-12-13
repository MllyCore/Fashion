/**
 * TexFlow CAD — Akademiya sahifasi
 * ==================================
 * Tuzilma: XP panel | modullar | dars + test | AI simulyator
 */

import { useState } from "react";
import { useAcademyStore, CERT_THRESHOLD } from "../../store/useAcademyStore";
import { useUIStore } from "../../store/useUIStore";
import { evaluate } from "../../services/api";
import type { CourseModule } from "../../types";
import { Card, Icon, ProgressBar, Btn, Alert } from "../../components/ui";

/* ═══════════════════════════════════════════════════════════════
   MODULLAR — kurs dasturi
   ═══════════════════════════════════════════════════════════════ */

const MODULES: CourseModule[] = [
  {
    id: "m01",
    title: "Fabric Optimization & Marker Efficiency",
    titleUz: "Mato normasi va marker samaradorligi",
    durationMin: 12,
    xpReward: 50,
    content: [
      "Marker — mato qatlamiga lekalo bo'laklarini optimal joylashtirish sxemasi. To'g'ri marker mato sarfini 4–8% ga kamaytirishi mumkin.",
      "Chiqindini kamaytirish uchun: lekalo zichligini oshiring, bir xil o'lchamdagi bo'laklarni yonma-yon joylashtiring va qo'shimcha toleransni 2% da saqlang.",
      "CLO 3D va Browzwear kabi dasturlarda simulyatsiya qilingan 3D fitting to'g'ridan-to'g'ri lekalo o'lchamiga ta'sir qiladi. Shuning uchun 3D tasdiqlash muhim.",
    ],
    quiz: {
      question: "Optimal marker samaradorligi qancha bo'lishi kerak?",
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
      "3D fitting — kiyimni virtual manequin ustida sinab ko'rish jarayoni. Lectra Modaris, CLO 3D va Browzwear VStitcher shu ishni avtomatlashtiradi.",
      "Chok paylayi (seam allowance) har bir qirra uchun farq qiladi: yelka 8mm, yon chiziq 12mm, etak 20mm — bu tikuv xatolarini kamaytiradi.",
      "Ip yo'nalishi (grainline) — bu lekalo bo'lagining mato tolasiga nisbatan burchagi. U kiyimning osilishiga, elastikligiga va ko'rinishiga bevosita ta'sir qiladi.",
    ],
    quiz: {
      question: "Kiyimning osilib turish holatiga qaysi parametr bevosita ta'sir qiladi?",
      options: ["Chok paylayi miqdori", "Ip yo'nalishi burchagi", "Lekalo rangi", "Mato qalinligi"],
      correctIndex: 1,
    },
  },
  {
    id: "m03",
    title: "Print Technology & Quality Standards",
    titleUz: "Bosma texnologiyasi va sifat standartlari",
    durationMin: 10,
    xpReward: 40,
    content: [
      "Sublimatsiya — sintetik tolalar (polyester ≥90%) uchun mos. 180–210°C da gazga aylanib, tolaga shimiladi. Paxta va tabiiy tolalarda ishlamaydi.",
      "DTG va Screen Print — aralash va tabiiy tolalar uchun. Screen print ko'p tirajda arzonroq, DTG esa qisqa tirajda moslashuvchanroq.",
      "Sifat nazoratchisi har bir partiyada brak turini qayd etadi: chok nuqsoni, bosma xatosi yoki mato teshigi. Brak 1% dan oshsa partiya qayta ko'riladi.",
    ],
    quiz: {
      question: "Qaysi bosma usuli 90% polyester matoda ishlaydi?",
      options: ["Screen print", "DTG", "Sublimatsiya", "Discharge"],
      correctIndex: 2,
    },
  },
];

/* ═══════════════════════════════════════════════════════════════
   YORDAMCHI KOMPONENTLAR
   ═══════════════════════════════════════════════════════════════ */

/** Sertifikat medali */
function SertifikatMedali({ faol }: { faol: boolean }) {
  return (
    <svg viewBox="0 0 80 80" className="h-[72px] w-[72px] shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="sert-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={faol ? "#15803d" : "#cbd5e1"} />
          <stop offset="100%" stopColor={faol ? "#14532d" : "#94a3b8"} />
        </linearGradient>
      </defs>
      <path
        d="M40 5l7 5.4 8.9-1.3 3.2 8.4 8 4.2-1.5 8.8 5.7 6.9-5.7 6.9 1.5 8.8-8 4.2-3.2 8.4-8.9-1.3L40 75l-7-5.4-8.9 1.3-3.2-8.4-8-4.2 1.5-8.8L8.7 37.6l5.7-6.9-1.5-8.8 8-4.2 3.2-8.4 8.9 1.3z"
        fill="url(#sert-grad)"
      />
      <circle cx="40" cy="38" r="21" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="3 3" opacity=".55" />
      <path
        d="M31 39l6 6 13-14"
        fill="none" stroke="#fff" strokeWidth="3.2"
        strokeLinecap="round" strokeLinejoin="round"
        opacity={faol ? 1 : 0.28}
      />
    </svg>
  );
}

/** Modul ro'yxati elementi */
function ModulElement({
  mod, idx, faol, tugallangan, onClick,
}: {
  mod: CourseModule; idx: number; faol: boolean; tugallangan: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-start gap-3 px-4 py-3.5 text-left smooth ${
        faol ? "bg-ink/[0.035]" : "hover:bg-surface"
      }`}
    >
      <span
        className={`idx mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10.5px] font-bold ${
          tugallangan
            ? "bg-ok text-white"
            : faol
            ? "bg-ink text-white"
            : "border border-line-2 bg-white text-slate-400"
        }`}
      >
        {tugallangan ? <Icon name="check" className="h-3 w-3" /> : String(idx + 1).padStart(2, "0")}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[12.5px] font-semibold leading-snug ${faol ? "text-ink" : "text-slate-700"}`}>
          {mod.titleUz}
        </span>
        <span className="idx mt-1 flex items-center gap-1.5 text-[10px] text-slate-400 tnum">
          <Icon name="play" className="h-2.5 w-2.5" />
          {mod.durationMin} daq
          <span className="text-slate-300">·</span>
          <span className={tugallangan ? "text-ok" : "text-gold"}>
            {tugallangan ? "Tugallandi" : `+${mod.xpReward} XP`}
          </span>
        </span>
      </span>
      <Icon
        name="chevronRight"
        className={`mt-1.5 h-3.5 w-3.5 shrink-0 smooth ${faol ? "text-gold" : "text-slate-300 group-hover:text-slate-400"}`}
      />
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ASOSIY KOMPONENT
   ═══════════════════════════════════════════════════════════════ */

export function EdTech() {
  const akademiya = useAcademyStore();
  const ui = useUIStore();

  const [faolIdx, setFaolIdx] = useState(0);
  const [tanlangan, setTanlangan] = useState<number | null>(null);

  /* Simulyator parametrlari */
  const [rulonEni, setRulonEni] = useState(150);
  const [lekaloZichligi, setLekaloZichligi] = useState(0.86);
  const [tolerans, setTolerans] = useState(3);
  const [simBand, setSimBand] = useState(false);
  const [simNatija, setSimNatija] = useState<Awaited<ReturnType<typeof evaluate>> | null>(null);

  const mod = MODULES[faolIdx];
  const sertifikat = akademiya.xp >= CERT_THRESHOLD;

  /* Simulyator mukofoti: kuniga 3 marta, faqat normada, sertifikatgacha */
  const SIM_KUNLIK_LIMIT = 3;
  const [simBugun, setSimBugun] = useState<number>(() => {
    try {
      const saqlangan = JSON.parse(localStorage.getItem("texflow-sim-kun") || "null");
      const bugun = new Date().toISOString().slice(0, 10);
      return saqlangan?.sana === bugun ? Number(saqlangan.soni) || 0 : 0;
    } catch { return 0; }
  });
  const simTugadi = simBugun >= SIM_KUNLIK_LIMIT;

  const simKunniBelgila = () => {
    const yangi = simBugun + 1;
    setSimBugun(yangi);
    try { localStorage.setItem("texflow-sim-kun", JSON.stringify({ sana: new Date().toISOString().slice(0, 10), soni: yangi })); } catch { /* localStorage yo'q */ }
  };
  const qolganXp = Math.max(0, CERT_THRESHOLD - akademiya.xp);
  const foiz = Math.min(100, Math.round((akademiya.xp / CERT_THRESHOLD) * 100));

  const javobTanla = (i: number) => {
    if (tanlangan !== null) return;
    setTanlangan(i);
    if (i === mod.quiz.correctIndex) {
      akademiya.completeModule(mod.id, mod.xpReward);
      ui.toast(`+${mod.xpReward} XP`, "To'g'ri javob — modul yakunlandi", "ok");
    } else if (!akademiya.isCompleted(mod.id)) {
      ui.toast("Noto'g'ri javob", "3 soniyadan keyin qayta urinib ko'rishingiz mumkin", "warn");
      setTimeout(() => setTanlangan(null), 3000);
    } else {
      ui.toast("Noto'g'ri javob", "Bu modul allaqachon tugallangan", "warn");
    }
  };

  const simulyatorIshlat = async () => {
    setSimBand(true);
    const natija = await evaluate({
      rollWidth: rulonEni,
      markerDensity: lekaloZichligi,
      extraTolerance: tolerans,
    });
    setSimNatija(natija);
    setSimBand(false);

    if (!natija.pass) {
      ui.toast("Natija: norma ichida emas", "AI tavsiyalarini ko'rib chiqing — XP berilmadi", "warn");
      return;
    }
    if (sertifikat) {
      ui.toast("Sertifikat allaqachon faol", "Natija hisobga olindi, XP qo'shilmadi", "info");
      return;
    }
    if (simTugadi) {
      ui.toast("Kunlik limit tugadi", `Simulyator XP si kuniga ${SIM_KUNLIK_LIMIT} marta beriladi`, "info");
      return;
    }
    akademiya.addXp(natija.xpEarned);
    simKunniBelgila();
    ui.toast(`+${natija.xpEarned} XP`, "Chiqindi norma ichida — XP hisobingizga qo'shildi", "ok");
  };

  return (
    <div className="flex flex-col gap-4">

      {/* ═══ XP va SERTIFIKAT ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* XP paneli */}
        <Card title="Umumiy progress" idx="02.1" className="lg:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="idx text-[44px] font-bold leading-none text-ink tnum">
                  {akademiya.xp}
                </span>
                <span className="idx text-[15px] font-normal text-slate-400">/ {CERT_THRESHOLD} XP</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[12px] text-slate-500">
                {sertifikat ? (
                  <>
                    <Icon name="award" className="h-3.5 w-3.5 text-ok" />
                    <span className="font-semibold text-ok">Sertifikat faol</span>
                    <span className="text-slate-300">·</span>
                    <span>Operatori darajasi</span>
                  </>
                ) : (
                  <>
                    <Icon name="spark" className="h-3.5 w-3.5 text-gold" />
                    <span>Sertifikatga yana</span>
                    <span className="idx font-bold text-gold tnum">{qolganXp} XP</span>
                    <span>qoldi</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex gap-6 text-right">
              <div>
                <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Modullar</div>
                <div className="idx mt-1 text-[17px] font-bold text-ink tnum">
                  {akademiya.completedModules.length}
                  <span className="text-[12px] font-normal text-slate-400"> / {MODULES.length}</span>
                </div>
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Daraja</div>
                <div className={`idx mt-1 text-[17px] font-bold ${sertifikat ? "text-ok" : "text-gold"}`}>
                  {sertifikat ? "Pro" : akademiya.xp >= 200 ? "O'rta" : "Boshlang'ich"}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em]">
              <span className="text-slate-400">Sertifikat yo'li</span>
              <span className={sertifikat ? "text-ok" : "text-gold"}>{foiz}%</span>
            </div>
            <ProgressBar value={foiz} tone={sertifikat ? "ok" : "gold"} height="h-2" />
          </div>

          {/* Modul chiplari */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {MODULES.map((m) => {
              const tug = akademiya.isCompleted(m.id);
              return (
                <span
                  key={m.id}
                  className={`idx inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-medium ${
                    tug
                      ? "border-ok/25 bg-ok/[0.06] text-ok"
                      : "border-line bg-surface text-slate-400"
                  }`}
                >
                  {tug ? (
                    <Icon name="check" className="h-2.5 w-2.5" />
                  ) : (
                    <span className="h-1 w-1 rounded-full bg-slate-300" />
                  )}
                  {m.titleUz.split(" ").slice(0, 2).join(" ")}
                </span>
              );
            })}
          </div>
        </Card>

        {/* Sertifikat */}
        <Card title="Sertifikat" idx="02.2" className="lg:col-span-4">
          <div className="flex flex-col items-center gap-3 text-center">
            <SertifikatMedali faol={sertifikat} />
            <div>
              <div className={`text-[14px] font-bold ${sertifikat ? "text-ok" : "text-slate-400"}`}>
                {sertifikat ? "Sertifikat faol" : "Sertifikat qulflangan"}
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-slate-500">
                {sertifikat
                  ? "TexFlow CAD operatori sertifikati berildi."
                  : `${CERT_THRESHOLD} XP to'planganda avtomatik faollashadi.`}
              </p>
            </div>
            <div className="w-full">
              <ProgressBar value={foiz} tone={sertifikat ? "ok" : "gold"} height="h-1.5" />
              <div className="idx mt-1.5 flex justify-between text-[9.5px] text-slate-400">
                <span>{akademiya.xp} XP</span>
                <span>{CERT_THRESHOLD} XP</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* ═══ MODULLAR + DARS ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Modul ro'yxati */}
        <Card title="Kurs dasturi" className="lg:col-span-4" pad="p-0"
          right={
            <span className="idx text-[10px] text-slate-400">
              {akademiya.completedModules.length}/{MODULES.length} tugallandi
            </span>
          }
        >
          <ul className="divide-y divide-line">
            {MODULES.map((m, i) => (
              <li key={m.id}>
                <ModulElement
                  mod={m} idx={i}
                  faol={i === faolIdx}
                  tugallangan={akademiya.isCompleted(m.id)}
                  onClick={() => { setFaolIdx(i); setTanlangan(null); }}
                />
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400">
              <Icon name="info" className="h-3 w-3" />
              Har bir modul testini bir marta topshirish mumkin
            </div>
          </div>
        </Card>

        {/* Dars + test */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          <Card
            title={`Dars ${String(faolIdx + 1).padStart(2, "0")} — ${mod.titleUz}`}
            right={
              <div className="flex items-center gap-2">
                <span className="idx flex items-center gap-1 rounded bg-surface px-1.5 py-1 text-[10px] text-slate-500">
                  <Icon name="play" className="h-2.5 w-2.5" />
                  {mod.durationMin} daq
                </span>
                <span className="idx rounded bg-gold/10 px-1.5 py-1 text-[10px] font-bold text-gold">
                  +{mod.xpReward} XP
                </span>
              </div>
            }
          >
            <div className="space-y-3">
              {mod.content.map((matn, i) => (
                <div key={i} className="flex gap-3">
                  <span className="idx mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line text-[9.5px] font-bold text-slate-400">
                    {i + 1}
                  </span>
                  <p className="text-[13.5px] leading-relaxed text-slate-600">{matn}</p>
                </div>
              ))}
            </div>

            {/* Test bloki */}
            <div className="mt-5 overflow-hidden rounded-xl border border-line">
              <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Icon name="check" className="h-3.5 w-3.5 text-gold" />
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-ink">
                    Bilim tekshiruvi
                  </span>
                </div>
                <span className="idx text-[10px] text-slate-400">+{mod.xpReward} XP</span>
              </div>

              <div className="p-4">
                <p className="text-[14px] font-semibold leading-snug text-ink">{mod.quiz.question}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {mod.quiz.options.map((variant, i) => {
                    const tanlangani = tanlangan === i;
                    const togri = tanlangan !== null && i === mod.quiz.correctIndex;
                    const xato = tanlangani && !togri;
                    return (
                      <button
                        key={variant}
                        onClick={() => javobTanla(i)}
                        disabled={tanlangan !== null}
                        className={`smooth flex min-h-12 items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[12.5px] font-medium disabled:cursor-default ${
                          togri
                            ? "border-ok/40 bg-ok/[0.06] text-[#14532d]"
                            : xato
                            ? "border-red-200 bg-red-50 text-danger"
                            : "border-line bg-white text-slate-600 hover:border-ink/25 hover:bg-surface"
                        }`}
                      >
                        <span
                          className={`idx flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold ${
                            togri
                              ? "bg-ok text-white"
                              : xato
                              ? "bg-danger text-white"
                              : "bg-surface text-slate-400"
                          }`}
                        >
                          {togri ? <Icon name="check" className="h-3 w-3" /> : xato ? <Icon name="close" className="h-3 w-3" /> : String.fromCharCode(65 + i)}
                        </span>
                        {variant}
                      </button>
                    );
                  })}
                </div>

                {tanlangan !== null && (
                  <div
                    className={`fade-up mt-3 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[12.5px] ${
                      tanlangan === mod.quiz.correctIndex
                        ? "border-ok/25 bg-ok/[0.05] text-[#14532d]"
                        : "border-gold/30 bg-gold/[0.06] text-[#92400e]"
                    }`}
                  >
                    <Icon
                      name={tanlangan === mod.quiz.correctIndex ? "check" : "alert"}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <span>
                      {tanlangan === mod.quiz.correctIndex ? (
                        <>To'g'ri javob! <b>+{mod.xpReward} XP</b> hisobingizga qo'shildi.</>
                      ) : (
                        <>To'g'ri javob: <b>{mod.quiz.options[mod.quiz.correctIndex]}</b></>
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* ═══ AI SIMULYATOR ═══ */}
      <Card
        title="Amaliyot simulyatori"
        idx="02.5"
        right={
          <div className="flex items-center gap-2 text-[10px] text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-gold led" />
            <span className="idx hidden sm:inline">AI Agent baholaydi</span>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Parametrlar */}
          <div className="space-y-4">
            {[
              { nom: "Rulon eni", qiymat: rulonEni, min: 90, max: 180, step: 1, birlik: "sm", ozgar: setRulonEni },
              { nom: "Lekalo zichligi", qiymat: lekaloZichligi, min: 0.6, max: 0.98, step: 0.01, birlik: "", ozgar: setLekaloZichligi },
              { nom: "Qo'shimcha tolerans", qiymat: tolerans, min: 0, max: 12, step: 0.5, birlik: "%", ozgar: setTolerans },
            ].map((p) => (
              <div key={p.nom}>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">{p.nom}</label>
                  <span className="idx text-[14px] font-bold text-ink tnum">
                    {p.birlik === "" ? p.qiymat.toFixed(2) : p.qiymat}
                    <span className="ml-0.5 text-[10px] font-normal text-slate-400">{p.birlik}</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={p.qiymat}
                  onChange={(e) => p.ozgar(+e.target.value)}
                  className="h-1.5 w-full cursor-pointer rounded-full bg-line accent-[#0b1220]"
                  aria-label={p.nom}
                />
                <div className="idx mt-1 flex justify-between text-[9px] text-slate-300">
                  <span>{p.min}{p.birlik}</span>
                  <span>{p.max}{p.birlik}</span>
                </div>
              </div>
            ))}

            <div className="flex items-center gap-3 pt-1">
              <Btn variant="gold" size="md" onClick={simulyatorIshlat} disabled={simBand} className="flex-1">
                {simBand ? (
                  <>
                    <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white spin-slow" />
                    Baholanmoqda…
                  </>
                ) : (
                  <>
                    <Icon name="play" />
                    Simulyatorni baholash
                  </>
                )}
              </Btn>
              <span className="idx shrink-0 text-[10px] text-slate-400">
                {sertifikat ? "Sertifikat faol" : simTugadi ? "Bugungi limit tugadi" : `+60 XP · bugun ${SIM_KUNLIK_LIMIT - simBugun}/${SIM_KUNLIK_LIMIT}`}
              </span>
            </div>
          </div>

          {/* Natija */}
          <div>
            {simNatija ? (
              <div className="fade-up h-full rounded-xl border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-400">
                      AI Agent bahosi
                    </div>
                    <div className={`mt-1 flex items-center gap-1.5 text-[13px] font-bold ${simNatija.pass ? "text-ok" : "text-gold"}`}>
                      <Icon name={simNatija.pass ? "check" : "alert"} className="h-3.5 w-3.5" />
                      {simNatija.pass ? "Norma ichida" : "Normadan yuqori"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`idx text-[30px] font-bold leading-none tnum ${simNatija.pass ? "text-ok" : "text-gold"}`}>
                      {simNatija.wastePct.toFixed(1)}
                      <span className="text-[14px] font-normal text-slate-400">%</span>
                    </div>
                    <div className="idx mt-1 text-[9px] text-slate-400">chiqindi</div>
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className={`h-full rounded-full ${simNatija.pass ? "bg-ok" : "bg-gold"}`}
                    style={{ width: `${Math.min(100, (simNatija.wastePct / 12) * 100)}%` }}
                  />
                </div>
                <div className="idx mt-1 flex justify-between text-[9px] text-slate-400">
                  <span>0%</span>
                  <span className="text-ink">8% norma</span>
                  <span>12%</span>
                </div>

                <ul className="mt-3.5 space-y-2">
                  {simNatija.advice.map((maslahat, i) => (
                    <li key={i} className="flex items-start gap-2 text-[12px] leading-snug text-slate-600">
                      <Icon
                        name={maslahat.tone === "ok" ? "check" : "spark"}
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${maslahat.tone === "ok" ? "text-ok" : "text-gold"}`}
                      />
                      {maslahat.text}
                    </li>
                  ))}
                </ul>

                <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 text-[10.5px] text-slate-400">
                  <Icon name="info" className="h-3 w-3" />
                  Natija demo (mock) AI modeli asosida hisoblandi
                </div>
              </div>
            ) : (
              <div className="flex h-full min-h-[230px] flex-col items-center justify-center rounded-xl border border-dashed border-line-2 bg-surface px-6 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-slate-300">
                  <Icon name="spark" className="h-4 w-4" />
                </div>
                <div className="mt-3 text-[13px] font-semibold text-ink">Natija kutilmoqda</div>
                <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-slate-500">
                  Parametrlarni sozlang va AI Agent baholashini ishga tushiring.
                  Chiqindi 8% dan past bo'lsa <b className="text-gold">+60 XP</b>.
                </p>
              </div>
            )}
          </div>
        </div>

        {simNatija && simNatija.wastePct >= 8 && (
          <div className="mt-3">
            <Alert tone="warn" title="Optimallashtirish kerak">
              Chiqindi norma (8%) dan yuqori. Yuqoridagi AI tavsiyalariga amal qiling —
              yoki rulon enini oshiring.
            </Alert>
          </div>
        )}
      </Card>
    </div>
  );
}
