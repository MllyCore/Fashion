/**
 * ATELIER.OS Studio — Planshet qalami va parametrik cheklovlar
 * ============================================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Sensorli ekran bo'lmasa, planshet qalami bilan andoza chizish
 * noqulay: sichqoncha bilan bir xil ishlaydi, ya'ni qalamning
 * afzalligi (aniqlik, tabiiy egri chiziq) yo'qoladi.
 *
 * Sanoatda ikki yo'l bor (tadqiqot 4-bo'lim):
 *   A) **Digitizer planshet** — qog'oz andozani nuqtama-nuqta ko'chirish.
 *      Absolyut koordinata: qalam qayerda bo'lsa, kursor o'sha yerda.
 *   B) **Parametrik CAD** — nuqta qo'yish + uzunlik/burchak/teglik
 *      cheklovlari. Aniq o'lcham kafolatlanadi.
 *
 * BU FAYL IKKALASINI HAM BERADI
 * -----------------------------
 *   1. `qalamAniqlash()` — `pointerType` bo'yicha qalam/sichqoncha/
 *      sensor farqi. Qalam bosimi (`pressure`) chiziq qalinligiga.
 *   2. `xurmoRad()` — palm rejection: planshetda qo'l tegishi qalamdan
 *      keyin 500 ms ichida e'tiborsiz qoldiriladi.
 *   3. `CheklovSolver` — segment uzunligi, burchagi, gorizontal/
 *      vertikal tekislash, nuqtaga yopishish (snap). Bu "andoza aynan"
 *      bo'lishini ta'minlaydi.
 *
 * MUHIM: bu fayl UI bilmaydi. Studio uni chaqiradi.
 */

import type { AnchorPoint, Vec2 } from "../../shared/types.ts";
import { nuqtaSegmentMasofasi } from "./geometry2d.ts";

/* ═══════════════════════════ QALAM ═══════════════════════════ */

export type KiritmaTuri = "qalam" | "sichqoncha" | "sensor" | "nomalum";

export interface QalamHolati {
  tur: KiritmaTuri;
  /** Bosim 0..1 (qalam bo'lmasa — 0.5) */
  bosim: number;
  /** Egilish burchagi (agar qurilma bersa) */
  egilish?: number;
  /** Burilish (agar qurilma bersa) */
  burilish?: number;
  /** Qalam tugmasi bosilganmi */
  tugma?: boolean;
  /** Qurilma "hover" qiladimi (planshet) */
  hover: boolean;
}

/**
 * Pointer event dan kiritma turini aniqlash.
 *
 * `pointerType` — standart: "pen" | "touch" | "mouse".
 * Brauzerda planshet qalam ko'pincha "pen" beradi, ba'zi eski
 * qurilmalar esa "mouse" — shuning uchun `pressure` va
 * `pointerType` birgalikda tekshiriladi.
 */
export function qalamAniqlash(e: {
  pointerType?: string;
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  twist?: number;
  buttons?: number;
  pointerId?: number;
}): QalamHolati {
  const tur: KiritmaTuri =
    e.pointerType === "pen"
      ? "qalam"
      : e.pointerType === "touch"
        ? "sensor"
        : e.pointerType === "mouse"
          ? "sichqoncha"
          : "nomalum";

  /* Bosim: sensor 0 yoki 0.5 beradi, qalam haqiqiy qiymat beradi */
  const xomBosim = typeof e.pressure === "number" ? e.pressure : 0;
  const bosim =
    tur === "qalam" && xomBosim > 0 && xomBosim !== 0.5
      ? Math.max(0.05, Math.min(1, xomBosim))
      : 0.5;

  return {
    tur,
    bosim,
    egilish: typeof e.tiltX === "number" ? e.tiltX : undefined,
    burilish: typeof e.twist === "number" ? e.twist : undefined,
    tugma: (e.buttons ?? 0) > 0 && (e.buttons ?? 0) !== 1,
    hover: (e.buttons ?? 0) === 0,
  };
}

/**
 * Qalam holatini saqlovchi kichik sinf.
 *
 * Vazifasi:
 *   1. Qalam bosimi → chiziq qalinligi;
 *   2. Palm rejection: qalamdan keyin sensor tegishini rad etish;
 *   3. Qalam rejimida sichqoncha kursori ko'rinishini o'zgartirish.
 */
export class QalamKuzatuvchi {
  private oxirgiQalamMs = 0;
  private oxirgiBosim = 0.5;
  /** Qalamdan keyin sensor qancha ms e'tiborsiz qoldiriladi */
  readonly xurmoOynasi = 500;

