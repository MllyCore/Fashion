import { create } from "zustand";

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

const initialBatches: Batch[] = [
  seed("TX-2411", "Oq ko‘ylak Oxford", "Oq", "#f1f5f9", 480, "qc", 5280, [["Chok nuqsoni", 6]], 300),
  seed("TX-2412", "Ko‘k futbolka Pima", "To‘q dengiz", "#0f4c5c", 720, "tikuv", 3960, [["Print xatosi", 11]], 100),
  seed("TX-2413", "Amber ko‘ylak-to‘n", "Amber", "#d97706", 360, "pechat", 2640),
  seed("TX-2414", "Kulrang futbolka Heavy", "Kulrang", "#94a3b8", 900, "pechat", 1800, [["Mato teshigi", 4]]),
  seed("TX-2415", "Oq ko‘ylak Oxford", "Oq", "#f1f5f9", 540, "yangi", 420),
  seed("TX-2416", "To‘q dengiz futbolka", "To‘q dengiz", "#16697a", 600, "yangi", 150),
];

interface State {
  sector: number;
  batches: Batch[];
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
  logDefect: (batchId: string, type: string, qty: number) => void;
  doExport: (id: string, n: number) => void;
}

export const useAppStore = create<State>((set, get) => ({
  sector: 0,
  batches: initialBatches,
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
    const order: Stage[] = ["yangi", "pechat", "tikuv", "qc"];
    set((s) => ({
      batches: s.batches.map((b) =>
        b.id === id ? { ...b, stage: order[Math.min(order.indexOf(b.stage) + 1, 3)] } : b
      ),
    }));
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
  doExport: (id, n) => {
    set((s) => ({
      batches: s.batches.map((b) => {
        if (b.id !== id) return b;
        const brak = b.defects.reduce((a, d) => a + d.qty, 0);
        const avail = Math.max(0, b.qty - brak - b.exported);
        return { ...b, exported: b.exported + Math.min(n, avail) };
      }),
    }));
  },
}));

/* ——— Derivatsiya: barcha KPI shu yerda hisoblanadi ——— */
export const defectTotal = (b: Batch) => b.defects.reduce((a, d) => a + d.qty, 0);
export const goodOf = (b: Batch) => Math.max(0, b.qty - defectTotal(b) - b.exported);

export function kpi(batches: Batch[]) {
  const made = batches.reduce((a, b) => a + b.qty, 0);
  const brak = batches.reduce((a, b) => a + defectTotal(b), 0);
  const exp = batches.reduce((a, b) => a + b.exported, 0);
  return { made, brak, exp, stock: Math.max(0, made - brak - exp) };
}

export const stageCount = (batches: Batch[], st: Stage) => batches.filter((b) => b.stage === st).length;
export const CERT_XP = 300;
