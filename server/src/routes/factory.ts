/* Factory operations: batches, defects, shipments, audit log. */

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { type Db, type Stage, splitSizes } from "../db.js";
import { audit, requireRole } from "../http.js";

export const DEFECT_TYPES = ["Chok nuqsoni", "Print xatosi", "Mato teshigi", "O'lcham xatosi", "Dog'"] as const;

interface BatchRow {
  id: number;
  code: string;
  model: string;
  color: string;
  color_hex: string;
  qty: number;
  sizes_json: string;
  stage: Stage;
  ready_for_qc: number;
  exported: number;
  origin: string;
  created_at: number;
  updated_at: number;
}
interface DefectRow {
  id: number;
  batch_id: number;
  type: string;
  qty: number;
  created_at: number;
}
interface ShipmentRow {
  id: number;
  batch_id: number;
  qty: number;
  created_at: number;
  code: string;
  model: string;
}

const idParam = z.coerce.number().int().positive();

const createBatchSchema = z
  .object({
    model: z.string().trim().min(1, "Model kerak").max(120),
    color: z.string().trim().min(1, "Rang kerak").max(40),
    colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Rang noto'g'ri"),
    qty: z.number().int().min(1).max(100000),
  })
  .strict();

const defectSchema = z
  .object({
    type: z.enum(DEFECT_TYPES),
    qty: z.number().int().min(1).max(100000),
  })
  .strict();

const shipSchema = z.object({ qty: z.number().int().min(1).max(100000) }).strict();

const toBatch = (row: BatchRow) => ({
  id: row.id,
  code: row.code,
  model: row.model,
  color: row.color,
  colorHex: row.color_hex,
  qty: row.qty,
  sizes: JSON.parse(row.sizes_json) as Record<string, number>,
  stage: row.stage,
  readyForQC: row.ready_for_qc === 1,
  exported: row.exported,
  origin: row.origin,
  createdAt: row.created_at,
});

const toDefect = (d: DefectRow) => ({ id: d.id, type: d.type, qty: d.qty, at: d.created_at });
const toShipment = (s: ShipmentRow) => ({ id: s.id, batchId: s.batch_id, code: s.code, model: s.model, qty: s.qty, at: s.created_at });

async function loadBatch(db: Db, id: number) {
  const row = await db.get<BatchRow>("SELECT * FROM batches WHERE id = ?", id);
  if (!row) return null;
  const defects = await db.all<DefectRow>("SELECT * FROM defects WHERE batch_id = ? ORDER BY id", id);
  return { ...toBatch(row), defects: defects.map(toDefect) };
}

/** 404 if the batch does not exist, otherwise 409: the batch is not in a state that allows this action. */
async function rejected(db: Db, id: number, res: Response) {
  const exists = await db.get("SELECT 1 FROM batches WHERE id = ?", id);
  res.status(exists ? 409 : 404).json({ error: exists ? "Bu amal hozir mumkin emas" : "Topilmadi" });
}