  /** Hodisani qayta ishlash — `true` bo'lsa e'tiborga olinadi */
  qabul(h: QalamHolati, vaqt = Date.now()): boolean {
    if (h.tur === "qalam") {
      this.oxirgiQalamMs = vaqt;
      this.oxirgiBosim = h.bosim;
      return true;
    }

    /* Sensor: qalam hozir ishlatilgan bo'lsa — rad etamiz (xurmo) */
    if (h.tur === "sensor") {
      if (vaqt - this.oxirgiQalamMs < this.xurmoOynasi) return false;
      return true;
    }

    return true;
  }

  /** Oxirgi bosim (chiziq qalinligi uchun) */
  bosim(): number {
    return this.oxirgiBosim;
  }

  /** Qalam faolmi (oxirgi 2 s ichida) */
  qalamFaol(vaqt = Date.now()): boolean {
    return vaqt - this.oxirgiQalamMs < 2000;
  }

  /** Bosim → chiziq qalinligi (asosiy qalinlik ~ bosim bilan) */
  qalinlik(asosiy: number, h: QalamHolati): number {
    if (h.tur !== "qalam") return asosiy;
    return Math.max(0.5, asosiy * (0.35 + h.bosim * 1.3));
  }
}

/* ═══════════════════════════ CHEKLOVLAR ═══════════════════════════ */

/**
 * Cheklov turi — parametrik CAD tili.
 *
 *   gorizontal   — ikki nuqta Y bo'yicha tekis
 *   vertikal     — ikki nuqta X bo'yicha tekis
 *   uzunlik      — segment uzunligi aniq qiymatga teng
 *   burchak      — segment burchagi aniq qiymatga teng
 *   yopishish    — nuqta mavjud nuqtaga/segmentga yopishadi
 *   ortogonal    — 0/45/90/135° ga yaxlitlanadi
 */
export type CheklovTuri =
  | "gorizontal"
  | "vertikal"
  | "uzunlik"
  | "burchak"
  | "ortogonal"
  | "yopishish";

export interface CheklovSozlama {
  /** Qalam rejimida ortogonal snap yoqilganmi */
  ortogonal: boolean;
  /** Burchak qadami (gradus) — odatda 15 yoki 45 */
  burchakQadami: number;
  /** Nuqta yopishish radiusi (mm) */
  yopishRadius: number;
  /** Segment yopishish radiusi (mm) */
  segmentYopishRadius: number;
  /** Aniq uzunlik kiritish (mm) — 0 bo'lsa o'chirilgan */
  aniqUzunlik: number;
  /** Grid snap (mm) — 0 bo'lsa o'chirilgan */
  grid: number;
}

export const QALAM_SOZLAMA: CheklovSozlama = {
  ortogonal: true,
  burchakQadami: 45,
  yopishRadius: 14,
  segmentYopishRadius: 8,
  aniqUzunlik: 0,
  grid: 0,   // qalam bilan ishlaganda grid erkin; sichqonchada 10 mm
};

/* ═══════════════════════════ SNAP ═══════════════════════════ */

export type SnapTuri = "nuqta" | "segment" | "ortogonal" | "uzunlik" | "grid" | "yo'q";

export interface SnapNatija {
  nuqta: Vec2;
  tur: SnapTuri;
  /** Qo'shimcha ma'lumot — UI ko'rsatadi */
  info?: string;
}

/** Burchakni qadamga yaxlitlash */
export function burchakSnap(
  bosh: Vec2,
  joriy: Vec2,
  qadam = 15,
): Vec2 {
  const dx = joriy.x - bosh.x;
  const dy = joriy.y - bosh.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) return joriy;

  const rad = Math.atan2(dy, dx);
  const qadamRad = (qadam * Math.PI) / 180;
  const yaxlit = Math.round(rad / qadamRad) * qadamRad;

  return {
    x: bosh.x + Math.cos(yaxlit) * len,
    y: bosh.y + Math.sin(yaxlit) * len,
  };
}

/**
 * ASOSIY SNAP FUNKSIYASI.
 *
 * Prioritet (sanoat CAD tartibi):
 *   1. Mavjud nuqtaga yopishish  (eng katta afzallik — chok aniq)
 *   2. Segmentga yopishish       (chekka ustida yangi nuqta)
 *   3. Ortogonal / burchak snap  (nazoratli chiziq)
 *   4. Aniq uzunlik              (parametrik o'lcham)
 *   5. Grid                      (oxirgi chora)
 *
 * `bosh` — segmentning boshlanish nuqtasi (chiziq chizishda).
 * Bo'lmasa — faqat nuqta/segment snap ishlaydi.
 */
