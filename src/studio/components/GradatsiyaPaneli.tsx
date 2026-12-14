/**
 * ATELIER.OS Studio — Gradatsiya paneli
 * =====================================
 *
 * Lectra Modaris'dagi «size range» oynasining sodda ko'rinishi:
 *
 *   · bazaviy razmer tanlanadi (M);
 *   · qator jadvali — har razmer bo'yicha kenglik/uzunlik va o'sish;
 *   · «grade check» — jadvalga qarshi tekshiruv (xato = 0 bo'lishi kerak);
 *   · tugma bilan joriy andoza boshqa razmerga o'tadi.
 *
 * NEGA SHU PANEL KERAK: foydalanuvchi gradatsiya ishlayotganini
 * **ko'rishi** kerak. Faqat kod ichida ishlovchi funksiya — ishonch
 * bermaydi. Bu yerda raqamlar ko'rinadi: 336 → 366 mm, xato 0 mm.
 */

import { useMemo } from "react";
import type { PatternPiece, SizeKey } from "../../shared/types.ts";
import { SIZE_KEYS } from "../../shared/types.ts";
import { bbox } from "../lib/geometry.ts";
import { gradatsiyaniTekshir, qadamHisobla, razmerQatori } from "../lib/grading.ts";
import { Icon } from "../../shared/ui.tsx";

interface Props {
  pieces: PatternPiece[];
  bazaRazmer: SizeKey;
  razmer: SizeKey;
  onBazaOzgartir: (r: SizeKey) => void;
  onRazmergaOt: (r: SizeKey) => void;
}

/** Eng katta yopiq bo'lakni topish — tayanch o'lchov uchun */
function tayanch(pieces: PatternPiece[]): PatternPiece | null {
  let eng: PatternPiece | null = null;
  let engYuza = 0;
  for (const p of pieces) {
    if (!p.closed || p.hidden) continue;
    const b = bbox(p);
    const y = b.w * b.h;
    if (y > engYuza) { engYuza = y; eng = p; }
  }
  return eng;
}

