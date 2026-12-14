/**
 * ATELIER.OS — Ishlab chiqarish UI: umumiy qismlar
 * ===============================================
 *
 * Modal, maydon, fakt kartochkasi — bir necha sahifada ishlatiladi.
 * Alohida faylda: sahifa fayllari bir-birini import qilmasin
 * (aylanma bog'liqlik bo'lmasin).
 */

import { useEffect } from "react";
import { Icon } from "../../shared/ui.tsx";
import { ApiXato } from "./api.ts";

/** Umumiy kiritish maydoni uslubi */
export const KIRISH =
  "w-full rounded-xl border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none transition focus:border-accent/50 focus:ring-2 focus:ring-accent/15";

export function Maydon({ nom, children }: { nom: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[11.5px] font-semibold text-graphite">{nom}</div>
      {children}
    </div>
  );
}

export function Fakt({ nom, qiymat }: { nom: string; qiymat: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
      <div className="idx text-[9px] uppercase tracking-[0.1em] text-mute">{nom}</div>
      <div className="mt-0.5 truncate text-[12.5px] font-semibold text-ink">{qiymat}</div>
    </div>
  );
}

export function Oyna({
  sarlavha, yopish, keng, children,
}: { sarlavha: string; yopish: () => void; keng?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") yopish(); };
    window.addEventListener("keydown", esc);
    const eski = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = eski; };
  }, [yopish]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={yopish}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={sarlavha}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-canvas shadow-apple-lg sm:rounded-2xl ${keng ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur">
          <div className="min-w-0 truncate text-[14px] font-bold tracking-[-0.02em] text-ink">{sarlavha}</div>
          <button
            onClick={yopish}
            className="smooth shrink-0 rounded-full p-1.5 text-mute hover:bg-surface hover:text-ink"
            aria-label="Yopish"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

/** Xatoni odam o'qiydigan matnga aylantirish */
export function xatoMatni(e: unknown): string {
  if (e instanceof ApiXato) {
    /* 0 — tarmoq xatosi */
    if (e.kod === 0) return "Serverga ulanib bo'lmadi — internetni tekshiring";
    return e.message;
  }
  if (e instanceof Error) return e.message;
  return "Noma'lum xato";
}