export function snapQil(
  joriy: Vec2,
  pieces: { anchors: AnchorPoint[]; ox: number; oy: number; closed: boolean; hidden?: boolean }[],
  sozlama: CheklovSozlama = QALAM_SOZLAMA,
  bosh?: Vec2,
): SnapNatija {
  /* 1. Nuqtaga yopishish */
  let engYaqin: { nuqta: Vec2; masofa: number } | null = null;

  for (const p of pieces) {
    if (p.hidden) continue;
    for (const a of p.anchors) {
      const sahna = { x: a.x + p.ox, y: a.y + p.oy };
      const d = Math.hypot(sahna.x - joriy.x, sahna.y - joriy.y);
      if (d < sozlama.yopishRadius && (!engYaqin || d < engYaqin.masofa)) {
        engYaqin = { nuqta: sahna, masofa: d };
      }
    }
  }
  if (engYaqin) {
    return { nuqta: engYaqin.nuqta, tur: "nuqta", info: "Nuqtaga yopishdi" };
  }

  /* 2. Segmentga yopishish */
  let engYaqinSeg: { nuqta: Vec2; masofa: number } | null = null;
  for (const p of pieces) {
    if (p.hidden) continue;
    const a = p.anchors;
    if (a.length < 2) continue;
    const soni = p.closed ? a.length : a.length - 1;
    for (let i = 0; i < soni; i++) {
      const p1 = { x: a[i].x + p.ox, y: a[i].y + p.oy };
      const p2 = { x: a[(i + 1) % a.length].x + p.ox, y: a[(i + 1) % a.length].y + p.oy };
      const d = nuqtaSegmentMasofasi(joriy, p1, p2);
      if (d < sozlama.segmentYopishRadius && (!engYaqinSeg || d < engYaqinSeg.masofa)) {
        /* Proyeksiya nuqtasi */
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const l2 = dx * dx + dy * dy || 1;
        let t = ((joriy.x - p1.x) * dx + (joriy.y - p1.y) * dy) / l2;
        t = Math.max(0, Math.min(1, t));
        engYaqinSeg = {
          nuqta: { x: p1.x + t * dx, y: p1.y + t * dy },
          masofa: d,
        };
      }
    }
  }
  if (engYaqinSeg) {
    return { nuqta: engYaqinSeg.nuqta, tur: "segment", info: "Chekkaga yopishdi" };
  }

  /* 3. Ortogonal / burchak */
  if (bosh && sozlama.ortogonal) {
    const burchakli = burchakSnap(bosh, joriy, sozlama.burchakQadami);
    return {
      nuqta: burchakli,
      tur: "ortogonal",
      info: `${sozlama.burchakQadami}° burchak`,
    };
  }

  /* 4. Aniq uzunlik */
  if (bosh && sozlama.aniqUzunlik > 0) {
    const dx = joriy.x - bosh.x;
    const dy = joriy.y - bosh.y;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      const k = sozlama.aniqUzunlik / len;
      return {
        nuqta: { x: bosh.x + dx * k, y: bosh.y + dy * k },
        tur: "uzunlik",
        info: `${sozlama.aniqUzunlik} mm`,
      };
    }
  }

  /* 5. Grid */
  if (sozlama.grid > 0) {
    return {
      nuqta: {
        x: Math.round(joriy.x / sozlama.grid) * sozlama.grid,
        y: Math.round(joriy.y / sozlama.grid) * sozlama.grid,
      },
      tur: "grid",
    };
  }

  return { nuqta: joriy, tur: "yo'q" };
}

/* ═══════════════════════════ ANIQ O'LCHOV ═══════════════════════════ */

/**
 * Ikki nuqta orasidagi masofa va burchak — o'lchov asbobi va
 * cheklov paneli uchun.
 */
export function olchov(a: Vec2, b: Vec2): { uzunlik: number; burchak: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    uzunlik: Math.hypot(dx, dy),
    burchak: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

/**
 * Segmentni ANIQ uzunlikka keltirish — parametrik tahrir.
 * Yo'nalish saqlanadi, faqat uzunlik o'zgaradi.
 */
export function uzunlikniOrnat(a: Vec2, b: Vec2, aniqUzunlik: number): Vec2 {
  const { uzunlik, burchak } = olchov(a, b);
  if (uzunlik < 1e-6) return b;
  const rad = (burchak * Math.PI) / 180;
  return {
    x: a.x + Math.cos(rad) * aniqUzunlik,
    y: a.y + Math.sin(rad) * aniqUzunlik,
  };
}

/**
 * Nuqtani gorizontal yoki vertikal tekislash (Shift bilan).
 * Qaysi o'qga yaqinroq bo'lsa — o'sha o'qqa yopishadi.
 */
export function tekislash(a: Vec2, b: Vec2): Vec2 {
  const dx = Math.abs(b.x - a.x);
  const dy = Math.abs(b.y - a.y);
  if (dx >= dy) return { x: b.x, y: a.y };   // gorizontal
  return { x: a.x, y: b.y };                 // vertikal
}
