import { create } from "zustand";
import { persist, type PersistStorage } from "zustand/middleware";
import { fmtNum } from "../utils/format";

export type Stage = "yangi" | "pechat" | "tikuv" | "qc";

export const STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: "yangi", label: "Yangi", hint: "3D Studiyadan qabul qilindi" },
  { key: "pechat", label: "Pechatda", hint: "Bosqich: sit-print / sublimatsiya" },
  { key: "tikuv", label: "Tikuvda", hint: "Bosqich: tikuv liniyasi" },
  { key: "qc", label: "QC Tayyor", hint: "Sifat nazoratidan o‘tdi" },
];

export interface Defect {
  id: string;
  batchId: string;
  type: string;
  qty: number;
  at: number;
}

export interface Batch {
  id: string;
  code: string;
  model: string;
  color: string;
  colorHex: string;
  qty: number;
  sizes: Record<string, number>;
  stage: Stage;
  createdAt: number;
  defects: Defect[];
  exported: number;
  origin: "studio" | "seed";
  patternData?: any; // Vector pattern metadata
  readyForQC?: boolean; // tikuv yakunlangan, QC navbatida kutmoqda
}

export interface Shipment {
  id: string;
  batchId: string;
  code: string;
  model: string;
  qty: number;
  at: number;
}

export interface Toast {
  id: string;
  title: string;
  body?: string;
  kind: "ok" | "warn" | "info";
}

const uid = () => Math.random().toString(36).slice(2, 9);

const seed = (
  code: string,
  model: string,
  color: string,
  colorHex: string,
  qty: number,
  stage: Stage,
  mins: number,
  defects: [string, number][] = [],
  exported = 0
): Batch => ({
  id: uid(),
  code,
  model,
  color,
  colorHex,
  qty,
  sizes: { S: Math.round(qty * 0.14), M: Math.round(qty * 0.28), L: Math.round(qty * 0.3), XL: Math.round(qtx(qty)), XXL: Math.round(qty * 0.1) },
  stage,
  createdAt: Date.now() - mins * 60000,
  defects: defects.map(([type, dqty]) => ({ id: uid(), batchId: code, type, qty: dqty, at: Date.now() - mins * 30000 })),
  exported,
  origin: "seed",
});

function qtx(qty: number) {
  return qty * 0.18;
}

/** Boshlang'ich (demo) ma'lumotlar: har safar yangi id va joriy vaqt bilan yaratiladi */
function demoData() {
  const batches: Batch[] = [
    seed("TX-2411", "Oq ko‘ylak Oxford", "Oq", "#f1f5f9", 480, "qc", 5280, [["Chok nuqsoni", 6]], 300),
    seed("TX-2412", "Ko‘k futbolka Pima", "To‘q dengiz", "#0f4c5c", 720, "tikuv", 3960, [["Print xatosi", 11]], 100),
    seed("TX-2413", "Amber ko‘ylak-to‘n", "Amber", "#d97706", 360, "pechat", 2640),
    seed("TX-2414", "Kulrang futbolka Heavy", "Kulrang", "#94a3b8", 900, "pechat", 1800, [["Mato teshigi", 4]]),
    seed("TX-2415", "Oq ko‘ylak Oxford", "Oq", "#f1f5f9", 540, "yangi", 420),
    seed("TX-2416", "To‘q dengiz futbolka", "To‘q dengiz", "#16697a", 600, "yangi", 150),
    { ...seed("TX-2417", "Qora futbolka Heavy", "Qora", "#111827", 640, "tikuv", 35), readyForQC: true },
  ];
  const shipments: Shipment[] = batches
    .filter((b) => b.exported > 0)
    .map((b) => ({ id: uid(), batchId: b.id, code: b.code, model: b.model, qty: b.exported, at: b.createdAt + 3600000 }));
  return { batches, shipments };
}

