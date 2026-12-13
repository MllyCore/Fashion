/**
 * ATELIER.OS Studio — Yorliqlar oynasi
 * =====================================
 * `?` tugmasi bilan ochiladi. Illustrator / Photoshop uslubida
 * barcha klaviatura buyruqlari kategoriyalar bo'yicha.
 */

import { useState } from "react";
import { BUYRUQLAR, kategoriyaBoyicha, MOD, SHIFT, MAC, type BuyruqKategoriya } from "../lib/shortcuts.ts";
import { Icon } from "../../shared/ui.tsx";

const KATEGORIYA_IKON: Record<string, string> = {
  Fayl: "save",
  Tahrir: "undo",
  Obyekt: "layers",
  Asbob: "pencil",
  "Ko'rinish": "eye",
  Navigatsiya: "ruler",
};

export function YorliqlarOynasi({ onClose }: { onClose: () => void }) {
  const [qidiruv, setQidiruv] = useState("");
  const guruhlar = kategoriyaBoyicha();

  const tozalangan = (matn: string) => matn.toLowerCase().includes(qidiruv.toLowerCase());

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Fon */}
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      {/* Oyna */}
      <div className="relative flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">
        {/* Sarlavha */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-cad-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
              <Icon name="grid" className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13px] font-bold text-cad-text">Klaviatura yorliqlari</div>
              <div className="idx text-[9.5px] text-cad-mute">
                {MAC ? "Mac" : "Windows / Linux"} · {BUYRUQLAR.length} buyruq
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Icon name="grid" className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-cad-faint" />
              <input
                type="text"
                placeholder="Qidirish…"
                value={qidiruv}
                onChange={(e) => setQidiruv(e.target.value)}
                autoFocus
                className="idx h-7 w-32 rounded-md border border-cad-line bg-cad-deep pl-7 pr-2 text-[10.5px] text-cad-text outline-none placeholder:text-cad-faint focus:border-accent-bright/50 sm:w-40"
              />
            </div>
            <button
              onClick={onClose}
              aria-label="Yopish"
              className="flex h-7 w-7 items-center justify-center rounded-md text-cad-mute smooth hover:bg-cad-hover hover:text-white"
            >
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Ro'yxat */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {(Object.keys(guruhlar) as BuyruqKategoriya[]).map((kategoriya) => {
            const buyruqlar = guruhlar[kategoriya].filter(
              (b) => tozalangan(b.nom) || tozalangan(kategoriya),
            );
            if (!buyruqlar.length) return null;

            return (
              <div key={kategoriya} className="mb-4 last:mb-0">
                <div className="mb-1.5 flex items-center gap-2 px-1">
                  <Icon
                    name={KATEGORIYA_IKON[kategoriya] ?? "box"}
                    className="h-3 w-3 text-accent-bright/70"
                  />
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-cad-mute">
                    {kategoriya}
                  </span>
                  <span className="h-px flex-1 bg-cad-line" />
                  <span className="idx text-[9px] text-cad-faint">{buyruqlar.length}</span>
                </div>

                <div className="space-y-0.5">
                  {buyruqlar.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 smooth hover:bg-cad-surface"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="text-[11.5px] text-cad-text">{b.nom}</span>
                        {b.izoh && (
                          <span className="idx shrink-0 rounded bg-cad-raised px-1.5 py-0.5 text-[8.5px] text-cad-faint">
                            {b.izoh}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {b.klavishlar.map((k, i) => (
                          <span key={i} className="flex items-center gap-1">
                            {i > 0 && <span className="idx text-[8px] text-cad-faint">/</span>}
                            <kbd className="idx inline-flex h-5 min-w-5 items-center justify-center rounded border border-cad-line-2 bg-cad-raised px-1.5 text-[9.5px] font-semibold text-cad-text shadow-sm">
                              {k.belgi}
                            </kbd>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {qidiruv && Object.values(guruhlar).flat().filter((b) => tozalangan(b.nom)).length === 0 && (
            <div className="px-4 py-10 text-center">
              <div className="text-[12px] font-medium text-cad-text">Buyruq topilmadi</div>
              <div className="mt-1 text-[10.5px] text-cad-faint">Boshqa so'z bilan qidirib ko'ring.</div>
            </div>
          )}
        </div>

        {/* Pastki eslatma */}
        <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-cad-line px-4 py-2.5">
          <span className="idx text-[9px] text-cad-faint">
            <kbd className="rounded border border-cad-line-2 bg-cad-raised px-1 py-0.5 text-[8.5px] text-cad-text">{MOD}</kbd>
            {" "}= {MAC ? "Command" : "Ctrl"}
          </span>
          <span className="idx text-[9px] text-cad-faint">
            <kbd className="rounded border border-cad-line-2 bg-cad-raised px-1 py-0.5 text-[8.5px] text-cad-text">{SHIFT}</kbd>
            {" "}= Shift
          </span>
          <span className="idx ml-auto text-[9px] text-cad-faint">
            <kbd className="rounded border border-cad-line-2 bg-cad-raised px-1 py-0.5 text-[8.5px] text-cad-text">?</kbd>
            {" "}— bu oynani ochish
          </span>
        </div>
      </div>
    </div>
  );
}