export function factoryRouter(db: Db) {
  const r = Router();
  const update = async (sql: string, ...params: (string | number)[]) => Number((await db.run(sql, ...params)).changes);

  r.get("/batches", async (_req, res) => {
    const rows = await db.all<BatchRow>("SELECT * FROM batches ORDER BY id");
    const defects = await db.all<DefectRow>("SELECT * FROM defects ORDER BY id");
    const byBatch = new Map<number, ReturnType<typeof toDefect>[]>();
    for (const d of defects) {
      const list = byBatch.get(d.batch_id);
      if (list) list.push(toDefect(d));
      else byBatch.set(d.batch_id, [toDefect(d)]);
    }
    res.json({ batches: rows.map((row) => ({ ...toBatch(row), defects: byBatch.get(row.id) ?? [] })) });
  });

  r.post("/batches", requireRole("workshop"), async (req, res) => {
    const body = createBatchSchema.parse(req.body);
    const id = await db.transaction(async (tx) => {
      const max = await tx.get<{ m: number | null }>("SELECT MAX(CAST(SUBSTR(code, 4) AS INTEGER)) AS m FROM batches WHERE code LIKE 'TX-%'");
      const code = `TX-${(max?.m ?? 2410) + 1}`;
      const now = Date.now();
      const result = await tx.run(
        `
          INSERT INTO batches (code, model, color, color_hex, qty, sizes_json, stage, ready_for_qc, exported, origin, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'yangi', 0, 0, 'manual', ?, ?)`,
        code,
        body.model,
        body.color,
        body.colorHex,
        body.qty,
        JSON.stringify(splitSizes(body.qty)),
        now,
        now,
      );
      return Number(result.lastInsertRowid);
    });
    await audit(db, req, "batch.create", "batch", id, { model: body.model, qty: body.qty });
    res.status(201).json({ batch: await loadBatch(db, id) });
  });

  /* ——— Workshop: Yangi → Pechatda → Tikuvda, then hand over to QC ——— */

  r.post("/batches/:id/advance", requireRole("workshop"), async (req: Request, res: Response) => {
    const id = idParam.parse(req.params.id);
    const changed = await update(
      `UPDATE batches SET stage = CASE stage WHEN 'yangi' THEN 'pechat' WHEN 'pechat' THEN 'tikuv' END, updated_at = ?
       WHERE id = ? AND stage IN ('yangi', 'pechat')`,
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    await audit(db, req, "batch.advance", "batch", id);
    res.json({ batch: await loadBatch(db, id) });
  });

  r.post("/batches/:id/move-back", requireRole("workshop"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = await update(
      `UPDATE batches SET stage = CASE stage WHEN 'pechat' THEN 'yangi' WHEN 'tikuv' THEN 'pechat' END, updated_at = ?
       WHERE id = ? AND stage IN ('pechat', 'tikuv') AND ready_for_qc = 0`,
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    await audit(db, req, "batch.move_back", "batch", id);
    res.json({ batch: await loadBatch(db, id) });
  });

  r.post("/batches/:id/finish-sewing", requireRole("workshop"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = await update(
      "UPDATE batches SET ready_for_qc = 1, updated_at = ? WHERE id = ? AND stage = 'tikuv' AND ready_for_qc = 0",
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    await audit(db, req, "batch.finish_sewing", "batch", id);
    res.json({ batch: await loadBatch(db, id) });
  });

  /* ——— QC: inspect batches waiting in the queue, log defects, approve or send back ——— */

  r.post("/batches/:id/approve", requireRole("qc"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = await update(
      "UPDATE batches SET stage = 'qc', ready_for_qc = 0, updated_at = ? WHERE id = ? AND ready_for_qc = 1",
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    await audit(db, req, "batch.approve", "batch", id);
    res.json({ batch: await loadBatch(db, id) });
  });

  r.post("/batches/:id/return", requireRole("qc"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = await update("UPDATE batches SET ready_for_qc = 0, updated_at = ? WHERE id = ? AND ready_for_qc = 1", Date.now(), id);
    if (!changed) return rejected(db, id, res);
    await audit(db, req, "batch.return_to_sewing", "batch", id);
    res.json({ batch: await loadBatch(db, id) });
  });

  r.post("/batches/:id/defects", requireRole("qc"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = defectSchema.parse(req.body);
    const row = await db.get<{ id: number; qty: number; ready_for_qc: number }>("SELECT id, qty, ready_for_qc FROM batches WHERE id = ?", id);
    if (!row) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    if (row.ready_for_qc !== 1) {
      res.status(409).json({ error: "Bu amal hozir mumkin emas" });
      return;
    }
    if (body.qty > row.qty) {
      res.status(400).json({ error: "Brak miqdori partiyadan ko'p bo'la olmaydi" });
      return;
    }
    const result = await db.run("INSERT INTO defects (batch_id, type, qty, created_by, created_at) VALUES (?, ?, ?, ?, ?)", id, body.type, body.qty, req.user!.id, Date.now());
    await audit(db, req, "defect.add", "defect", Number(result.lastInsertRowid), { batchId: id, type: body.type, qty: body.qty });
    res.status(201).json({ batch: await loadBatch(db, id) });
  });

  r.delete("/batches/:id/defects/:defectId", requireRole("qc"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const defectId = idParam.parse(req.params.defectId);
    const changed = await update("DELETE FROM defects WHERE id = ? AND batch_id = ?", defectId, id);
    if (!changed) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    await audit(db, req, "defect.remove", "defect", defectId, { batchId: id });
    res.json({ batch: await loadBatch(db, id) });
  });

  /* ——— Warehouse: ship units of QC-passed batches; every shipment can be undone ——— */

  r.get("/shipments", async (_req, res) => {
    const rows = await db.all<ShipmentRow>(`
        SELECT s.id, s.batch_id, s.qty, s.created_at, b.code, b.model
        FROM shipments s JOIN batches b ON b.id = s.batch_id
        ORDER BY s.id DESC LIMIT 500`);
    res.json({ shipments: rows.map(toShipment) });
  });

  r.post("/batches/:id/shipments", requireRole("warehouse"), async (req, res) => {
    const id = idParam.parse(req.params.id);
    const { qty } = shipSchema.parse(req.body);
    const outcome = await db.transaction(async (tx) => {
      const batch = await tx.get<BatchRow>("SELECT * FROM batches WHERE id = ?", id);
      if (!batch) return { status: 404 as const };
      if (batch.stage !== "qc") return { status: 409 as const };
      const brak = await tx.get<{ total: number }>("SELECT COALESCE(SUM(qty), 0) AS total FROM defects WHERE batch_id = ?", id);
      const amount = Math.min(qty, batch.qty - (brak?.total ?? 0) - batch.exported);
      if (amount <= 0) return { status: 409 as const };
      const now = Date.now();
      const result = await tx.run("INSERT INTO shipments (batch_id, qty, created_by, created_at) VALUES (?, ?, ?, ?)", id, amount, req.user!.id, now);
      await tx.run("UPDATE batches SET exported = exported + ?, updated_at = ? WHERE id = ?", amount, now, id);
      return { status: 201 as const, shipmentId: Number(result.lastInsertRowid), amount };
    });
    if (outcome.status !== 201) {
      res.status(outcome.status).json({ error: outcome.status === 404 ? "Topilmadi" : "Bu amal hozir mumkin emas" });
      return;
    }
    await audit(db, req, "shipment.create", "shipment", outcome.shipmentId, { batchId: id, qty: outcome.amount });
    const shipment = await db.get<ShipmentRow>(
      "SELECT s.id, s.batch_id, s.qty, s.created_at, b.code, b.model FROM shipments s JOIN batches b ON b.id = s.batch_id WHERE s.id = ?",
      outcome.shipmentId,
    );
    res.status(201).json({ batch: await loadBatch(db, id), shipment: toShipment(shipment!) });
  });

  r.delete("/shipments/:id", requireRole("warehouse"), async (req, res) => {
    const shipmentId = idParam.parse(req.params.id);
    const outcome = await db.transaction(async (tx) => {
      const shipment = await tx.get<{ id: number; batch_id: number; qty: number }>("SELECT id, batch_id, qty FROM shipments WHERE id = ?", shipmentId);
      if (!shipment) return null;
      await tx.run("DELETE FROM shipments WHERE id = ?", shipmentId);
      await tx.run("UPDATE batches SET exported = MAX(0, exported - ?), updated_at = ? WHERE id = ?", shipment.qty, Date.now(), shipment.batch_id);
      return shipment;
    });
    if (!outcome) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    await audit(db, req, "shipment.undo", "shipment", shipmentId, { batchId: outcome.batch_id, qty: outcome.qty });
    res.json({ batch: await loadBatch(db, outcome.batch_id) });
  });

  /* ——— Admin: audit log and demo-data cleanup ——— */

  r.get("/audit", requireRole("admin"), async (_req, res) => {
    const rows = await db.all<{
      id: number;
      user_id: number | null;
      username: string | null;
      action: string;
      entity: string | null;
      entity_id: number | null;
      details: string | null;
      ip: string | null;
      created_at: number;
    }>("SELECT id, user_id, username, action, entity, entity_id, details, ip, created_at FROM audit_log ORDER BY id DESC LIMIT 200");
    res.json({
      audit: rows.map((a) => ({
        id: a.id,
        userId: a.user_id,
        username: a.username,
        action: a.action,
        entity: a.entity,
        entityId: a.entity_id,
        details: a.details ? (JSON.parse(a.details) as Record<string, unknown>) : null,
        ip: a.ip,
        at: a.created_at,
      })),
    });
  });

  r.post("/admin/clear-demo", requireRole("admin"), async (req, res) => {
    const deleted = await update("DELETE FROM batches WHERE origin = 'seed'");
    await audit(db, req, "admin.clear_demo", "batch", undefined, { deleted });
    res.json({ deleted });
  });

  return r;
}
