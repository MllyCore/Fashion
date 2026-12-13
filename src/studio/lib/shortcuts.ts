/**
 * ATELIER.OS Studio — Klaviatura buyruqlari
 * ==========================================
 * Illustrator / Photoshop uslubidagi yorliqlar reestri.
 * Har bir buyruq: nom, kategoriya, klavishlar, amal.
 */



/* ═══════════ Turlar ═══════════ */

export type BuyruqKategoriya =
  | "Fayl"
  | "Tahrir"
  | "Obyekt"
  | "Asbob"
  | "Ko'rinish"
  | "Navigatsiya";

export interface Klavish {
  /** Ko'rsatiladigan belgi: ⌘, ⇧, ⌥, ⌃ yoki oddiy tugma */
  belgi: string;
  /** Bosilgan klavish (KeyboardEvent.key) — modifier bo'lsa null */
  key?: string | null;
  /** Klavish kodi (Space, ArrowUp...) */
  code?: string;
  mod?: "ctrl" | "meta" | "both" | null;
  shift?: boolean;
  alt?: boolean;
}

export interface Buyruq {
  id: string;
  nom: string;
  kategoriya: BuyruqKategoriya;
  klavishlar: Klavish[];
  izoh?: string;
}

/** Platforma aniqlash */
export const MAC =
  typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Modifier belgisi */
export const MOD = MAC ? "⌘" : "Ctrl";
export const SHIFT = "⇧";
export const ALT = MAC ? "⌥" : "Alt";

/* ═══════════ Klavish yasash yordamchilari ═══════════ */

const mod = (key: string, opts: { shift?: boolean; alt?: boolean } = {}): Klavish => ({
  belgi: MOD,
  key,
  mod: "both",
  shift: opts.shift,
  alt: opts.alt,
});

const shiftMod = (key: string): Klavish => ({ belgi: `${MOD}${SHIFT}`, key, mod: "both", shift: true });
const plain = (key: string, code?: string): Klavish => ({ belgi: key.toUpperCase(), key, code });
const symbol = (belgi: string, key: string): Klavish => ({ belgi, key, mod: null });

/* ═══════════ Buyruqlar reestri ═══════════ */

