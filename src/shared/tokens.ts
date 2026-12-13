/**
 * ATELIER.OS — Dizayn o'zgaruvchilari (Design Tokens)
 * ====================================================
 * Figma variables kabi yagona manba. Har bir rang, shrift, masofa va
 * soya shu faylda e'lon qilinadi — komponentlar faqat shu qiymatlarni
 * ishlatadi. Token o'zgarsa, butun tizim yangilanadi.
 */

import { MATO_PALITRASI } from '../studio/data/fabrics.ts';

/* ─────────────────── Rang o'zgaruvchilari ─────────────────── */

export interface RangToken {
  nom: string;       // texnik nom
  qiymat: string;    // hex
  izoh: string;      // qo'llanish
  klass: string;     // Tailwind klassi
}

export const ASOSIY_RANGLAR: RangToken[] = [
  { nom: "ink",      qiymat: "#14161a", izoh: "Asosiy matn, tugma", klass: "bg-ink" },
  { nom: "ink-3",    qiymat: "#2e323a", izoh: "Hover holati", klass: "bg-ink-3" },
  { nom: "graphite", qiymat: "#3d4148", izoh: "Ikkilamchi matn", klass: "bg-graphite" },
  { nom: "mute",     qiymat: "#6b7076", izoh: "Yoritqich matn", klass: "bg-mute" },
  { nom: "faint",    qiymat: "#9a9ea3", izoh: "Uchinchi matn", klass: "bg-faint" },
  { nom: "line",     qiymat: "#e9e6e0", izoh: "Hoshiya, ajratgich", klass: "bg-line" },
  { nom: "line-2",   qiymat: "#d7d3cb", izoh: "Kuchli hoshiya", klass: "bg-line-2" },
  { nom: "surface",  qiymat: "#f5f3ef", izoh: "Yuzalar, panellar", klass: "bg-surface" },
  { nom: "paper",    qiymat: "#faf9f7", izoh: "Sahifa foni", klass: "bg-paper" },
  { nom: "accent",   qiymat: "#0f4c5c", izoh: "Asosiy aksent (teal)", klass: "bg-accent" },
  { nom: "accent-2", qiymat: "#16697a", izoh: "Aksent hover", klass: "bg-accent-2" },
  { nom: "accent-3", qiymat: "#4a9db0", izoh: "Aksent yorug'", klass: "bg-accent-3" },
  { nom: "accent-bright", qiymat: "#6ed0e0", izoh: "Qorong'i panel aksenti", klass: "bg-accent-bright" },
  { nom: "accent-soft", qiymat: "#e6f1f3", izoh: "Aksent fon", klass: "bg-accent-soft" },
  { nom: "gold",     qiymat: "#b45309", izoh: "AI, XP, premium", klass: "bg-gold" },
  { nom: "gold-2",   qiymat: "#d97706", izoh: "Amber yorug'", klass: "bg-gold-2" },
  { nom: "gold-soft",qiymat: "#fdf3e3", izoh: "Amber fon", klass: "bg-gold-soft" },
];

export const HOLAT_RANGLARI: RangToken[] = [
  { nom: "ok",     qiymat: "#1d7d3f", izoh: "Muvaffaqiyat", klass: "bg-ok" },
  { nom: "warn",   qiymat: "#a8630a", izoh: "Ogohlantirish", klass: "bg-warn" },
  { nom: "danger", qiymat: "#c8322b", izoh: "Xatolik", klass: "bg-danger" },
];

/* ─────────────────── Tipografiya ─────────────────── */

export interface ShriftToken {
  nom: string;
  klass: string;
  hajm: string;
  ogirlik: string;
  qator: string;
  izoh: string;
}

export const SHRIFT_TOKENS: ShriftToken[] = [
  { nom: "Display XL", klass: "text-[44px] font-bold tracking-[-0.04em] leading-[1.05]", hajm: "44 / 46", ogirlik: "700", qator: "1.05", izoh: "Bosh sahifa sarlavhasi" },
  { nom: "Display L",  klass: "text-[32px] font-bold tracking-[-0.03em] leading-[1.1]", hajm: "32 / 35", ogirlik: "700", qator: "1.1", izoh: "Sahifa sarlavhasi" },
  { nom: "Title",      klass: "text-[22px] font-semibold tracking-[-0.02em] leading-[1.2]", hajm: "22 / 26", ogirlik: "600", qator: "1.2", izoh: "Bo'lim sarlavhasi" },
  { nom: "Subtitle",   klass: "text-[17px] font-semibold tracking-[-0.01em] leading-[1.3]", hajm: "17 / 22", ogirlik: "600", qator: "1.3", izoh: "Karta sarlavhasi" },
  { nom: "Body",       klass: "text-[14px] font-normal leading-[1.55]", hajm: "14 / 22", ogirlik: "400", qator: "1.55", izoh: "Asosiy matn" },
  { nom: "Body Small", klass: "text-[12.5px] font-normal leading-[1.5]", hajm: "12.5 / 19", ogirlik: "400", qator: "1.5", izoh: "Ikkilamchi matn" },
  { nom: "Label",      klass: "text-[10.5px] font-bold uppercase tracking-[0.12em]", hajm: "10.5", ogirlik: "700", qator: "1.2", izoh: "Maydon yorlig'i" },
  { nom: "Mono",       klass: "idx text-[12px] font-medium", hajm: "12", ogirlik: "500", qator: "1.4", izoh: "Raqamlar, kodlar" },
];

/* ─────────────────── Masofa shkalasi (4pt grid) ─────────────────── */