export function GradatsiyaPaneli({
  pieces, bazaRazmer, razmer, onBazaOzgartir, onRazmergaOt,
}: Props) {
  /* Qatorni hisoblash — baza o'zgarganda yoki bo'laklar o'zgarganda */
  const { qator, tekshiruv, tayanchLabel, bazaB } = useMemo(() => {
    const q = razmerQatori(pieces, bazaRazmer);
    const t = gradatsiyaniTekshir(q, bazaRazmer);
    const tp = tayanch(pieces);
    return {
      qator: q,
      tekshiruv: t,
      tayanchLabel: tp?.label ?? "—",
      bazaB: tp ? bbox(tp) : null,
    };
  }, [pieces, bazaRazmer]);

  const xatolar = tekshiruv.filter((t) => !t.ok).length;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* ── Sarlavha ── */}
      <div className="border-b border-cad-line px-2.5 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Icon name="layers" className="h-3.5 w-3.5 text-accent-bright" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-cad-text">
              Gradatsiya
            </span>
          </div>
          <span className={`idx rounded px-1.5 py-0.5 text-[8px] font-bold ${
            xatolar === 0
              ? "bg-emerald-500/15 text-emerald-400"
              : "bg-amber-500/15 text-amber-400"
          }`}>
            {xatolar === 0 ? "MOS" : `${xatolar} OGOH`}
          </span>
        </div>
        <p className="mt-1 text-[8px] leading-relaxed text-cad-mute">
          Baza razmerdan qolganlari o'lchov jadvali bo'yicha hosil qilinadi
        </p>
      </div>

      {/* ── Baza razmer ── */}
      <div className="border-b border-cad-line px-2.5 py-2">
        <div className="mb-1 text-[8px] font-semibold uppercase tracking-wide text-cad-mute">
          Baza razmer
        </div>
        <div className="grid grid-cols-6 gap-1">
          {SIZE_KEYS.map((s) => (
            <button
              key={s}
              onClick={() => onBazaOzgartir(s)}
              className={`smooth h-6 rounded text-[9px] font-bold transition ${
                s === bazaRazmer
                  ? "bg-accent-bright text-white shadow"
                  : "border border-cad-line text-cad-text hover:bg-cad-raised"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* ── Qator jadvali ── */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <table className="w-full border-collapse text-[9px]">
          <thead>
            <tr className="border-b border-cad-line text-[8px] uppercase tracking-wide text-cad-mute">
              <th className="px-1.5 py-1 text-left font-semibold">Raz</th>
              <th className="px-1 py-1 text-right font-semibold">Keng</th>
              <th className="px-1 py-1 text-right font-semibold">Uzun</th>
              <th className="px-1 py-1 text-right font-semibold">Δ</th>
            </tr>
          </thead>
          <tbody>
            {SIZE_KEYS.map((s) => {
              const p = tayanch(qator[s] ?? []);
              if (!p) return null;
              const b = bbox(p);
              const t = tekshiruv.find((x) => x.size === s);
              const joriy = s === razmer;
              return (
                <tr
                  key={s}
                  className={`border-b border-cad-line/40 ${
                    joriy ? "bg-accent-bright/10" : ""
                  }`}
                >
                  <td className="px-1.5 py-1">
                    <button
                      onClick={() => onRazmergaOt(s)}
                      className={`smooth font-bold ${
                        joriy ? "text-accent-bright" : "text-cad-text hover:text-accent-bright"
                      }`}
                      title={`${s} razmeriga o'tish`}
                    >
                      {s}
                    </button>
                  </td>
                  <td className="px-1 py-1 text-right tabular-nums text-cad-text">
                    {b.w.toFixed(0)}
                  </td>
                  <td className="px-1 py-1 text-right tabular-nums text-cad-text">
                    {b.h.toFixed(0)}
                  </td>
                  <td className="px-1 py-1 text-right tabular-nums">
                    <span className={t?.ok === false ? "text-amber-400" : "text-cad-mute"}>
                      {t ? `${t.haqiqiyKenglik > 0 ? "+" : ""}${t.haqiqiyKenglik.toFixed(0)}` : "—"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* ── Tayanch bo'lak ── */}
        <div className="border-b border-cad-line px-2.5 py-1.5">
          <div className="text-[8px] text-cad-mute">
            Tayanch: <span className="font-semibold text-cad-text">{tayanchLabel}</span>
            {bazaB && (
              <span className="ml-1 idx">
                {bazaB.w.toFixed(0)}×{bazaB.h.toFixed(0)} mm
              </span>
            )}
          </div>
        </div>

        {/* ── Qadam jadvali ── */}
        <div className="px-2.5 py-2">
          <div className="mb-1 text-[8px] font-semibold uppercase tracking-wide text-cad-mute">
            Qadam (mm/razmer)
          </div>
          <div className="space-y-0.5 text-[8px]">
            {SIZE_KEYS.filter((s) => s !== bazaRazmer).map((s) => {
              const q = qadamHisobla(bazaRazmer, s);
              return (
                <div key={s} className="flex items-center justify-between">
                  <span className="text-cad-mute">{bazaRazmer} → {s}</span>
                  <span className="idx tabular-nums text-cad-text">
                    x {q.dxYon > 0 ? "+" : ""}{q.dxYon.toFixed(0)} · y {q.dUzunlik > 0 ? "+" : ""}{q.dUzunlik.toFixed(0)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Grade check ── */}
        <div className="border-t border-cad-line px-2.5 py-2">
          <div className="mb-1 flex items-center gap-1 text-[8px] font-semibold uppercase tracking-wide text-cad-mute">
            <Icon name="check" className="h-2.5 w-2.5" />
            Grade check
          </div>
          {tekshiruv.length === 0 ? (
            <p className="text-[8px] text-cad-mute">Bo'lak yo'q — tekshiruv o'tkazilmadi</p>
          ) : xatolar === 0 ? (
            <p className="text-[8px] leading-relaxed text-emerald-400">
              Barcha razmerlar o'lchov jadvaliga mos. O'sish bir tekis.
            </p>
          ) : (
            <div className="space-y-1">
              {tekshiruv.filter((t) => !t.ok).map((t) => (
                <div key={t.size} className="rounded border border-amber-500/25 bg-amber-500/5 p-1.5">
                  <div className="text-[8px] font-bold text-amber-400">{t.size}</div>
                  <div className="text-[8px] leading-snug text-cad-mute">{t.xabar}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Pastki izoh ── */}
      <div className="border-t border-cad-line px-2.5 py-1.5">
        <p className="text-[8px] leading-relaxed text-cad-mute">
          Gradatsiya — jadval bo'yicha avtomatik. Nuqta qoidalarini qo'lda
          sozlash keyingi bosqichda.
        </p>
      </div>
    </div>
  );
}