export const BUYRUQLAR: Buyruq[] = [
  /* ── Fayl ── */
  { id: "saqlash", nom: "Loyihani saqlash", kategoriya: "Fayl", klavishlar: [mod("s")] },
  { id: "import", nom: "Fayl import (SVG · DXF · CDR · AI)", kategoriya: "Fayl", klavishlar: [mod("o")] },
  { id: "yangi", nom: "Yangi loyiha", kategoriya: "Fayl", klavishlar: [mod("n")] },
  { id: "png", nom: "PNG eksport", kategoriya: "Fayl", klavishlar: [shiftMod("e")] },
  { id: "svg", nom: "SVG eksport", kategoriya: "Fayl", klavishlar: [mod("e")] },
  { id: "json", nom: "JSON loyiha", kategoriya: "Fayl", klavishlar: [mod("j")] },

  /* ── Tahrir ── */
  { id: "orqaga", nom: "Orqaga qaytarish", kategoriya: "Tahrir", klavishlar: [mod("z")] },
  { id: "oldinga", nom: "Qayta bajarish", kategoriya: "Tahrir", klavishlar: [shiftMod("z"), mod("y")] },
  { id: "nusxa", nom: "Nusxa olish", kategoriya: "Tahrir", klavishlar: [mod("d")] },
  { id: "ochirish", nom: "O'chirish", kategoriya: "Tahrir", klavishlar: [plain("Delete")] },
  { id: "hammasi", nom: "Barchasini tanlash", kategoriya: "Tahrir", klavishlar: [mod("a")] },
  { id: "bekor", nom: "Tanlovni bekor qilish", kategoriya: "Tahrir", klavishlar: [symbol("Esc", "Escape")] },

  /* ── Obyekt ── */
  { id: "yopish", nom: "Konturni yopish", kategoriya: "Obyekt", klavishlar: [mod("Enter")] },
  { id: "akslantirish", nom: "Gorizontal akslantirish", kategoriya: "Obyekt", klavishlar: [shiftMod("h")] },
  { id: "oldinga-surish", nom: "Qatlamni oldinga surish", kategoriya: "Obyekt", klavishlar: [mod("]")] },
  { id: "orqaga-surish", nom: "Qatlamni orqaga surish", kategoriya: "Obyekt", klavishlar: [mod("[")] },
  { id: "notch", nom: "Tikuv nishonini almashtirish", kategoriya: "Obyekt", klavishlar: [shiftMod("n")] },

  /* ── Asboblar ── */
  { id: "tool-pointer", nom: "Tanlash", kategoriya: "Asbob", klavishlar: [plain("v")] },
  { id: "tool-pen", nom: "Qalam (Bezier)", kategoriya: "Asbob", klavishlar: [plain("p")] },
  { id: "tool-curve", nom: "Egri nuqta", kategoriya: "Asbob", klavishlar: [plain("c")] },
  { id: "tool-rect", nom: "To'rtburchak", kategoriya: "Asbob", klavishlar: [plain("r")] },
  { id: "tool-ellipse", nom: "Ellips", kategoriya: "Asbob", klavishlar: [plain("o")] },
  { id: "tool-draw", nom: "Erkin eskiz", kategoriya: "Asbob", klavishlar: [plain("d")] },
  { id: "tool-notch", nom: "Notch belgisi", kategoriya: "Asbob", klavishlar: [plain("n")] },
  { id: "tool-measure", nom: "O'lchov", kategoriya: "Asbob", klavishlar: [plain("m")] },
  { id: "tool-eraser", nom: "O'chirg'ich", kategoriya: "Asbob", klavishlar: [plain("e")] },

  /* ── Ko'rinish ── */
  { id: "seam", nom: "Chok paylayini ko'rsatish", kategoriya: "Ko'rinish", klavishlar: [shiftMod("s")] },
  { id: "grain", nom: "Ip yo'nalishini ko'rsatish", kategoriya: "Ko'rinish", klavishlar: [shiftMod("g")] },
  { id: "grid", nom: "Setkani ko'rsatish", kategoriya: "Ko'rinish", klavishlar: [shiftMod("k")] },
  { id: "panellar", nom: "Panellarni yashirish", kategoriya: "Ko'rinish", klavishlar: [plain("Tab", "Tab")], izoh: "Fokus rejimi" },

  /* ── Navigatsiya ── */
  { id: "zoom-in", nom: "Kattalashtirish", kategoriya: "Navigatsiya", klavishlar: [symbol("+", "+"), symbol("+", "=")] },
  { id: "zoom-out", nom: "Kichraytirish", kategoriya: "Navigatsiya", klavishlar: [symbol("−", "-")] },
  { id: "zoom-100", nom: "100% ga qaytish", kategoriya: "Navigatsiya", klavishlar: [mod("0"), symbol("0", "0")] },
  { id: "pan", nom: "Pan rejimi (ushlab turish)", kategoriya: "Navigatsiya", klavishlar: [symbol("Space", "Space", )], izoh: "Sichqoncha bilan tortish" },
  { id: "markaz", nom: "Markazga qaytarish", kategoriya: "Navigatsiya", klavishlar: [shiftMod("0")] },
  { id: "nudge", nom: "1 mm surish", kategoriya: "Navigatsiya", klavishlar: [symbol("← ↑ → ↓", "ArrowLeft")] },
  { id: "nudge-katta", nom: "10 mm surish", kategoriya: "Navigatsiya", klavishlar: [{ belgi: `${SHIFT}+↑`, key: "ArrowUp", mod: null, shift: true }] },
  { id: "yordam", nom: "Yorliqlar oynasi", kategoriya: "Navigatsiya", klavishlar: [symbol("?", "?")] },
];

/** Kategoriya bo'yicha guruhlash */
export function kategoriyaBoyicha(buyruqlar: Buyruq[] = BUYRUQLAR): Record<string, Buyruq[]> {
  const guruh: Record<string, Buyruq[]> = {};
  for (const b of buyruqlar) {
    if (!guruh[b.kategoriya]) guruh[b.kategoriya] = [];
    guruh[b.kategoriya].push(b);
  }
  return guruh;
}

/* ═══════════ Klavishni solishtirish ═══════════ */

/** Buyruq uchun klavish kombinatsiyasini tekshirish */
export function mosKeladi(e: KeyboardEvent, k: Klavish): boolean {
  const ctrl = e.ctrlKey || e.metaKey;

  /* Modifier talabi */
  if (k.mod === "both" && !ctrl) return false;
  if (!k.mod && ctrl) return false;

  /* Shift / Alt */
  if (!!k.shift !== e.shiftKey && k.mod !== null) {
    /* faqat shift talab qilinmagan bo'lsa ham tekshiramiz */
  }
  if (k.shift && !e.shiftKey) return false;
  if (!k.shift && e.shiftKey && k.mod === "both") return false;
  if (k.alt && !e.altKey) return false;

  /* Kod bo'yicha */
  if (k.code && e.code === k.code) return true;

  /* Key bo'yicha — harf uchun katta-kichik muhim emas */
  if (k.key) {
    if (k.key.length === 1) return e.key.toLowerCase() === k.key.toLowerCase();
    return e.key === k.key;
  }

  return false;
}

/** Klavishlar ro'yxatini matnga aylantirish */
export function klavishMatni(klavishlar: Klavish[]): string[] {
  return klavishlar.map((k) => k.belgi);
}
