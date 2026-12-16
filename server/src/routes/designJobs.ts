/* Design jobs and plotter jobs. Signed-in users manage them; the plotter bridge reads them with an API key. */

import { Router, type Response } from "express";
import { z } from "zod";
import { apiKeyAuth } from "../apiKeys.js";
import { type Db } from "../db.js";
import { audit, requireRole } from "../http.js";
import { type FileStore, extensionOf, mimeFor, safeFileName } from "../storage.js";

export type DesignJobState = "yangi" | "tayyor" | "rad" | "kesishda" | "bajarildi";
export type PlotterJobState = "navbatda" | "yuborildi" | "xato" | "bekor";

interface DesignJobRow {
  id: string;
  design_code: string;
  name: string;
  version: number;
  designer: string;
  garment_type: string;
  sizes_json: string;
  fabric_json: string;
  consumption_json: string;
  marker_json: string;
  notes: string;
  state: DesignJobState;
  decision_note: string;
  decided_by_name: string | null;
  decided_at: number | null;
  batch_id: number | null;
  created_at: number;
  updated_at: number;
}

interface JobFileRow {
  id: number;
  job_id: string;
  kind: string;
  original_name: string;
  stored_name: string;
  size: number;
  sha256: string;
}

interface PlotterRow {
  id: number;
  design_job_id: string;
  file_id: number;
  state: PlotterJobState;
  machine: string;
  note: string;
  created_at: number;
  updated_at: number;
  requested_by_name: string | null;
  design_code: string;
  name: string;
  version: number;
  file_name: string;
  file_size: number;
  file_sha256: string;
}

const JOB_SELECT = `
  SELECT j.*, u.username AS decided_by_name
  FROM design_jobs j LEFT JOIN users u ON u.id = j.decided_by`;

const PLOTTER_SELECT = `
  SELECT p.id, p.design_job_id, p.file_id, p.state, p.machine, p.note, p.created_at, p.updated_at,
         u.username AS requested_by_name, j.design_code, j.name, j.version,
         f.original_name AS file_name, f.size AS file_size, f.sha256 AS file_sha256
  FROM plotter_jobs p
  JOIN design_jobs j ON j.id = p.design_job_id
  JOIN design_job_files f ON f.id = p.file_id
  LEFT JOIN users u ON u.id = p.requested_by`;

const toJob = (row: DesignJobRow, files: JobFileRow[]) => ({
  id: row.id,
  designCode: row.design_code,
  name: row.name,
  version: row.version,
  designer: row.designer,
  garmentType: row.garment_type,
  sizes: JSON.parse(row.sizes_json) as Record<string, number>,
  fabric: JSON.parse(row.fabric_json) as { type: string; colorName: string; colorHex: string; widthCm: number },
  consumption: JSON.parse(row.consumption_json) as { metersPerUnit: number; wastePercent: number },
  marker: JSON.parse(row.marker_json) as { ratio: string; lengthMeters: number },
  notes: row.notes,
  state: row.state,
  decisionNote: row.decision_note,
  decidedBy: row.decided_by_name,
  decidedAt: row.decided_at,
  batchId: row.batch_id,
  createdAt: row.created_at,
  files: files.map((f) => ({ id: f.id, kind: f.kind, name: f.original_name, size: f.size })),
});

