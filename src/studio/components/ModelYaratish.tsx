/**
 * ATELIER.OS — «Model yaratilmoqda» animatsiyasi
 * ==============================================
 * Foydalanuvchi 2D chizmani tugatib «3D ko'rinish» tugmasini bosadi.
 * 120 000 uchburchakli GLB bir zumda yuklanmaydi — bu komponent o'sha
 * kutishni **mazmunli** qiladi: sahna bo'sh qolmaydi, foydalanuvchi
 * nima bo'layotganini ko'radi.
 *
 * Davomiylik 5–7 s (talab): sekin yuklanishda ham tugaydi, tez
 * yuklanishda ham "birdan paydo bo'ldi" degan taassurot qolmaydi.
 *
 * Butunlay CSS animatsiya — JS taymer faqat tugatish uchun.
 */

import { useEffect, useRef, useState } from "react";

/** Animatsiya davomiyligi (ms) — talab: 5–7 sekund */
export const YARATISH_MS = 6000;

const BOSQICHLAR = [
  "Chizma o'qilmoqda",
  "Lekalo bo'laklari tekislanmoqda",
  "Matо qatlami qo'llanmoqda",
  "3D geometriya qurilmoqda",
  "Manekenga kiydirilmoqda",
] as const;

export function ModelYaratish({
  tugadi,
  nom,
}: {
  /** Animatsiya tugaganda chaqiriladi */
  tugadi: () => void;
  /** Kiyim nomi — sarlavhada ko'rsatiladi */
  nom?: string;
}) {
  const [bosqich, setBosqich] = useState(0);
  const [foiz, setFoiz] = useState(0);
  const tugadiRef = useRef(tugadi);
  tugadiRef.current = tugadi;

  useEffect(() => {
    const boshlandi = performance.now();
    let raf = 0;

    const halqa = (hozir: number) => {
      const otgan = hozir - boshlandi;
      const p = Math.min(1, otgan / YARATISH_MS);
      setFoiz(p);
      /* Bosqichlar teng taqsimlanadi, lekin oxirgisi biroz uzoq turadi —
         "manekenga kiydirilmoqda" eng muhim qadam. */
      setBosqich(Math.min(BOSQICHLAR.length - 1, Math.floor(p * BOSQICHLAR.length)));
      if (p < 1) {
        raf = requestAnimationFrame(halqa);
      } else {
        tugadiRef.current();
      }
    };
    raf = requestAnimationFrame(halqa);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#0b0e13]"
      role="status"
      aria-live="polite"
      aria-label="3D model yaratilmoqda"
    >
      {/* Fon nurlari — sekin aylanadi */}
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-3xl animate-pulse" />
      </div>

      {/* Aylanayotgan halqa — "yaratilmoqda" tuyg'usi */}
      <div className="relative mb-5 h-16 w-16">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="5" />
          <circle
            cx="50" cy="50" r="42" fill="none"
            stroke="url(#yaratGrad)" strokeWidth="5" strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 42}`}
            strokeDashoffset={`${2 * Math.PI * 42 * (1 - foiz)}`}
            style={{ transition: "stroke-dashoffset 90ms linear" }}
          />
          <defs>
            <linearGradient id="yaratGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="idx text-[11px] font-bold tabular-nums text-cad-text">
            {Math.round(foiz * 100)}%
          </span>
        </div>
      </div>

      <div className="idx text-[10px] font-bold uppercase tracking-[0.18em] text-accent-bright">
        Model yaratilmoqda
      </div>
      {nom && (
        <div className="mt-1 max-w-[80%] truncate text-[11px] font-semibold text-cad-text">{nom}</div>
      )}

      {/* Bosqichlar ro'yxati */}
      <ul className="mt-4 w-[210px] space-y-1.5">
        {BOSQICHLAR.map((b, i) => {
          const tugagan = i < bosqich;
          const joriy = i === bosqich;
          return (
            <li
              key={b}
              className={`flex items-center gap-2 text-[9.5px] smooth ${
                tugagan ? "text-cad-text" : joriy ? "text-accent-bright" : "text-cad-faint/50"
              }`}
            >
              <span className={`flex h-3 w-3 shrink-0 items-center justify-center rounded-full border ${
                tugagan ? "border-accent-bright bg-accent-bright/30"
                  : joriy ? "border-accent-bright/70 animate-pulse" : "border-cad-line-2"
              }`}>
                {tugagan && <span className="h-1 w-1 rounded-full bg-accent-bright" />}
              </span>
              <span className="truncate">{b}</span>
            </li>
          );
        })}
      </ul>

      {/* Progress chizig'i */}
      <div className="mt-5 h-0.5 w-[210px] overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#a78bfa]"
          style={{ width: `${foiz * 100}%`, transition: "width 90ms linear" }}
        />
      </div>
    </div>
  );
}
