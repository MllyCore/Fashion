/**
 * ATELIER.OS — application state.
 * The server is the source of truth: every action calls the API and stores what it returns.
 */

import { create } from "zustand";
import {
  ApiError,
  factoryApi,
  type AuditEntry,
  type Batch,
  type DesignJob,
  type DesignJobState,
  type PlotterJob,
  type PlotterJobState,
  type Role,
  type Shipment,
  type Stage,
  type User,
} from "../services/factoryApi";

export type { AuditEntry, Batch, DesignJob, DesignJobState, PlotterJob, PlotterJobState, Role, Shipment, Stage, User };

export type ToastKind = "ok" | "warn" | "info";
export interface Toast {
  id: number;
  title: string;
  body?: string;
  kind: ToastKind;
}

export const STAGES: { key: Stage; label: string; hint: string }[] = [
  { key: "yangi", label: "Yangi", hint: "Dizaynerdan qabul qilindi" },
  { key: "pechat", label: "Pechatda", hint: "Bosqich: sit-print / sublimatsiya" },
  { key: "tikuv", label: "Tikuvda", hint: "Bosqich: tikuv liniyasi" },
  { key: "qc", label: "QC Tayyor", hint: "Sifat nazoratidan o'tdi" },
];
export const stageInfo = (key: Stage) => STAGES.find((s) => s.key === key)!;

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  workshop: "Workspace",
  qc: "QC",
  warehouse: "Ombor",
};

/** Admins can do everything; everyone else may only write in their own area. */
export const canWrite = (user: User | null, area: Role) => !!user && (user.role === "admin" || user.role === area);

const message = (err: unknown) => (err instanceof Error ? err.message : "Noma'lum xatolik");
const newestFirst = (batches: Batch[]) => [...batches].sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);

interface FactoryState {
  user: User | null;
  /** True once the session check has finished. */
  ready: boolean;
  loading: boolean;
  /** Key of the action in flight, e.g. "b:12"; null when idle. */
  busy: string | null;
  batches: Batch[];
  shipments: Shipment[];
  designJobs: DesignJob[];
  plotterJobs: PlotterJob[];
  users: User[];
  audit: AuditEntry[];
  toasts: Toast[];
  pushToast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
  bootstrap: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  createBatch: (input: { model: string; color: string; colorHex: string; qty: number }) => Promise<void>;
  advance: (id: number) => Promise<void>;
  moveBack: (id: number) => Promise<void>;
  finishSewing: (id: number) => Promise<void>;
  approve: (id: number) => Promise<void>;
  returnToSewing: (id: number) => Promise<void>;
  addDefect: (id: number, type: string, qty: number) => Promise<void>;
  removeDefect: (id: number, defectId: number) => Promise<void>;
  ship: (id: number, qty: number) => Promise<void>;
  undoShipment: (shipmentId: number) => Promise<void>;
  decideDesignJob: (id: string, state: "tayyor" | "rad", note: string) => Promise<void>;
  startDesignJob: (id: string) => Promise<void>;
  deleteDesignJob: (id: string) => Promise<void>;
  sendToPlotter: (id: string, fileId: number, machine: string) => Promise<void>;
  cancelPlotterJob: (id: number) => Promise<void>;
  retryPlotterJob: (id: number) => Promise<void>;
  loadUsers: () => Promise<void>;
  createUser: (input: { username: string; password: string; role: Role }) => Promise<boolean>;
  updateUser: (id: number, patch: { role?: Role; active?: boolean }) => Promise<void>;
  resetPassword: (id: number, password: string) => Promise<boolean>;
  loadAudit: () => Promise<void>;
  clearDemo: () => Promise<void>;
}