const toPlotterJob = (row: PlotterRow) => ({
  id: row.id,
  designJobId: row.design_job_id,
  designCode: row.design_code,
  name: row.name,
  version: row.version,
  file: { id: row.file_id, name: row.file_name, size: row.file_size, sha256: row.file_sha256 },
  state: row.state,
  machine: row.machine,
  note: row.note,
  requestedBy: row.requested_by_name,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const idParam = z.coerce.number().int().positive();
const notFound = (res: Response) => {
  res.status(404).json({ error: "Topilmadi" });
};

async function sendStoredFile(res: Response, store: FileStore, file: { original_name: string; stored_name: string; size: number }, inline: boolean) {
  if (!(await store.exists(file.stored_name))) {
    res.status(404).json({ error: "Fayl topilmadi" });
    return;
  }
  const name = safeFileName(file.original_name);
  res.setHeader("Content-Type", mimeFor(name));
  res.setHeader("Content-Disposition", `${inline ? "inline" : "attachment"}; filename="${name}"`);
  res.setHeader("Content-Length", String(file.size));
  // An SVG is a document: neutralize anything it might contain. Everything else is only downloaded or rendered as data.
  if (extensionOf(name) === ".svg") res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  res.setHeader("Cache-Control", "private, max-age=300");
  try {
    const stream = await store.open(file.stored_name);
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch {
    if (!res.headersSent) res.status(404).json({ error: "Fayl topilmadi" });
  }
}

/** "kesishda" while a cut is waiting or has failed, "bajarildi" once every cut was sent, back to "tayyor" if all were cancelled. */
async function refreshDesignJobState(db: Db, designJobId: string) {
  const rows = await db.all<{ state: PlotterJobState }>("SELECT state FROM plotter_jobs WHERE design_job_id = ?", designJobId);
  const state: DesignJobState = rows.some((p) => p.state === "navbatda" || p.state === "xato")
    ? "kesishda"
    : rows.some((p) => p.state === "yuborildi")
      ? "bajarildi"
      : "tayyor";
  await db.run("UPDATE design_jobs SET state = ?, updated_at = ? WHERE id = ? AND state IN ('tayyor', 'kesishda', 'bajarildi')", state, Date.now(), designJobId);
}

/* ——— Signed-in users ——— */

export function designJobsRouter(db: Db, store: FileStore) {
  const r = Router();
  const filesOf = (jobId: string) => db.all<JobFileRow>("SELECT * FROM design_job_files WHERE job_id = ? ORDER BY id", jobId);
  const loadJob = async (id: string) => {
    const row = await db.get<DesignJobRow>(`${JOB_SELECT} WHERE j.id = ?`, id);
    return row ? toJob(row, await filesOf(id)) : null;
  };

  r.get("/", async (_req, res) => {
    const rows = await db.all<DesignJobRow>(`${JOB_SELECT} ORDER BY j.created_at DESC, j.rowid DESC LIMIT 500`);
    const files = await db.all<JobFileRow>("SELECT * FROM design_job_files ORDER BY id");
    const byJob = new Map<string, JobFileRow[]>();
    for (const file of files) {
      const list = byJob.get(file.job_id);
      if (list) list.push(file);
      else byJob.set(file.job_id, [file]);
    }
    res.json({ jobs: rows.map((row) => toJob(row, byJob.get(row.id) ?? [])) });
  });

  r.get("/:id", async (req, res) => {
    const job = await loadJob(req.params.id);
    if (!job) return notFound(res);
    res.json({ job });
  });

  r.get("/:id/files/:fileId", async (req, res) => {
    const file = await db.get<{ original_name: string; stored_name: string; size: number; kind: string }>(
      "SELECT original_name, stored_name, size, kind FROM design_job_files WHERE id = ? AND job_id = ?",
      idParam.parse(req.params.fileId),
      req.params.id,
    );
    if (!file) return notFound(res);
    await sendStoredFile(res, store, file, file.kind === "preview" || file.kind === "thumbnail");
  });

  /* Readiness: the worker marks a job ready to produce, or not ready with a reason. */
  const decisionSchema = z
    .object({
      state: z.enum(["tayyor", "rad"]),
      note: z.string().trim().max(500).default(""),
    })
    .strict();

  r.post("/:id/decision", requireRole("workshop", "qc"), async (req, res) => {
    const body = decisionSchema.parse(req.body);
    if (body.state === "rad" && !body.note) {
      res.status(400).json({ error: "Rad etish sababini yozing" });
      return;
    }
    const job = await loadJob(req.params.id);
    if (!job) return notFound(res);
    if (job.batchId || job.state === "kesishda" || job.state === "bajarildi") {
      res.status(409).json({ error: "Bu topshiriqni endi o'zgartirib bo'lmaydi" });
      return;
    }
    const now = Date.now();
    await db.run(
      "UPDATE design_jobs SET state = ?, decision_note = ?, decided_by = ?, decided_at = ?, updated_at = ? WHERE id = ?",
      body.state,
      body.note,
      req.user!.id,
      now,
      now,
      job.id,
    );
    await audit(db, req, "design_job.decision", "design_job", undefined, { id: job.id, state: body.state, note: body.note });
    res.json({ job: await loadJob(job.id) });
  });

  /* A ready job becomes a production batch in the Workspace. */
  r.post("/:id/start", requireRole("workshop"), async (req, res) => {
    const job = await loadJob(req.params.id);
    if (!job) return notFound(res);
    if (job.state !== "tayyor") {
      res.status(409).json({ error: "Faqat tayyor deb belgilangan topshiriq ishlab chiqarishga o'tadi" });
      return;
    }
    if (job.batchId) {
      res.status(409).json({ error: "Bu topshiriq allaqachon ishlab chiqarishga o'tkazilgan" });
      return;
    }
    const now = Date.now();
    const batchId = await db.transaction(async (tx) => {
      const used = await tx.get<{ c: number }>("SELECT COUNT(*) AS c FROM batches WHERE code LIKE ?", `${job.designCode}-%`);
      const qty = Object.values(job.sizes).reduce((sum, n) => sum + n, 0);
      const result = await tx.run(
        `
          INSERT INTO batches (code, model, color, color_hex, qty, sizes_json, stage, ready_for_qc, exported, origin, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'yangi', 0, 0, 'design', ?, ?)`,
        `${job.designCode}-${(used?.c ?? 0) + 1}`,
        job.name,
        job.fabric.colorName,
        job.fabric.colorHex,
        qty,
        JSON.stringify(job.sizes),
        now,
        now,
      );
      const id = Number(result.lastInsertRowid);
      await tx.run("UPDATE design_jobs SET batch_id = ?, updated_at = ? WHERE id = ?", id, now, job.id);
      return id;
    });
    await audit(db, req, "design_job.start_production", "design_job", undefined, { id: job.id, batchId });
    res.status(201).json({ job: await loadJob(job.id), batchId });
  });

  /* Admins can remove a job, for example a test upload. Its files and queue entries go with it. */
  r.delete("/:id", requireRole("admin"), async (req, res) => {
    const job = await loadJob(req.params.id);
    if (!job) return notFound(res);
    const files = await filesOf(job.id);
    await db.run("DELETE FROM design_jobs WHERE id = ?", job.id);
    for (const file of files) await store.remove(file.stored_name).catch(() => {});
    await audit(db, req, "design_job.delete", "design_job", undefined, { id: job.id, designCode: job.designCode, version: job.version });
    res.status(204).end();
  });

  /* Queue one of the job's cut files for the plotter. */
  const plotterSchema = z
    .object({
      fileId: z.number().int().positive(),
      machine: z.string().trim().max(80).default(""),
      note: z.string().trim().max(300).default(""),
    })
    .strict();

  r.post("/:id/plotter", requireRole("workshop"), async (req, res) => {
    const body = plotterSchema.parse(req.body);
    const job = await loadJob(req.params.id);
    if (!job) return notFound(res);
    // A job may have several markers, and a marker may need cutting again.
    if (job.state !== "tayyor" && job.state !== "kesishda" && job.state !== "bajarildi") {
      res.status(409).json({ error: "Faqat tayyor topshiriq plotterga yuboriladi" });
      return;
    }
    const file = await db.get("SELECT id FROM design_job_files WHERE id = ? AND job_id = ? AND kind = 'cut'", body.fileId, job.id);
    if (!file) {
      res.status(404).json({ error: "Kesish fayli topilmadi" });
      return;
    }
    const now = Date.now();
    const plotterJobId = await db.transaction(async (tx) => {
      const result = await tx.run(
        `
          INSERT INTO plotter_jobs (design_job_id, file_id, state, requested_by, machine, note, created_at, updated_at)
          VALUES (?, ?, 'navbatda', ?, ?, ?, ?, ?)`,
        job.id,
        body.fileId,
        req.user!.id,
        body.machine,
        body.note,
        now,
        now,
      );
      await tx.run("UPDATE design_jobs SET state = 'kesishda', updated_at = ? WHERE id = ?", now, job.id);
      return Number(result.lastInsertRowid);
    });
    await audit(db, req, "plotter_job.create", "plotter_job", plotterJobId, { designJobId: job.id, fileId: body.fileId });
    res.status(201).json({ job: await loadJob(job.id), plotterJobId });
  });

  return r;
}

export function plotterJobsRouter(db: Db) {
  const r = Router();

  r.get("/", async (_req, res) => {
    const rows = await db.all<PlotterRow>(`${PLOTTER_SELECT} ORDER BY p.id DESC LIMIT 200`);
    res.json({ jobs: rows.map(toPlotterJob) });
  });

  const move = async (req: { params: { id: string } }, res: Response, from: PlotterJobState[], to: PlotterJobState) => {
    const id = idParam.parse(req.params.id);
    const row = await db.get<{ id: number; design_job_id: string; state: PlotterJobState }>(
      "SELECT id, design_job_id, state FROM plotter_jobs WHERE id = ?",
      id,
    );
    if (!row) return notFound(res);
    if (!from.includes(row.state)) {
      res.status(409).json({ error: "Bu amal hozir mumkin emas" });
      return;
    }
    await db.run("UPDATE plotter_jobs SET state = ?, updated_at = ? WHERE id = ?", to, Date.now(), id);
    await refreshDesignJobState(db, row.design_job_id);
    res.json({ ok: true });
  };

  r.post("/:id/cancel", requireRole("workshop"), (req, res) => move(req, res, ["navbatda"], "bekor"));
  r.post("/:id/retry", requireRole("workshop"), (req, res) => move(req, res, ["xato", "bekor"], "navbatda"));

  return r;
}

/* ——— Plotter bridge (machine-to-machine, X-API-Key with the plotter scope) ——— */

export function plotterBridgeRouter(db: Db, store: FileStore) {
  const r = Router();
  r.use(apiKeyAuth(db, "plotter"));

  r.get("/jobs", async (req, res) => {
    const state = req.query.state === undefined ? "navbatda" : String(req.query.state);
    if (!["navbatda", "yuborildi", "xato", "bekor"].includes(state)) {
      res.status(400).json({ error: "state noto'g'ri" });
      return;
    }
    const rows = await db.all<PlotterRow>(`${PLOTTER_SELECT} WHERE p.state = ? ORDER BY p.id LIMIT 50`, state);
    res.json({ jobs: rows.map(toPlotterJob) });
  });

  r.get("/jobs/:id/file", async (req, res) => {
    const row = await db.get<PlotterRow>(`${PLOTTER_SELECT} WHERE p.id = ?`, idParam.parse(req.params.id));
    if (!row) return notFound(res);
    const file = await db.get<{ original_name: string; stored_name: string; size: number }>(
      "SELECT original_name, stored_name, size FROM design_job_files WHERE id = ?",
      row.file_id,
    );
    if (!file) return notFound(res);
    await sendStoredFile(res, store, file, false);
  });

  const resultSchema = z
    .object({
      state: z.enum(["yuborildi", "xato"]),
      note: z.string().max(300).default(""),
    })
    .strict();

  r.post("/jobs/:id/result", async (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = resultSchema.parse(req.body);
    const row = await db.get<{ id: number; design_job_id: string; state: PlotterJobState }>(
      "SELECT id, design_job_id, state FROM plotter_jobs WHERE id = ?",
      id,
    );
    if (!row) return notFound(res);
    if (row.state !== "navbatda") {
      res.status(409).json({ error: "Bu kesish ishi navbatda emas" });
      return;
    }
    await db.run("UPDATE plotter_jobs SET state = ?, note = ?, updated_at = ? WHERE id = ?", body.state, body.note, Date.now(), id);
    await refreshDesignJobState(db, row.design_job_id);
    await audit(db, req, "plotter_job.result", "plotter_job", id, { state: body.state, note: body.note });
    res.json({ ok: true });
  });

  return r;
}
