import type { ReactNode } from "react";
import { useUIStore } from "../store/useUIStore";

/* ═══════════════════════════════════════════════════════════════
   LOGOTIP — igna va ip monogrammasi
   ═══════════════════════════════════════════════════════════════ */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="9" fill="#0b1220" />
      <rect x="1" y="1" width="38" height="38" rx="9" stroke="#2a3a54" strokeWidth="0.8" />
      <path d="M9.5 30.5 L29.5 10.5" stroke="#fbfbfa" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M29.5 10.5 l1.2 5.2 -5.2 -1.2 z" fill="#d97706" />
      <ellipse cx="27" cy="13" rx="1.4" ry="2.2" transform="rotate(45 27 13)" stroke="#0b1220" strokeWidth="1.1" fill="none" />
      <path
        d="M9.5 30.5 C 15 29.6, 13.2 24.2, 17.8 23.3 C 22.4 22.4, 21.4 27, 26 25.2 C 29.6 23.8, 29 20.4, 31.8 20.2"
        stroke="#d97706"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M7 33.5 h26" stroke="#fbfbfa" strokeWidth="1" strokeDasharray="2.5 2.5" opacity=".4" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════
   IKONKALAR — yagona uslubda (24×24, 1.7 stroke)
   ═══════════════════════════════════════════════════════════════ */