export const useFactoryStore = create<FactoryState>()((set, get) => {
  const notify = (title: string, body?: string, kind: ToastKind = "info") => get().pushToast({ title, body, kind });

  /** Runs one server action: marks it busy, reports failures as a toast, signs out if the session expired. */
  const run = async (key: string, fn: () => Promise<void>) => {
    if (get().busy) return;
    set({ busy: key });
    try {
      await fn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        set({ user: null, batches: [], shipments: [], designJobs: [], plotterJobs: [], users: [], audit: [] });
        notify("Sessiya tugadi", "Qayta kiring", "warn");
      } else {
        notify("Xatolik", message(err), "warn");
      }
    } finally {
      set({ busy: null });
    }
  };

  const replaceBatch = (batch: Batch) => set((s) => ({ batches: s.batches.map((b) => (b.id === batch.id ? batch : b)) }));
  const replaceDesignJob = (job: DesignJob) => set((s) => ({ designJobs: s.designJobs.map((j) => (j.id === job.id ? job : j)) }));
  const batchKey = (id: number) => `b:${id}`;
  const jobKey = (id: string) => `j:${id}`;

  const loadData = async () => {
    set({ loading: true });
    try {
      const [{ batches }, { shipments }, { jobs: designJobs }, { jobs: plotterJobs }] = await Promise.all([
        factoryApi.batches(),
        factoryApi.shipments(),
        factoryApi.designJobs(),
        factoryApi.plotterJobs(),
      ]);
      set({ batches: newestFirst(batches), shipments, designJobs, plotterJobs, loading: false });
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  };

  /** Plotter actions can change the design job's state as well as the queue. */
  const refreshDesignAndPlotter = async () => {
    const [{ jobs: designJobs }, { jobs: plotterJobs }] = await Promise.all([factoryApi.designJobs(), factoryApi.plotterJobs()]);
    set({ designJobs, plotterJobs });
  };

  /** Load the first data set after the session is known; a failure here must not look like a logout. */
  const loadAfterAuth = async () => {
    try {
      await loadData();
    } catch (err) {
      notify("Xatolik", message(err), "warn");
    }
  };

  return {
    user: null,
    ready: false,
    loading: false,
    busy: null,
    batches: [],
    shipments: [],
    designJobs: [],
    plotterJobs: [],
    users: [],
    audit: [],
    toasts: [],

    pushToast: (t) => {
      const id = Date.now() + Math.random();
      set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
      setTimeout(() => get().dismissToast(id), 4200);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    bootstrap: async () => {
      try {
        const me = await factoryApi.me();
        if (!me.user) {
          set({ user: null, ready: true });
          return;
        }
        set({ user: me.user, ready: true });
      } catch {
        set({ user: null, ready: true });
        return;
      }
      await loadAfterAuth();
    },

    login: async (username, password) => {
      const me = await factoryApi.login(username, password);
      set({ user: me.user, ready: true });
      await loadAfterAuth();
    },

    logout: async () => {
      try {
        await factoryApi.logout();
      } finally {
        set({ user: null, batches: [], shipments: [], designJobs: [], plotterJobs: [], users: [], audit: [] });
      }
    },

    changePassword: async (currentPassword, newPassword) => {
      try {
        await factoryApi.changePassword(currentPassword, newPassword);
        notify("Parol o'zgartirildi", undefined, "ok");
        return true;
      } catch (err) {
        notify("Xatolik", message(err), "warn");
        return false;
      }
    },

    createBatch: (input) =>
      run("new", async () => {
        const { batch } = await factoryApi.createBatch(input);
        set((s) => ({ batches: newestFirst([batch, ...s.batches]) }));
        notify(`${batch.code} qo'shildi`, `${batch.model} · ${batch.qty} birlik`, "ok");
      }),

    advance: (id) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.advance(id);
        replaceBatch(batch);
        notify(`${batch.code} → ${stageInfo(batch.stage).label}`, "Keyingi bosqichga o'tkazildi");
      }),

    moveBack: (id) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.moveBack(id);
        replaceBatch(batch);
        notify(`${batch.code} → ${stageInfo(batch.stage).label}`, "Bir bosqich orqaga qaytarildi");
      }),

    finishSewing: (id) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.finishSewing(id);
        replaceBatch(batch);
        notify(`${batch.code} → QC`, "Tikuv yakunlandi, sifat nazoratiga yuborildi");
      }),

    approve: (id) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.approve(id);
        replaceBatch(batch);
        notify(`${batch.code} tasdiqlandi`, "Ombor tayyor mahsulot sifatida qabul qildi", "ok");
      }),

    returnToSewing: (id) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.returnToSewing(id);
        replaceBatch(batch);
        notify(`${batch.code} tikuvga qaytarildi`, "Sifat nazoratidan o'tmadi", "warn");
      }),

    addDefect: (id, type, qty) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.addDefect(id, type, qty);
        replaceBatch(batch);
        notify(`${batch.code}: brak +${qty}`, type, "warn");
      }),

    removeDefect: (id, defectId) =>
      run(batchKey(id), async () => {
        const { batch } = await factoryApi.removeDefect(id, defectId);
        replaceBatch(batch);
        notify(`${batch.code}: brak yozuvi o'chirildi`);
      }),

    ship: (id, qty) =>
      run(batchKey(id), async () => {
        const { batch, shipment } = await factoryApi.ship(id, qty);
        replaceBatch(batch);
        set((s) => ({ shipments: [shipment, ...s.shipments] }));
        notify(`${batch.code}: ${shipment.qty} birlik jo'natildi`, batch.model, "ok");
      }),

    undoShipment: (shipmentId) =>
      run(`s:${shipmentId}`, async () => {
        const { batch } = await factoryApi.undoShipment(shipmentId);
        replaceBatch(batch);
        set((s) => ({ shipments: s.shipments.filter((x) => x.id !== shipmentId) }));
        notify(`${batch.code}: jo'natish bekor qilindi`, "Birliklar omborga qaytarildi");
      }),

    decideDesignJob: (id, state, note) =>
      run(jobKey(id), async () => {
        const { job } = await factoryApi.decideDesignJob(id, state, note);
        replaceDesignJob(job);
        notify(state === "tayyor" ? `${job.designCode} tayyor deb belgilandi` : `${job.designCode} rad etildi`, note || undefined, state === "tayyor" ? "ok" : "warn");
      }),

    startDesignJob: (id) =>
      run(jobKey(id), async () => {
        const { job } = await factoryApi.startDesignJob(id);
        replaceDesignJob(job);
        const { batches } = await factoryApi.batches();
        set({ batches: newestFirst(batches) });
        notify(`${job.designCode} ishlab chiqarishga o'tkazildi`, "Partiya Yangi bosqichida", "ok");
      }),

    deleteDesignJob: (id) =>
      run(jobKey(id), async () => {
        await factoryApi.deleteDesignJob(id);
        set((s) => ({
          designJobs: s.designJobs.filter((j) => j.id !== id),
          plotterJobs: s.plotterJobs.filter((p) => p.designJobId !== id),
        }));
        notify("Topshiriq o'chirildi");
      }),

    sendToPlotter: (id, fileId, machine) =>
      run(jobKey(id), async () => {
        const { job } = await factoryApi.queueForPlotter(id, fileId, machine);
        replaceDesignJob(job);
        const { jobs } = await factoryApi.plotterJobs();
        set({ plotterJobs: jobs });
        notify(`${job.designCode}: kesish fayli plotter navbatiga qo'shildi`, undefined, "ok");
      }),

    cancelPlotterJob: (id) =>
      run(`p:${id}`, async () => {
        await factoryApi.cancelPlotterJob(id);
        await refreshDesignAndPlotter();
        notify("Kesish ishi bekor qilindi");
      }),

    retryPlotterJob: (id) =>
      run(`p:${id}`, async () => {
        await factoryApi.retryPlotterJob(id);
        await refreshDesignAndPlotter();
        notify("Kesish ishi qayta navbatga qo'shildi");
      }),

    loadUsers: () =>
      run("users", async () => {
        const { users } = await factoryApi.users();
        set({ users });
      }),

    createUser: async (input) => {
      try {
        const { user } = await factoryApi.createUser(input);
        set((s) => ({ users: [...s.users, user] }));
        notify(`${user.username} qo'shildi`, ROLE_LABEL[user.role], "ok");
        return true;
      } catch (err) {
        notify("Xatolik", message(err), "warn");
        return false;
      }
    },

    updateUser: (id, patch) =>
      run(`u:${id}`, async () => {
        const { user } = await factoryApi.updateUser(id, patch);
        set((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...user } : u)) }));
        notify(`${user.username} yangilandi`, undefined, "ok");
      }),

    resetPassword: async (id, password) => {
      try {
        await factoryApi.resetPassword(id, password);
        notify("Parol tiklandi", undefined, "ok");
        return true;
      } catch (err) {
        notify("Xatolik", message(err), "warn");
        return false;
      }
    },

    loadAudit: () =>
      run("audit", async () => {
        const { audit } = await factoryApi.audit();
        set({ audit });
      }),

    clearDemo: () =>
      run("demo", async () => {
        const { deleted } = await factoryApi.clearDemo();
        set((s) => ({
          batches: s.batches.filter((b) => b.origin !== "seed"),
          shipments: s.shipments.filter((sh) => !s.batches.some((b) => b.id === sh.batchId && b.origin === "seed")),
        }));
        notify("Demo ma'lumotlar o'chirildi", `${deleted} ta partiya`, "ok");
      }),
  };
});
