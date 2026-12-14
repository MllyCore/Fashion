import type { ReactNode } from "react";
import { useState } from "react";
import { useUIStore } from './uiStore.ts';

/* ═══════════════════════════════════════════════════════════════
   LOGOTIP
   1) public/logo.svg (qora) yoki logo-white.svg (qorong'i fon uchun)
   2) Yo'q bo'lsa — ichki "A" monogrammasi (fallback)
   Logotip keng (mark + ATELIER) — o'lcham balandlik bo'yicha.
   ═══════════════════════════════════════════════════════════════ */
export function Logo({ size = 36, fon = "yorug'" }: { size?: number; fon?: "yorug'" | "qorong'i" }) {
  const [xato, setXato] = useState(false);

  if (!xato) {
    return (
      <img
        src={fon === "qorong'i" ? "/logo-white.svg" : "/logo.svg"}
        height={size}
        alt="ATELIER"
        onError={() => setXato(true)}
        style={{ height: size, width: "auto", maxWidth: size * 5, objectFit: "contain", display: "block" }}
      />
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f4c5c" />
          <stop offset="100%" stopColor="#16697a" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#logo-grad)" />
      <path d="M12 28.5 L20 11.5 L28 28.5" stroke="#f5f3ef" strokeWidth="2.3"
        strokeLinecap="round" strokeLinejoin="round" />
      <path d="M15.6 22.4 H24.4" stroke="#f0b429" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="20" cy="11.5" r="1.7" fill="#f0b429" />
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════
   IKONKALAR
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
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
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
  home: <path d="M3 11l9-7 9 7M6 9v11h12V9" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  clock: <path d="M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2" />,
  scissors: <path d="M6 6l12 12M6 18L18 6M8 6a2 2 0 11-4 0 2 2 0 014 0zM8 18a2 2 0 11-4 0 2 2 0 014 0z" />,
  settings: <path d="M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1l2-1.5-2-3.4-2.4 1a7 7 0 00-1.7-1L14.5 3h-4l-.3 2.6a7 7 0 00-1.7 1L6 5.6 4 9l2 1.5a7 7 0 000 2L4 14l2 3.4 2.5-1a7 7 0 001.7 1l.3 2.6h4l.3-2.6a7 7 0 001.7-1l2.5 1 2-3.4-2-1.5c.06-.33.1-.66.1-1z" />,
  logout: <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />,
  upload: <path d="M12 20V9M7 13l5-5 5 5M5 4h14" />,
  palette: <path d="M12 21a9 9 0 110-18c5 0 9 3.6 9 8 0 2.2-1.8 4-4 4h-2a2 2 0 00-1.6 3.2A1.8 1.8 0 0112 21zM7.5 10.5v.01M10.5 7.5v.01M14.5 7.5v.01" />,
  edit: <path d="M4 20h4l10-10-4-4L4 16v4zM14 6l4 4" />,
  search: <path d="M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4" />,
  share: <path d="M16 6a2 2 0 100-4 2 2 0 000 4zM6 14a2 2 0 100-4 2 2 0 000 4zM16 22a2 2 0 100-4 2 2 0 000 4zM8 11l6-3M8 13l6 3" />,
};

export function Icon({ name, className = "h-4 w-4" }: { name: keyof typeof ICONS | string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name] ?? ICONS.box}
    </svg>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CARD
   ═══════════════════════════════════════════════════════════════ */
export function Card({
  idx, title, right, children, className = "", pad = "p-5", tone = "light",
}: {
  idx?: string; title?: string; right?: ReactNode; children: ReactNode;
  className?: string; pad?: string; tone?: "light" | "dark" | "flat";
}) {
  const base =
    tone === "dark"
      ? "border-neutral-800 bg-[#1a1d23] text-neutral-200"
      : tone === "flat"
      ? "border-line bg-surface"
      : "border-line/80 bg-white shadow-apple";
  return (
    <section className={`relative rounded-2xl border ${base} ${className}`}>
      {title && (
        <header className={`flex min-h-14 items-center justify-between gap-3 border-b px-5 py-3 ${
          tone === "dark" ? "border-neutral-800" : "border-line/70"
        }`}>
          <div className="flex min-w-0 items-center gap-2.5">
            {idx && (
              <span className="idx flex h-6 items-center rounded-md bg-accent px-2 text-[10px] font-bold text-white">
                {idx}
              </span>
            )}
            <h3 className={`truncate text-[11px] font-semibold uppercase tracking-[0.14em] ${
              tone === "dark" ? "text-neutral-400" : "text-graphite"
            }`}>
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
   BUTTON
   ═══════════════════════════════════════════════════════════════ */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "ok" | "gold" | "dark" | "accent-soft";
type BtnSize = "sm" | "md" | "lg";

export function Btn({
  children, onClick, variant = "primary", size = "md", disabled, className = "", title, type = "button",
}: {
  children: ReactNode; onClick?: () => void; variant?: BtnVariant; size?: BtnSize;
  disabled?: boolean; className?: string; title?: string; type?: "button" | "submit";
}) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-accent text-white hover:bg-accent-2 shadow-sm shadow-accent/20",
    secondary: "bg-surface text-ink border border-line/80 hover:bg-surface-2 hover:border-line-2",
    ghost: "bg-transparent text-graphite hover:bg-surface hover:text-ink",
    danger: "bg-white text-danger border border-line hover:bg-danger-soft hover:border-danger/30",
    ok: "bg-ok text-white hover:bg-[#0f6631] shadow-sm shadow-ok/20",
    gold: "gradient-gold text-white hover:brightness-105 shadow-sm shadow-gold/25",
    dark: "bg-ink text-white hover:bg-ink-3 shadow-sm",
    "accent-soft": "bg-accent-soft text-accent hover:bg-[#d9e9ec]",
  };
  const sizes: Record<BtnSize, string> = {
    sm: "min-h-8 px-3.5 text-[12px] gap-1.5 rounded-full",
    md: "min-h-10 px-5 text-[13px] gap-2 rounded-full",
    lg: "min-h-12 px-6 text-[14px] gap-2 rounded-full",
  };
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled}
      className={`smooth inline-flex items-center justify-center font-semibold active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 ${sizes[size]} ${styles[variant]} ${className}`}>
      {children}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BADGE / PILL / STATUS
   ═══════════════════════════════════════════════════════════════ */
type BadgeTone = "neutral" | "accent" | "gold" | "ok" | "danger";

const BADGE_STYLES: Record<BadgeTone, string> = {
  neutral: "border-line bg-surface text-mute",
  accent: "border-accent/20 bg-accent-soft text-accent",
  gold: "border-gold/25 bg-gold-soft text-gold",
  ok: "border-ok/20 bg-ok-soft text-ok",
  danger: "border-danger/20 bg-danger-soft text-danger",
};

export function Badge({ children, className = "", tone = "neutral" }: {
  children: ReactNode; className?: string; tone?: BadgeTone;
}) {
  return (
    <span className={`idx inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium tracking-wide ${BADGE_STYLES[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Pill({ children, className = "", tone = "neutral" }: {
  children: ReactNode; className?: string; tone?: BadgeTone;
}) {
  return <Badge tone={tone} className={className}>{children}</Badge>;
}

export function StatusDot({ tone = "ok", pulse = false }: { tone?: "ok" | "warn" | "idle" | "err"; pulse?: boolean }) {
  const colors = { ok: "bg-ok", warn: "bg-gold-2", idle: "bg-line-2", err: "bg-danger" };
  return <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${colors[tone]} ${pulse ? "led" : ""}`} />;
}

/* ═══════════════════════════════════════════════════════════════
   STAT
   ═══════════════════════════════════════════════════════════════ */
export function Stat({
  label, value, unit, sub, icon, className = "", trend, accent = "ink",
}: {
  label: string; value: ReactNode; unit?: string; tone?: string; sub?: string;
  icon?: string; className?: string; trend?: { qiymat: string; yaxshi?: boolean };
  accent?: "ink" | "accent" | "gold" | "ok";
}) {
  const accentBg = {
    ink: "bg-surface text-graphite",
    accent: "bg-accent-soft text-accent",
    gold: "bg-gold-soft text-gold",
    ok: "bg-ok-soft text-ok",
  };
  return (
    <div className={`group relative flex flex-col overflow-hidden rounded-2xl border border-line/80 bg-white p-5 shadow-apple smooth hover:border-line-2 ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">{label}</span>
        {icon && (
          <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${accentBg[accent]}`}>
            <Icon name={icon} className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div className="mt-3 flex items-baseline gap-1 text-ink">
        <span className="idx text-[28px] font-semibold leading-none tracking-[-0.02em] tnum">{value}</span>
        {unit && <span className="text-[11.5px] font-medium text-faint">{unit}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {sub && <span className="text-[11px] leading-snug text-faint">{sub}</span>}
        {trend && (
          <span className={`idx rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
            trend.yaxshi === false ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"
          }`}>
            {trend.qiymat}
          </span>
        )}
      </div>
      <span className="absolute inset-x-0 bottom-0 h-[2px] accent-underline opacity-0 smooth group-hover:opacity-100" />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PROGRESS
   ═══════════════════════════════════════════════════════════════ */
export function ProgressBar({
  value, tone = "accent", height = "h-1.5", className = "",
}: {
  value: number; tone?: "accent" | "ink" | "ok" | "gold"; height?: string; className?: string;
}) {
  const tones = { accent: "bg-accent", ink: "bg-ink", ok: "bg-ok", gold: "bg-gold-2" };
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={`w-full overflow-hidden rounded-full bg-line ${height} ${className}`}>
      <div className={`h-full rounded-full transition-all duration-500 ${tones[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ALERT
   ═══════════════════════════════════════════════════════════════ */
export function Alert({
  tone = "info", title, children,
}: {
  tone?: "info" | "warn" | "ok" | "err"; title?: string; children: ReactNode;
}) {
  const styles = {
    info: "border-accent/15 bg-accent-soft/60 text-graphite",
    warn: "border-gold/25 bg-gold-soft text-[#7c3a06]",
    ok: "border-ok/20 bg-ok-soft text-[#0f5130]",
    err: "border-danger/25 bg-danger-soft text-[#7f1d1d]",
  };
  const icons = { info: "info", warn: "alert", ok: "check", err: "alert" };
  const iconColor = { info: "text-accent", warn: "text-gold", ok: "text-ok", err: "text-danger" };
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[12.5px] leading-relaxed ${styles[tone]}`}>
      <Icon name={icons[tone]} className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor[tone]}`} />
      <div className="min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        <div className={title ? "mt-0.5 opacity-85" : ""}>{children}</div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EMPTY STATE
   ═══════════════════════════════════════════════════════════════ */
export function EmptyState({
  icon = "box", title, body, action,
}: {
  icon?: string; title: string; body?: string; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-surface text-accent/50">
        <Icon name={icon} className="h-5 w-5" />
      </div>
      <div className="mt-4 text-[14px] font-semibold tracking-[-0.01em] text-ink">{title}</div>
      {body && <p className="mt-1.5 max-w-sm text-[12.5px] leading-relaxed text-mute">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SEGMENTED
   ═══════════════════════════════════════════════════════════════ */
export function Segmented<T extends string>({
  options, value, onChange, className = "", tone = "light",
}: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
  className?: string; tone?: "light" | "dark";
}) {
  return (
    <div className={`inline-flex gap-0.5 overflow-x-auto rounded-full border p-0.5 ${
      tone === "dark" ? "border-neutral-800 bg-[#1a1d23]" : "border-line bg-surface"
    } ${className}`}>
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button key={opt.value} onClick={() => onChange(opt.value)}
            className={`smooth h-8 shrink-0 rounded-full px-3.5 text-[12px] font-semibold ${
              on
                ? tone === "dark" ? "bg-accent text-white" : "bg-white text-accent shadow-sm"
                : tone === "dark" ? "text-neutral-500 hover:text-neutral-300" : "text-mute hover:text-ink"
            }`}>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TOGGLE
   ═══════════════════════════════════════════════════════════════ */
export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label?: string }) {
  return (
    <button onClick={onChange} role="switch" aria-checked={checked} className="flex items-center gap-2.5">
      <span className={`smooth relative h-[22px] w-9 rounded-full ${checked ? "bg-accent" : "bg-line-2"}`}>
        <span className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-all ${
          checked ? "left-[16px]" : "left-0.5"
        }`} />
      </span>
      {label && <span className="text-[12px] font-medium text-graphite">{label}</span>}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TOASTS
   ═══════════════════════════════════════════════════════════════ */
export function Toasts() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);
  const tone = {
    ok: { bg: "bg-ok", icon: "check" as const, band: "bg-ok" },
    warn: { bg: "bg-gold-2", icon: "alert" as const, band: "bg-gold-2" },
    error: { bg: "bg-danger", icon: "alert" as const, band: "bg-danger" },
    info: { bg: "bg-accent", icon: "info" as const, band: "bg-accent" },
  };
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[70] flex w-[min(94vw,350px)] flex-col gap-2">
      {toasts.map((t) => {
        const s = tone[t.kind];
        return (
          <div key={t.id}
            className="toast-in pointer-events-auto overflow-hidden rounded-2xl border border-line bg-white/95 shadow-apple-lg backdrop-blur">
            <div className="flex items-start gap-3 px-4 py-3">
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${s.bg} text-white`}>
                <Icon name={s.icon} className="h-3 w-3" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[12.5px] font-semibold leading-tight text-ink">{t.title}</div>
                {t.body && <div className="mt-0.5 text-[11.5px] leading-snug text-mute">{t.body}</div>}
              </div>
              <button onClick={() => dismiss(t.id)}
                className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-400 smooth hover:bg-surface hover:text-ink"
                aria-label="Yopish">
                <Icon name="close" className="h-3 w-3" />
              </button>
            </div>
            <div className="h-0.5 bg-surface">
              <div className={`h-full ${s.band} opacity-50`} style={{ animation: "runner 4.5s linear forwards", width: "100%" }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION TITLE
   ═══════════════════════════════════════════════════════════════ */
export function SectionTitle({
  eyebrow, title, right,
}: {
  eyebrow?: string; title: string; right?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">{eyebrow}</div>}
        <h2 className="mt-1 text-[19px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
      </div>
      {right}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STAGE COLORS
   ═══════════════════════════════════════════════════════════════ */
export const STAGE_COLOR: Record<string, string> = {
  yangi: "bg-neutral-400",
  pechat: "bg-gold-2",
  tikuv: "bg-accent-2",
  qc: "bg-ok",
};