export const MASOFA_TOKENS = [
  { nom: "space-1", qiymat: 4 },
  { nom: "space-2", qiymat: 8 },
  { nom: "space-3", qiymat: 12 },
  { nom: "space-4", qiymat: 16 },
  { nom: "space-5", qiymat: 24 },
  { nom: "space-6", qiymat: 32 },
  { nom: "space-7", qiymat: 48 },
  { nom: "space-8", qiymat: 64 },
];

/* ─────────────────── Burchak radiusi ─────────────────── */

export const RADIUS_TOKENS = [
  { nom: "radius-sm", qiymat: "8px", klass: "rounded-lg", izoh: "Kichik element" },
  { nom: "radius-md", qiymat: "12px", klass: "rounded-xl", izoh: "Tugma, input" },
  { nom: "radius-lg", qiymat: "18px", klass: "rounded-2xl", izoh: "Karta" },
  { nom: "radius-xl", qiymat: "24px", klass: "rounded-3xl", izoh: "Katta panel" },
  { nom: "radius-full", qiymat: "999px", klass: "rounded-full", izoh: "Avatar, pill" },
];

/* ─────────────────── Soyalar ─────────────────── */

export const SOYA_TOKENS = [
  { nom: "shadow-xs", klass: "shadow-[0_1px_2px_rgba(0,0,0,0.04)]", izoh: "Karta (tin" },
  { nom: "shadow-sm", klass: "shadow-[0_2px_8px_-2px_rgba(0,0,0,0.06)]", izoh: "Tugma, badge" },
  { nom: "shadow-md", klass: "shadow-[0_8px_24px_-8px_rgba(0,0,0,0.12)]", izoh: "Hover, dropdown" },
  { nom: "shadow-lg", klass: "shadow-[0_18px_48px_-16px_rgba(0,0,0,0.18)]", izoh: "Modal, toast" },
];

/* ─────────────────── Harakat ─────────────────── */

export const HARAKAT_TOKENS = [
  { nom: "duration-fast", qiymat: "120ms", izoh: "Hover, focus" },
  { nom: "duration-base", qiymat: "220ms", izoh: "Standart o'tish" },
  { nom: "duration-slow", qiymat: "400ms", izoh: "Sahifa kirishi" },
  { nom: "ease-out", qiymat: "cubic-bezier(0.16,1,0.3,1)", izoh: "Kirish" },
  { nom: "ease-in-out", qiymat: "cubic-bezier(0.4,0,0.2,1)", izoh: "Holat o'zgarishi" },
];

/* ─────────────────── Komponentlar inventari ─────────────────── */

export interface KomponentMeta {
  nom: string;
  guruh: string;
  tavsif: string;
  holatlar: string[];
}

export const KOMPONENTLAR: KomponentMeta[] = [
  { nom: "Button",       guruh: "Harakat",     tavsif: "Asosiy harakat tugmasi", holatlar: ["primary", "secondary", "ghost", "danger", "disabled"] },
  { nom: "Icon Button",  guruh: "Harakat",     tavsif: "Faqat ikonkali tugma", holatlar: ["oddiy", "faol", "o'chiq"] },
  { nom: "Card",         guruh: "Konteyner",   tavsif: "Mazmun bloki", holatlar: ["light", "flat", "dark"] },
  { nom: "Badge",        guruh: "Ko'rsatkich", tavsif: "Qisqa holat yorlig'i", holatlar: ["neytral", "qulf", "hisob"] },
  { nom: "Status Dot",   guruh: "Ko'rsatkich", tavsif: "Jonli holat nuqtasi", holatlar: ["ok", "warn", "idle", "err"] },
  { nom: "Stat",         guruh: "Ma'lumot",    tavsif: "KPI ko'rsatkichi", holatlar: ["oddiy", "trend bilan"] },
  { nom: "Progress",     guruh: "Ma'lumot",    tavsif: "Foiz chizig'i", holatlar: ["ingichka", "qalin"] },
  { nom: "Alert",        guruh: "Xabar",       tavsif: "Kontekstli xabar", holatlar: ["info", "warn", "ok", "err"] },
  { nom: "Empty State",  guruh: "Xabar",       tavsif: "Bo'sh holat", holatlar: ["ikonka", "tavsif", "harakat"] },
  { nom: "Segmented",    guruh: "Tanlov",      tavsif: "Segmentli tab", holatlar: ["light", "dark"] },
  { nom: "Toggle",       guruh: "Tanlov",      tavsif: "Yoqish / o'chirish", holatlar: ["yoqilgan", "o'chirilgan"] },
  { nom: "Fabric Swatch",guruh: "Mato",        tavsif: "Mato rangi tanlagichi", holatlar: ["oddiy", "tanlangan"] },
];

/* ─────────────────── Matolar (palitra) ─────────────────── */

export const MATO_TOKENLARI = MATO_PALITRASI;

/* ─────────────────── Yordamchi ─────────────────── */

export const TOKEN_GURUHLARI = [
  { kalit: "rang",       nom: "Ranglar",       tavsif: "Asosiy, holat va mato palitrasi" },
  { kalit: "shrift",     nom: "Tipografiya",   tavsif: "Shrift shkalasi va og'irliklar" },
  { kalit: "masofa",     nom: "Masofa",        tavsif: "4pt grid shkalasi" },
  { kalit: "radius",     nom: "Radius",        tavsif: "Burchak yumaloqligi" },
  { kalit: "soya",       nom: "Soyalar",       tavsif: "Chuqurlik darajalari" },
  { kalit: "harakat",    nom: "Harakat",       tavsif: "Animatsiya vaqtlari" },
] as const;

export type TokenGuruhi = (typeof TOKEN_GURUHLARI)[number]["kalit"];