interface State {
  sector: number;
  batches: Batch[];
  shipments: Shipment[];
  xp: number;
  doneQuizzes: string[];
  toasts: Toast[];
  setSector: (i: number) => void;
  pushToast: (t: Omit<Toast, "id">) => void;
  dropToast: (id: string) => void;
  addXp: (n: number, reason: string) => void;
  completeQuiz: (id: string, xp: number) => void;
  addBatch: (b: Pick<Batch, "code" | "model" | "color" | "colorHex" | "qty" | "sizes">) => Batch;
  advance: (id: string) => void;
  moveBack: (id: string) => void;
  finishSewing: (id: string) => void;
  approveBatch: (id: string) => void;
  returnToSewing: (id: string) => void;
  logDefect: (batchId: string, type: string, qty: number) => void;
  removeDefect: (batchId: string, defectId: string) => void;
  doExport: (id: string, n: number) => void;
  undoShipment: (shipmentId: string) => void;
  resetDemo: () => void;
}

/* ——— Saqlash: brauzer xotirasi (localStorage) ———
   Xotira bloklangan yoki to'lgan bo'lsa xatolik chiqarmaydi: o'zgarishlar
   shunchaki joriy sessiyada qoladi. */
type Saved = Pick<State, "batches" | "shipments" | "xp" | "doneQuizzes" | "sector">;

const factoryStorage: PersistStorage<Saved> = {
  getItem: (name) => {
    try {
      const raw = window.localStorage.getItem(name);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && Array.isArray(parsed.state?.batches) ? parsed : null;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, JSON.stringify(value));
    } catch {
      /* kvota to'lgan yoki bloklangan */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* bloklangan */
    }
  },
};

const demo = demoData();

export const useAppStore = create<State>()(
  persist(
    (set, get) => ({
      sector: 0,
      batches: demo.batches,
      shipments: demo.shipments,
      xp: 180,
      doneQuizzes: [],
      toasts: [],
      setSector: (i) => set({ sector: i }),
      pushToast: (t) => {
        const id = uid();
        set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
        setTimeout(() => get().dropToast(id), 4200);
      },
      dropToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
      addXp: (n, reason) => {
        set((s) => ({ xp: s.xp + n }));
        get().pushToast({ title: `+${n} XP`, body: reason, kind: "ok" });
      },
      completeQuiz: (id, xp) => {
        if (get().doneQuizzes.includes(id)) return;
        set((s) => ({ doneQuizzes: [...s.doneQuizzes, id], xp: s.xp + xp }));
        get().pushToast({ title: `+${xp} XP`, body: "Modul testi to‘g‘ri yakunlandi", kind: "ok" });
      },
      addBatch: (b) => {
        const batch: Batch = {
          ...b,
          id: uid(),
          stage: "yangi",
          createdAt: Date.now(),
          defects: [],
          exported: 0,
          origin: "studio",
        };
        set((s) => ({ batches: [batch, ...s.batches] }));
        return batch;
      },
      advance: (id) => {
        set((s) => ({
          batches: s.batches.map((b) => {
            if (b.id !== id) return b;
            const next: Stage | undefined = b.stage === "yangi" ? "pechat" : b.stage === "pechat" ? "tikuv" : undefined;
            return next ? { ...b, stage: next } : b;
          }),
        }));
      },
      moveBack: (id) => {
        set((s) => ({
          batches: s.batches.map((b) => {
            if (b.id !== id || b.readyForQC) return b;
            const prev: Stage | undefined = b.stage === "pechat" ? "yangi" : b.stage === "tikuv" ? "pechat" : undefined;
            return prev ? { ...b, stage: prev } : b;
          }),
        }));
      },
      finishSewing: (id) => {
        set((s) => ({
          batches: s.batches.map((b) => (b.id === id ? { ...b, readyForQC: true } : b)),
        }));
        const b = get().batches.find((x) => x.id === id);
        if (b) get().pushToast({ title: `${b.code} → QC`, body: "Tikuv yakunlandi, sifat nazoratiga yuborildi", kind: "info" });
      },
      approveBatch: (id) => {
        set((s) => ({
          batches: s.batches.map((b) => (b.id === id ? { ...b, stage: "qc", readyForQC: false } : b)),
        }));
        const b = get().batches.find((x) => x.id === id);
        if (b) get().pushToast({ title: `${b.code} tasdiqlandi`, body: "Ombor tayyor mahsulot sifatida qabul qildi", kind: "ok" });
      },
      returnToSewing: (id) => {
        set((s) => ({
          batches: s.batches.map((b) => (b.id === id ? { ...b, stage: "tikuv", readyForQC: false } : b)),
        }));
        const b = get().batches.find((x) => x.id === id);
        if (b) get().pushToast({ title: `${b.code} tikuvga qaytarildi`, body: "Sifat nazoratidan o'tmadi", kind: "warn" });
      },
      logDefect: (batchId, type, qty) => {
        set((s) => ({
          batches: s.batches.map((b) =>
            b.id === batchId
              ? { ...b, defects: [...b.defects, { id: uid(), batchId, type, qty, at: Date.now() }] }
              : b
          ),
        }));
      },
      removeDefect: (batchId, defectId) => {
        set((s) => ({
          batches: s.batches.map((b) =>
            b.id === batchId ? { ...b, defects: b.defects.filter((d) => d.id !== defectId) } : b
          ),
        }));
      },
      doExport: (id, n) => {
        const b = get().batches.find((x) => x.id === id);
        if (!b) return;
        const amount = Math.max(0, Math.min(Math.round(n) || 0, goodOf(b)));
        if (!amount) return;
        set((s) => ({
          batches: s.batches.map((x) => (x.id === id ? { ...x, exported: x.exported + amount } : x)),
          shipments: [{ id: uid(), batchId: id, code: b.code, model: b.model, qty: amount, at: Date.now() }, ...s.shipments],
        }));
      },
      undoShipment: (shipmentId) => {
        const sh = get().shipments.find((x) => x.id === shipmentId);
        if (!sh) return;
        set((s) => ({
          batches: s.batches.map((b) =>
            b.id === sh.batchId ? { ...b, exported: Math.max(0, b.exported - sh.qty) } : b
          ),
          shipments: s.shipments.filter((x) => x.id !== shipmentId),
        }));
        get().pushToast({ title: `${sh.code}: jo'natish bekor qilindi`, body: `${fmtNum(sh.qty)} birlik omborga qaytarildi`, kind: "info" });
      },
      resetDemo: () => {
        const d = demoData();
        set({ batches: d.batches, shipments: d.shipments, xp: 180, doneQuizzes: [], toasts: [] });
        get().pushToast({ title: "Boshlang'ich ma'lumotlar tiklandi", body: "Barcha partiyalar demo holatga qaytdi", kind: "info" });
      },
    }),
    {
      name: "texflow-factory",
      version: 1,
      storage: factoryStorage,
      partialize: (s) => ({
        batches: s.batches,
        shipments: s.shipments,
        xp: s.xp,
        doneQuizzes: s.doneQuizzes,
        sector: s.sector,
      }),
    }
  )
);

