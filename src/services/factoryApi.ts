/**
 * ATELIER.OS — API client.
 * Talks to the backend under /api. The session lives in an HttpOnly cookie,
 * so nothing secret is kept in the browser; only the CSRF token is held in memory.
 */

export type Role = "admin" | "workshop" | "qc" | "warehouse";
export type Stage = "yangi" | "pechat" | "tikuv" | "qc";

export interface Defect {
  id: number;
  type: string;
  qty: number;
  at: number;
}

export interface Batch {
  id: number;
  code: string;
  model: string;
  color: string;
  colorHex: string;
  qty: number;
  sizes: Record<string, number>;
  stage: Stage;
  readyForQC: boolean;
  exported: number;
  origin: string;
  createdAt: number;
  defects: Defect[];
}

export interface Shipment {
  id: number;
  batchId: number;
  code: string;
  model: string;
  qty: number;
  at: number;
}

export interface User {
  id: number;
  username: string;
  role: Role;
  active: boolean;
  createdAt?: number;
  lastLoginAt?: number | null;
}

export interface AuditEntry {
  id: number;
  userId: number | null;
  username: string | null;
  action: string;
  entity: string | null;
  entityId: number | null;
  details: Record<string, unknown> | null;
  ip: string | null;
  at: number;
}

export type DesignJobState = "yangi" | "tayyor" | "rad" | "kesishda" | "bajarildi";
export type PlotterJobState = "navbatda" | "yuborildi" | "xato" | "bekor";
export type DesignFileKind = "job" | "preview" | "cut" | "source" | "thumbnail";

export interface DesignJobFile {
  id: number;
  kind: DesignFileKind;
  name: string;
  size: number;
}

/** A finished design package sent by the design side. */
export interface DesignJob {
  id: string;
  designCode: string;
  name: string;
  version: number;
  designer: string;
  garmentType: string;
  sizes: Record<string, number>;
  fabric: { type: string; colorName: string; colorHex: string; widthCm: number };
  consumption: { metersPerUnit: number; wastePercent: number };
  marker: { ratio: string; lengthMeters: number };
  notes: string;
  state: DesignJobState;
  decisionNote: string;
  decidedBy: string | null;
  decidedAt: number | null;
  batchId: number | null;
  createdAt: number;
  files: DesignJobFile[];
}

export interface PlotterJob {
  id: number;
  designJobId: string;
  designCode: string;
  name: string;
  version: number;
  file: { id: number; name: string; size: number; sha256: string };
  state: PlotterJobState;
  machine: string;
  note: string;
  requestedBy: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Me {
  user: User | null;
  csrfToken: string | null;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let csrfToken: string | null = null;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrfToken && method !== "GET") headers["X-CSRF-Token"] = csrfToken;

  const res = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? `Server xatosi (${res.status})`);
  return data as T;
}

const keepSession = (me: Me) => {
  csrfToken = me.csrfToken;
  return me;
};

export const factoryApi = {
  me: () => request<Me>("GET", "/auth/me").then(keepSession),
  login: (username: string, password: string) => request<Me>("POST", "/auth/login", { username, password }).then(keepSession),
  logout: () => request<void>("POST", "/auth/logout"),
  changePassword: (currentPassword: string, newPassword: string) => request<void>("POST", "/auth/password", { currentPassword, newPassword }),

  batches: () => request<{ batches: Batch[] }>("GET", "/batches"),
  createBatch: (input: { model: string; color: string; colorHex: string; qty: number }) => request<{ batch: Batch }>("POST", "/batches", input),
  advance: (id: number) => request<{ batch: Batch }>("POST", `/batches/${id}/advance`),
  moveBack: (id: number) => request<{ batch: Batch }>("POST", `/batches/${id}/move-back`),
  finishSewing: (id: number) => request<{ batch: Batch }>("POST", `/batches/${id}/finish-sewing`),

  approve: (id: number) => request<{ batch: Batch }>("POST", `/batches/${id}/approve`),
  returnToSewing: (id: number) => request<{ batch: Batch }>("POST", `/batches/${id}/return`),
  addDefect: (id: number, type: string, qty: number) => request<{ batch: Batch }>("POST", `/batches/${id}/defects`, { type, qty }),
  removeDefect: (id: number, defectId: number) => request<{ batch: Batch }>("DELETE", `/batches/${id}/defects/${defectId}`),

  shipments: () => request<{ shipments: Shipment[] }>("GET", "/shipments"),
  ship: (id: number, qty: number) => request<{ batch: Batch; shipment: Shipment }>("POST", `/batches/${id}/shipments`, { qty }),
  undoShipment: (shipmentId: number) => request<{ batch: Batch }>("DELETE", `/shipments/${shipmentId}`),

  users: () => request<{ users: User[] }>("GET", "/users"),
  createUser: (input: { username: string; password: string; role: Role }) => request<{ user: User }>("POST", "/users", input),
  updateUser: (id: number, patch: { role?: Role; active?: boolean }) => request<{ user: User }>("PATCH", `/users/${id}`, patch),
  resetPassword: (id: number, password: string) => request<void>("POST", `/users/${id}/password`, { password }),

  audit: () => request<{ audit: AuditEntry[] }>("GET", "/audit"),
  clearDemo: () => request<{ deleted: number }>("POST", "/admin/clear-demo"),

  designJobs: () => request<{ jobs: DesignJob[] }>("GET", "/design-jobs"),
  decideDesignJob: (id: string, state: "tayyor" | "rad", note: string) => request<{ job: DesignJob }>("POST", `/design-jobs/${id}/decision`, { state, note }),
  startDesignJob: (id: string) => request<{ job: DesignJob; batchId: number }>("POST", `/design-jobs/${id}/start`),
  deleteDesignJob: (id: string) => request<void>("DELETE", `/design-jobs/${id}`),
  queueForPlotter: (id: string, fileId: number, machine: string) =>
    request<{ job: DesignJob; plotterJobId: number }>("POST", `/design-jobs/${id}/plotter`, { fileId, machine }),
  designFileUrl: (jobId: string, fileId: number) => `/api/design-jobs/${jobId}/files/${fileId}`,

  plotterJobs: () => request<{ jobs: PlotterJob[] }>("GET", "/plotter-jobs"),
  cancelPlotterJob: (id: number) => request<{ ok: true }>("POST", `/plotter-jobs/${id}/cancel`),
  retryPlotterJob: (id: number) => request<{ ok: true }>("POST", `/plotter-jobs/${id}/retry`),
};
