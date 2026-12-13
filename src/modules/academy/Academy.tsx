/**
 * ATELIER.OS — Akademiya
 * =======================
 * 15 ta real amaliy mavzu, 4 bosqich. Har bir modul: nazariya + test.
 * AI simulyator, XP tizimi va sertifikat.
 */

import { useState, useMemo } from "react";
import { useAcademyStore, CERT_THRESHOLD } from './store.ts';
import { useUIStore } from '../../shared/uiStore.ts';
import { evaluate } from '../../shared/api.ts';
import { MODULLAR, BOSQICHLAR, JAMI_XP } from './course.ts';
import { Card, Icon, Btn, ProgressBar, Alert, Segmented } from '../../shared/ui.tsx';

type Bolim = "barchasi" | "davom" | "tugallangan";

export function EdTech() {
  const akademiya = useAcademyStore();
  const ui = useUIStore();

  const [faolId, setFaolId] = useState("m01");
  const [tanlangan, setTanlangan] = useState<number | null>(null);
  const [bolim, setBolim] = useState<Bolim>("barchasi");
  const [simBand, setSimBand] = useState(false);
  const [simNatija, setSimNatija] = useState<Awaited<ReturnType<typeof evaluate>> | null>(null);

  const faolModul = MODULLAR.find((m) => m.id === faolId) ?? MODULLAR[0];
  const sertifikat = akademiya.xp >= CERT_THRESHOLD;
  const qolgan = Math.max(0, CERT_THRESHOLD - akademiya.xp);
  const foiz = Math.min(100, Math.round((akademiya.xp / CERT_THRESHOLD) * 100));
  const tugallanganSoni = akademiya.completedModules.length;

  /* Filtrlangan modullar */
  const koriladigan = useMemo(() => {
    if (bolim === "tugallangan") return MODULLAR.filter((m) => akademiya.isCompleted(m.id));
    if (bolim === "davom") return MODULLAR.filter((m) => !akademiya.isCompleted(m.id)).slice(0, 3);
    return MODULLAR;
  }, [bolim, akademiya.completedModules, akademiya.isCompleted]);

  /* Bosqich bo'yicha guruhlash */
  const bosqichlar = useMemo(() => {
    return BOSQICHLAR.map((b) => ({
      ...b,
      modullar: koriladigan.filter((m) => b.modulIdlar.includes(m.id)),
    })).filter((b) => b.modullar.length > 0);
  }, [koriladigan]);

  const javob = (i: number) => {
    if (tanlangan !== null) return;
    setTanlangan(i);
    if (i === faolModul.quiz.correctIndex) {
      akademiya.completeModule(faolModul.id, faolModul.xpReward);
      ui.toast(`+${faolModul.xpReward} XP`, "To'g'ri javob — modul yakunlandi", "ok");
    } else {
      ui.toast("Noto'g'ri javob", "To'g'ri javobni o'qing va boshqa modulga o'ting", "warn");
    }
  };

  const modulTanla = (id: string) => {
    setFaolId(id);
    setTanlangan(null);
  };

  const simulyator = async () => {
    setSimBand(true);
    const natija = await evaluate({ rollWidth: 150, markerDensity: 0.88, extraTolerance: 2 });
    setSimNatija(natija);
    setSimBand(false);
    akademiya.addXp(natija.xpEarned);
    ui.toast(`+${natija.xpEarned} XP`, natija.pass ? "Chiqindi norma ichida" : "AI tavsiyalarini ko'ring", natija.pass ? "ok" : "warn");
  };

  return (
    <div className="flex flex-col gap-5 fade-up">

      {/* ═══ PROGRESS ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-line/70 bg-white p-6 shadow-apple lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Umumiy progress</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="idx text-[42px] font-bold leading-none tracking-[-0.03em] text-ink tnum">{akademiya.xp}</span>
                <span className="text-[14px] text-faint">/ {CERT_THRESHOLD} XP</span>
              </div>
              <div className="mt-2 text-[12.5px] text-mute">
                {sertifikat
                  ? "Sertifikat faol — barcha asosiy modullar tugallandi."
                  : `Sertifikatga yana ${qolgan} XP qoldi.`}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">Tugallangan</div>
              <div className="idx mt-2 text-[22px] font-bold leading-none text-ink tnum">
                {tugallanganSoni}<span className="text-[13px] font-normal text-faint"> / {MODULLAR.length}</span>
              </div>
            </div>
          </div>
          <ProgressBar value={(tugallanganSoni / MODULLAR.length) * 100} tone="accent" height="h-1.5" className="mt-4" />
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {BOSQICHLAR.map((b) => {
              const tug = b.modulIdlar.filter((id) => akademiya.isCompleted(id)).length;
              return (
                <div key={b.id} className="rounded-xl bg-surface px-3 py-2">
                  <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">0{b.id} · {b.nom}</div>
                  <div className="idx mt-1 text-[12px] font-semibold text-ink tnum">{tug}/{b.modulIdlar.length}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-line/70 bg-white p-6 shadow-apple">
          <div className="flex items-center justify-between">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">Sertifikat</div>
            <Icon name="award" className={`h-4 w-4 ${sertifikat ? "text-ink" : "text-neutral-300"}`} />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${sertifikat ? "bg-accent text-white" : "bg-surface text-neutral-300"}`}>
              <Icon name={sertifikat ? "award" : "lock"} className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[13px] font-semibold text-ink">
                {sertifikat ? "Faol" : "Qulflangan"}
              </div>
              <div className="text-[11px] text-mute">{foiz}% tayyor</div>
            </div>
          </div>
          <ProgressBar value={foiz} height="h-1.5" className="mt-4" />
          <div className="mt-3 text-[11px] leading-relaxed text-mute">
            {sertifikat ? "Profilda ko'rish mumkin." : `${CERT_THRESHOLD} XP to'planganda faollashadi.`}
          </div>
        </div>
      </div>

      {/* ═══ ASOSIY: MODULLAR + DARS ═══ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">

        {/* Modullar ro'yxati */}
        <div className="lg:col-span-5 xl:col-span-4">
          <Card
            title="Kurs dasturi"
            right={<span className="idx text-[10px] text-faint">{JAMI_XP} XP</span>}
            pad="p-3"
          >
            <Segmented
              options={[
                { value: "barchasi", label: "Barchasi" },
                { value: "davom", label: "Davom" },
                { value: "tugallangan", label: "Tugallandi" },
              ]}
              value={bolim}
              onChange={setBolim}
              className="mb-3 w-full"
            />

            <div className="max-h-[520px] space-y-4 overflow-y-auto pr-1">
              {bosqichlar.map((b) => (
                <div key={b.id}>
                  <div className="mb-1.5 flex items-center gap-2 px-1">
                    <span className="idx rounded bg-surface px-1.5 py-0.5 text-[9px] font-bold text-graphite">
                      0{b.id}
                    </span>
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-graphite">{b.nom}</span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <div className="space-y-1">
                    {b.modullar.map((m) => {
                      const tug = akademiya.isCompleted(m.id);
                      const on = m.id === faolId;
                      return (
                        <button
                          key={m.id}
                          onClick={() => modulTanla(m.id)}
                          className={`group relative flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left smooth ${
                            on ? "bg-surface" : "hover:bg-surface/70"
                          }`}
                        >
                          {on && <span className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-ink" />}
                          <span
                            className={`idx mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[9.5px] font-bold ${
                              tug ? "bg-accent text-white" : on ? "border border-accent text-accent" : "border border-line-2 bg-white text-faint"
                            }`}
                          >
                            {tug ? <Icon name="check" className="h-3 w-3" /> : m.id.slice(1)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={`block text-[11.5px] font-medium leading-snug ${on ? "text-ink" : "text-graphite"}`}>
                              {m.titleUz}
                            </span>
                            <span className="idx mt-0.5 flex items-center gap-1.5 text-[9.5px] text-faint tnum">
                              {m.durationMin} daq
                              <span>·</span>
                              <span className={tug ? "text-graphite" : ""}>{tug ? "tugallandi" : `+${m.xpReward} XP`}</span>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {bosqichlar.length === 0 && (
                <div className="px-3 py-8 text-center">
                  <div className="text-[12px] font-medium text-ink">Modul topilmadi</div>
                  <div className="mt-1 text-[11px] text-mute">Boshqa filtr tanlab ko'ring.</div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Dars */}
        <div className="lg:col-span-7 xl:col-span-8">
          <Card
            title={faolModul.titleUz}
            right={
              <div className="flex items-center gap-1.5">
                <span className="idx rounded-full bg-surface px-2 py-0.5 text-[10px] text-graphite">{faolModul.durationMin} daq</span>
                <span className="idx rounded-full gradient-gold px-2 py-0.5 text-[10px] font-semibold text-white">+{faolModul.xpReward} XP</span>
              </div>
            }
          >
            {/* Meta */}
            <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] text-mute">
              <span className="idx font-semibold text-ink">{faolModul.id.toUpperCase()}</span>
              <span className="h-3 w-px bg-line" />
              <span>{faolModul.title}</span>
              {akademiya.isCompleted(faolModul.id) && (
                <>
                  <span className="h-3 w-px bg-line" />
                  <span className="flex items-center gap-1 text-ink">
                    <Icon name="check" className="h-3 w-3" /> tugallandi
                  </span>
                </>
              )}
            </div>

            {/* Nazariya */}
            <div className="space-y-3.5">
              {faolModul.content.map((p, i) => (
                <div key={i} className="flex gap-3">
                  <span className="idx mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[9.5px] font-bold text-graphite">
                    {i + 1}
                  </span>
                  <p className="text-[13.5px] leading-[1.65] text-graphite">{p}</p>
                </div>
              ))}
            </div>

            {/* Test */}
            <div className="mt-6 rounded-xl border border-line bg-surface/60 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon name="check" className="h-3.5 w-3.5 text-ink" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-graphite">Bilim tekshiruvi</span>
                </div>
                <span className="idx text-[10px] text-faint">+{faolModul.xpReward} XP</span>
              </div>
              <p className="mt-2.5 text-[14px] font-semibold leading-snug text-ink">{faolModul.quiz.question}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {faolModul.quiz.options.map((v, i) => {
                  const tanlanganmi = tanlangan === i;
                  const togri = tanlangan !== null && i === faolModul.quiz.correctIndex;
                  const xato = tanlanganmi && !togri;
                  return (
                    <button
                      key={v}
                      onClick={() => javob(i)}
                      disabled={tanlangan !== null}
                      className={`smooth flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-medium ${
                        togri
                          ? "border-ink bg-white text-ink"
                          : xato
                          ? "border-danger/40 bg-red-50 text-danger"
                          : "border-line bg-white text-graphite hover:border-line-2 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`idx flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9.5px] font-bold ${
                          togri ? "bg-accent text-white" : xato ? "bg-danger text-white" : "bg-surface text-faint"
                        }`}
                      >
                        {togri ? <Icon name="check" className="h-2.5 w-2.5" /> : xato ? <Icon name="close" className="h-2.5 w-2.5" /> : String.fromCharCode(65 + i)}
                      </span>
                      {v}
                    </button>
                  );
                })}
              </div>
              {tanlangan !== null && (
                <div className={`fade-up mt-3 rounded-xl border px-3 py-2.5 text-[12px] ${
                  tanlangan === faolModul.quiz.correctIndex
                    ? "border-line bg-white text-graphite"
                    : "border-danger/30 bg-red-50 text-danger"
                }`}>
                  {tanlangan === faolModul.quiz.correctIndex
                    ? <>To'g'ri javob. <b>+{faolModul.xpReward} XP</b> hisobingizga qo'shildi.</>
                    : <>To'g'ri javob: <b>{faolModul.quiz.options[faolModul.quiz.correctIndex]}</b></>}
                </div>
              )}
            </div>

            {/* Navigatsiya */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <Btn
                variant="ghost"
                size="sm"
                disabled={MODULLAR.findIndex((m) => m.id === faolId) === 0}
                onClick={() => {
                  const i = MODULLAR.findIndex((m) => m.id === faolId);
                  if (i > 0) modulTanla(MODULLAR[i - 1].id);
                }}
              >
                <Icon name="chevronLeft" className="h-3.5 w-3.5" /> Oldingi
              </Btn>
              <span className="idx text-[10px] text-faint">
                {MODULLAR.findIndex((m) => m.id === faolId) + 1} / {MODULLAR.length}
              </span>
              <Btn
                variant="primary"
                size="sm"
                disabled={MODULLAR.findIndex((m) => m.id === faolId) === MODULLAR.length - 1}
                onClick={() => {
                  const i = MODULLAR.findIndex((m) => m.id === faolId);
                  if (i < MODULLAR.length - 1) modulTanla(MODULLAR[i + 1].id);
                }}
              >
                Keyingi <Icon name="chevronRight" className="h-3.5 w-3.5" />
              </Btn>
            </div>
          </Card>
        </div>
      </div>

      {/* ═══ AI SIMULYATOR ═══ */}
      <Card title="Amaliy simulyator" right={<span className="idx text-[10px] text-faint">AI Agent</span>}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <p className="text-[12.5px] leading-relaxed text-mute">
              Marker samaradorligini sinab ko'ring. Simulyator AI Agent orqali baholanadi
              va chiqindi 8% dan past bo'lsa <b className="text-ink">+60 XP</b> beriladi.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { l: "Rulon eni", v: "150 sm" },
                { l: "Lekalo zichligi", v: "0.88" },
                { l: "Tolerans", v: "2%" },
              ].map((x) => (
                <div key={x.l} className="rounded-xl bg-surface px-3 py-2.5">
                  <div className="text-[9px] font-semibold uppercase tracking-[0.1em] text-faint">{x.l}</div>
                  <div className="idx mt-1 text-[14px] font-semibold text-ink tnum">{x.v}</div>
                </div>
              ))}
            </div>
            <Btn variant="primary" size="md" className="mt-4 w-full" onClick={simulyator} disabled={simBand}>
              {simBand ? "Baholanmoqda…" : (
                <>
                  <Icon name="play" className="h-3.5 w-3.5" /> Simulyatsiyani ishga tushirish
                </>
              )}
            </Btn>
          </div>

          <div>
            {simNatija ? (
              <div className="fade-up rounded-xl border border-line bg-surface/60 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-faint">AI bahosi</div>
                    <div className="mt-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                      <Icon name={simNatija.pass ? "check" : "alert"} className="h-3.5 w-3.5" />
                      {simNatija.pass ? "Norma ichida" : "Normadan yuqori"}
                    </div>
                  </div>
                  <div className="idx text-[30px] font-bold leading-none text-ink tnum">
                    {simNatija.wastePct.toFixed(1)}<span className="text-[13px] font-normal text-faint">%</span>
                  </div>
                </div>
                <ProgressBar value={Math.min(100, (simNatija.wastePct / 12) * 100)} height="h-1.5" className="mt-3" />
                <div className="idx mt-1 flex justify-between text-[9px] text-faint">
                  <span>0%</span><span className="text-graphite">8% norma</span><span>12%</span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {simNatija.advice.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-[11.5px] leading-snug text-graphite">
                      <Icon name={a.tone === "ok" ? "check" : "spark"} className="mt-0.5 h-3 w-3 shrink-0" />
                      {a.text}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-line/70 bg-surface/40 px-5 text-center">
                <Icon name="spark" className="h-5 w-5 text-neutral-300" />
                <div className="mt-2.5 text-[12.5px] font-semibold text-ink">Natija kutilmoqda</div>
                <p className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-mute">
                  Simulyatsiyani ishga tushiring — AI Agent baholaydi.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4">
          <Alert tone="info">
            15 modul · {JAMI_XP} XP jami. Sertifikat {CERT_THRESHOLD} XP da faollashadi.
            Modullar tartibi tavsiya etiladi — har biri oldingisiga tayanadi.
          </Alert>
        </div>
      </Card>
    </div>
  );
}