const ICONS: Record<string, ReactNode> = {
  pencil: <path d="M4 20l4-1 11-11-3-3L5 16l-1 4zM15 5l3 3" />,
  eraser: <path d="M7 21h11M5 16l6-6 6 6-3 3H8l-3-3zM11 10l4-4 5 5-4 4" />,
  undo: <path d="M4 10h9a5 5 0 110 10H8M4 10l4-4M4 10l4 4" />,
  redo: <path d="M20 10h-9a5 5 0 100 10h5M20 10l-4-4M20 10l-4 4" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />,
  template: <path d="M4 6h16v12H4zM4 10h16M9 6v12" />,
  image: <path d="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" />,
  check: <path d="M5 13l4 4 10-10" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowUp: <path d="M12 19V5M6 11l6-6 6 6" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  alert: <path d="M12 4l9 16H3l9-16zM12 10v5M12 17.5v.5" />,
  spark: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" />,
  play: <path d="M7 5l12 7-12 7V5z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  layers: <path d="M12 4l8 4-8 4-8-4 8-4zM4 13l8 4 8-4M4 17l8 4 8-4" />,
  box: <path d="M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8" />,
  users: <path d="M9 11a3 3 0 100-6 3 3 0 000 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 6a3 3 0 010 6M17 15c2 .5 4 2 4 5" />,
  grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  eye: <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 15a3 3 0 100-6 3 3 0 000 6z" />,
  ruler: <path d="M3 15L15 3l6 6L9 21l-6-6zM7 11l2 2M10 8l2 2M13 5l2 2" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  rotate: <path d="M21 12a9 9 0 11-3-6.7M21 3v6h-6" />,
  flip: <path d="M12 3v18M8 7L4 12l4 5M16 7l4 5-4 5" />,
  copy: <path d="M8 8h12v12H8zM4 16V4h12" />,
  save: <path d="M5 4h11l3 3v13H5zM8 4v5h8M8 20v-6h8v6" />,
  book: <path d="M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2V5zM18 3v18M8 7h6M8 11h6" />,
  award: <path d="M12 15a5 5 0 100-10 5 5 0 000 10zM8.5 14L7 22l5-3 5 3-1.5-8" />,
  info: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 11v6M12 8v.5" />,
  lock: <path d="M6 11h12v9H6zM8 11V7a4 4 0 118 0v4" />,
  refresh: <path d="M20 11a8 8 0 10-1.5 6M20 4v7h-7" />,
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

/* ═══════════════════════════════════════════════════════════════
   CARD — asosiy konteyner
   ═══════════════════════════════════════════════════════════════ */
export function Card({
  idx,
  title,
  right,
  children,
  className = "",
  pad = "p-5",
  tone = "light",
}: {
  idx?: string;
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: string;
  tone?: "light" | "dark" | "flat";
}) {
  const base =
    tone === "dark"
      ? "border-slate-800 bg-slate-900 text-slate-200"
      : tone === "flat"
      ? "border-line bg-surface"
      : "border-line bg-white";
  return (
    <section className={`relative rounded-xl border ${base} ${className}`}>
      {title && (
        <header
          className={`flex min-h-12 items-center justify-between gap-3 border-b px-4 py-2.5 ${
            tone === "dark" ? "border-slate-800" : "border-line"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {idx && (
              <span className="idx flex h-5 items-center rounded bg-gold/10 px-1.5 text-[10px] font-bold text-gold">
                {idx}
              </span>
            )}
            <h3
              className={`truncate text-[10.5px] font-bold uppercase tracking-[0.16em] ${
                tone === "dark" ? "text-slate-400" : "text-ink"
              }`}
            >
              {title}
            </h3>
          </div>
          {right}
        </header>
      )}
      <div className={pad}>{children}</div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BUTTON — 5 variant, 3 o'lcham
   ═══════════════════════════════════════════════════════════════ */
type BtnVariant = "primary" | "gold" | "ghost" | "dark" | "ok" | "danger";
type BtnSize = "sm" | "md" | "lg";

export function Btn({
  children,
  onClick,
  variant = "primary",
  size = "md",
  disabled,
  className = "",
  title,
  type = "button",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  size?: BtnSize;
  disabled?: boolean;
  className?: string;
  title?: string;
  type?: "button" | "submit";
}) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-ink text-white hover:bg-ink-2 shadow-sm",
    gold: "bg-gold text-white hover:bg-[#b45309] shadow-sm",
    ghost: "bg-white text-ink border border-line hover:border-line-2 hover:bg-surface",
    dark: "bg-ink-2 text-white hover:bg-ink-3",
    ok: "bg-ok text-white hover:bg-[#166534] shadow-sm",
    danger: "bg-white text-danger border border-line hover:bg-red-50 hover:border-red-200",
  };
  const sizes: Record<BtnSize, string> = {
    sm: "min-h-9 px-3 text-[12px] gap-1.5 rounded-lg",
    md: "min-h-11 px-4 text-[13px] gap-2 rounded-lg",
    lg: "min-h-12 px-5 text-[14px] gap-2 rounded-xl",
  };
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`smooth inline-flex items-center justify-center font-semibold active:translate-y-px disabled:pointer-events-none disabled:opacity-40 ${sizes[size]} ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BADGE / PILL
   ═══════════════════════════════════════════════════════════════ */
export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`idx inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-slate-500 ${className}`}
    >
      {children}
    </span>
  );
}

export function Pill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <Badge className={className}>{children}</Badge>;
}

/** Rangli holat indikatori */
export function StatusDot({ tone = "ok", pulse = false }: { tone?: "ok" | "warn" | "idle" | "err"; pulse?: boolean }) {
  const colors = {
    ok: "bg-ok",
    warn: "bg-gold",
    idle: "bg-slate-300",
    err: "bg-danger",
  };
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors[tone]} ${pulse ? "led" : ""}`} />;
}

/* ═══════════════════════════════════════════════════════════════
   STAT — KPI ko'rsatkichi
   ═══════════════════════════════════════════════════════════════ */
export function Stat({
  label,
  value,
  unit,
  tone = "ink",
  sub,
  icon,
  className = "",
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  tone?: "ink" | "gold" | "ok" | "muted";
  sub?: string;
  icon?: string;
  className?: string;
}) {
  const tones = {
    ink: "text-ink",
    gold: "text-gold",
    ok: "text-ok",
    muted: "text-slate-500",
  };
  return (
    <div className={`flex flex-col rounded-xl border border-line bg-white p-4 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-500">{label}</span>
        {icon && <Icon name={icon} className="h-3.5 w-3.5 shrink-0 text-slate-300" />}
      </div>
      <div className={`mt-2 flex items-baseline gap-1 ${tones[tone]}`}>
        <span className="idx text-[26px] font-semibold leading-none tnum">{value}</span>
        {unit && <span className="idx text-[11px] font-medium opacity-60">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 text-[11px] leading-snug text-slate-400">{sub}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PROGRESS BAR
   ═══════════════════════════════════════════════════════════════ */
export function ProgressBar({
  value,
  tone = "gold",
  height = "h-2",
  className = "",
}: {
  value: number;
  tone?: "gold" | "ok" | "ink";
  height?: string;
  className?: string;
}) {
  const tones = { gold: "bg-gold", ok: "bg-ok", ink: "bg-ink" };
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`w-full overflow-hidden rounded-full bg-line ${height} ${className}`}>
      <div className={`h-full rounded-full transition-all duration-500 ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ALERT / BANNER
   ═══════════════════════════════════════════════════════════════ */
export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn" | "ok" | "err";
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    info: "border-ink/15 bg-ink/[0.03] text-ink",
    warn: "border-gold/30 bg-gold/[0.06] text-[#92400e]",
    ok: "border-ok/25 bg-ok/[0.05] text-[#14532d]",
    err: "border-danger/25 bg-red-50 text-[#7f1d1d]",
  };
  const icons = { info: "info", warn: "alert", ok: "check", err: "alert" };
  return (
    <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-[12.5px] leading-relaxed ${styles[tone]}`}>
      <Icon name={icons[tone]} className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
      <div className="min-w-0">
        {title && <div className="font-bold">{title}</div>}
        <div className={title ? "mt-0.5 opacity-80" : ""}>{children}</div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EMPTY STATE
   ═══════════════════════════════════════════════════════════════ */
export function EmptyState({
  icon = "box",
  title,
  body,
  action,
}: {
  icon?: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-line bg-surface text-slate-300">
        <Icon name={icon} className="h-5 w-5" />
      </div>
      <div className="mt-3 text-[14px] font-semibold text-ink">{title}</div>
      {body && <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-slate-500">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SEGMENTED CONTROL — tab tugmalar
   ═══════════════════════════════════════════════════════════════ */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = "",
  tone = "light",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  tone?: "light" | "dark";
}) {
  return (
    <div
      className={`inline-flex gap-0.5 rounded-lg border p-0.5 ${
        tone === "dark" ? "border-slate-800 bg-slate-900/60" : "border-line bg-surface"
      } ${className}`}
    >
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={`smooth h-8 rounded-md px-3 text-[12px] font-semibold ${
              on
                ? tone === "dark"
                  ? "bg-slate-700 text-white"
                  : "bg-ink text-white"
                : tone === "dark"
                ? "text-slate-500 hover:text-slate-300"
                : "text-slate-500 hover:text-ink"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TOGGLE SWITCH
   ═══════════════════════════════════════════════════════════════ */
export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
}) {
  return (
    <button
      onClick={onChange}
      role="switch"
      aria-checked={checked}
      className="flex items-center gap-2"
    >
      <span
        className={`smooth relative h-5 w-9 rounded-full ${checked ? "bg-ok" : "bg-line-2"}`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
            checked ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
      {label && <span className="text-[12px] font-medium text-slate-600">{label}</span>}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SLIDER — 48px touch target
   ═══════════════════════════════════════════════════════════════ */
export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  accent = "#0b1220",
  className = "",
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  accent?: string;
  className?: string;
}) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(+e.target.value)}
      style={{ accentColor: accent }}
      className={`h-1.5 w-full cursor-pointer rounded-full bg-line ${className}`}
    />
  );
}

/* ═══════════════════════════════════════════════════════════════
   TOAST — xabarnomalar (yangi store)
   ═══════════════════════════════════════════════════════════════ */
export function Toasts() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);
  const tone = {
    ok: { bar: "bg-ok", icon: "check" as const },
    warn: { bar: "bg-gold", icon: "alert" as const },
    error: { bar: "bg-danger", icon: "alert" as const },
    info: { bar: "bg-ink", icon: "info" as const },
  };
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-[min(94vw,360px)] flex-col gap-2">
      {toasts.map((t) => {
        const tone_ = tone[t.kind];
        return (
          <div
            key={t.id}
            className="toast-in pointer-events-auto overflow-hidden rounded-xl border border-line bg-white shadow-[0_12px_32px_-12px_rgba(11,18,32,.28)]"
          >
            <div className="flex items-start gap-3 px-4 py-3">
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${tone_.bar} text-white`}>
                <Icon name={tone_.icon} className="h-3 w-3" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold leading-tight text-ink">{t.title}</div>
                {t.body && <div className="mt-0.5 text-[12px] leading-snug text-slate-500">{t.body}</div>}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-surface hover:text-ink"
                aria-label="Yopish"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="h-0.5 bg-surface">
              <div className={`h-full ${tone_.bar} opacity-40`} style={{ animation: "runner 4.5s linear forwards", width: "100%" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BO'LIM SARLAVHASI
   ═══════════════════════════════════════════════════════════════ */
export function SectionTitle({
  eyebrow,
  title,
  right,
}: {
  eyebrow?: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="idx text-[10px] font-bold uppercase tracking-[0.22em] text-gold">{eyebrow}</div>
        )}
        <h2 className="mt-1 text-[18px] font-bold tracking-tight text-ink">{title}</h2>
      </div>
      {right}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BOSQICH BELGISI
   ═══════════════════════════════════════════════════════════════ */
export const STAGE_COLOR: Record<string, string> = {
  yangi: "bg-slate-400",
  pechat: "bg-gold",
  tikuv: "bg-ink-2",
  qc: "bg-ok",
};
