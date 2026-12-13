import type { ReactNode } from "react";
import { useFactoryStore } from "../store/useFactoryStore";

/** Shared text-input styling */
export const INPUT =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-800 outline-none transition-pro focus:border-slate-900 disabled:bg-slate-100 disabled:text-slate-400";

/* ——— Logotip: qo‘lda chizilgan igna-ip monogrammasi (SVG) ——— */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="7" fill="#0f4c5c" />
      <path d="M9 31 L30 9" stroke="#f8fafc" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M30 9 l1.5 5.5 -5.5 -1.5 z" fill="#d97706" />
      <ellipse cx="27.4" cy="12.6" rx="1.5" ry="2.4" transform="rotate(45 27.4 12.6)" stroke="#0f4c5c" strokeWidth="1.2" fill="none" />
      <path
        d="M9 31 C 15 30, 13 24, 18 23 C 23 22, 22 27, 27 25 C 31 23.5, 30 20, 33 20"
        stroke="#d97706"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M6 34 h28" stroke="#f8fafc" strokeWidth="1.2" strokeDasharray="3 3" opacity=".55" />
    </svg>
  );
}

const ICONS: Record<string, ReactNode> = {
  pencil: <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM15 5l3 3" />,
  eraser: <path d="M7 21h11M5 16l6-6 6 6-3 3H8l-3-3zM11 10l4-4 5 5-4 4" />,
  undo: <path d="M4 10h9a5 5 0 110 10H8M4 10l4-4M4 10l4 4" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  template: <path d="M4 6h16v12H4zM4 10h16M9 6v12" />,
  image: <path d="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" />,
  check: <path d="M5 13l4 4 10-10" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  alert: <path d="M12 4l9 16H3l9-16zM12 10v5M12 17.5v.5" />,
  spark: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" />,
  play: <path d="M7 5l12 7-12 7V5z" />,
  layers: <path d="M12 4l8 4-8 4-8-4 8-4zM4 13l8 4 8-4M4 17l8 4 8-4" />,
  box: <path d="M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8" />,
  users: <path d="M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 010 6M17 15c2 .5 4 2 4 5" />,
  search: <path d="M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.5L20 20" />,
};

export function Icon({ name, className = "h-4 w-4" }: { name: keyof typeof ICONS | string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name] ?? ICONS.box}
    </svg>
  );
}

export function Card({
  idx,
  title,
  right,
  children,
  className = "",
  pad = "p-8",
}: {
  idx?: string;
  title: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: string;
}) {
  return (
    <section className={`relative rounded-[24px] border border-[#f1f5f9] bg-white shadow-card transition-pro hover:border-slate-200/60 ${className}`}>
      <header className="flex min-h-[64px] items-center justify-between gap-4 border-b border-[#f8fafc] px-8 bg-white rounded-t-[24px]">
        <div className="flex min-w-0 items-center gap-4">
          {idx && (
            <span className="idx flex h-7 w-7 items-center justify-center rounded-[10px] bg-slate-950 text-[10px] font-black text-white">
              {idx}
            </span>
          )}
          <h3 className="truncate text-[12px] font-black uppercase tracking-[0.2em] text-slate-950">
            {title}
          </h3>
        </div>
        {right}
      </header>
      <div className={pad}>{children}</div>
    </section>
  );
}

type BtnVariant = "primary" | "gold" | "secondary" | "dark" | "ok" | "ghost";

export function Btn({
  children,
  onClick,
  variant = "primary",
  disabled,
  className = "",
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-slate-950 text-white hover:bg-slate-800 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.1),0_8px_10px_-6px_rgba(0,0,0,0.1)]",
    gold: "bg-amber-500 text-slate-950 hover:bg-amber-400 font-black",
    secondary: "bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-200/50",
    dark: "bg-[#0a0a0a] text-white hover:bg-black",
    ok: "bg-emerald-500 text-white hover:bg-emerald-600 shadow-pro",
    ghost: "bg-transparent text-slate-500 hover:text-slate-900 hover:bg-slate-100",
  };
  
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex min-h-[48px] items-center justify-center gap-3 rounded-[16px] px-8 py-3 text-[13px] font-bold tracking-tight transition-pro active:scale-[0.96] disabled:pointer-events-none disabled:opacity-30 ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-slate-500 ring-1 ring-slate-200/50 ${className}`}>
      {children}
    </span>
  );
}



export function Stat({
  label,
  value,
  unit,
  tone = "ink",
  sub,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  tone?: "ink" | "gold" | "ok" | "muted";
  sub?: string;
}) {
  const tones = { ink: "text-ink", gold: "text-gold", ok: "text-ok", muted: "text-slate-500" };
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white px-4 py-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className={`mt-1.5 flex items-baseline gap-1 ${tones[tone]}`}>
        <span className="idx text-2xl font-semibold leading-none tnum">{value}</span>
        {unit && <span className="idx text-[11px] font-medium opacity-70">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

/* ——— Toast xabarnomalar ——— */
export function Toasts() {
  const toasts = useFactoryStore((s) => s.toasts);
  const drop = useFactoryStore((s) => s.dismissToast);
  const tone = { ok: "border-l-ok", warn: "border-l-gold", info: "border-l-ink" };
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(92vw,340px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`toast-in pointer-events-auto rounded-md border border-line border-l-4 bg-white px-4 py-3 shadow-[0_8px_24px_-12px_rgba(15,76,92,.5)] ${tone[t.kind]}`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="idx text-[13px] font-semibold text-ink tnum">{t.title}</div>
              {t.body && <div className="mt-0.5 text-[12px] leading-snug text-slate-500">{t.body}</div>}
            </div>
            <button onClick={() => drop(t.id)} className="text-slate-400 hover:text-ink" aria-label="Yopish">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ——— Bosqich ko‘rsatkichi (bir nechta joyda qayta ishlatiladi) ——— */
export const STAGE_COLOR: Record<string, string> = {
  yangi: "bg-slate-400",
  pechat: "bg-gold",
  tikuv: "bg-ink-2",
  qc: "bg-ok",
};

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`idx inline-flex items-center gap-1 rounded-sm border border-line bg-paper px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-slate-500 ${className}`}>
      {children}
    </span>
  );
}

/* ——— Qidiruv maydoni (bo'limlarda qayta ishlatiladi) ——— */
export function Search({
  value,
  onChange,
  placeholder = "Qidirish...",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="relative block w-full sm:w-80">
      <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-[13px] font-medium text-slate-800 outline-none transition-pro focus:border-slate-900"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Qidiruvni tozalash"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-[16px] leading-none text-slate-400 hover:text-slate-900"
        >
          ×
        </button>
      )}
    </label>
  );
}