/* ——— Derivatsiya: barcha KPI shu yerda hisoblanadi ——— */
export const defectTotal = (b: Batch) => b.defects.reduce((a, d) => a + d.qty, 0);
export const goodOf = (b: Batch) => Math.max(0, b.qty - defectTotal(b) - b.exported);

/** Ombordagi tayyor qoldiq: faqat QC dan o'tgan partiyalar hisobga olinadi */
export const readyStock = (batches: Batch[]) =>
  batches.reduce((a, b) => (b.stage === "qc" ? a + goodOf(b) : a), 0);

export function kpi(batches: Batch[]) {
  const made = batches.reduce((a, b) => a + b.qty, 0);
  const brak = batches.reduce((a, b) => a + defectTotal(b), 0);
  const exp = batches.reduce((a, b) => a + b.exported, 0);
  return { made, brak, exp, stock: Math.max(0, made - brak - exp) };
}

export const stageCount = (batches: Batch[], st: Stage) => batches.filter((b) => b.stage === st).length;
export const CERT_XP = 300;

/** Qidiruv: partiya kodi, model yoki rang bo'yicha (bo'sh qidiruv — hammasi) */
export const matchesBatch = (b: Pick<Batch, "code" | "model"> & { color?: string }, q: string) => {
  const s = q.trim().toLowerCase();
  return !s || b.code.toLowerCase().includes(s) || b.model.toLowerCase().includes(s) || (b.color ?? "").toLowerCase().includes(s);
};
