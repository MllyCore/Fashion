/* Factory operations: batches, defects, shipments, audit log. */

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { type Db, type Stage, inTransaction, splitSizes } from "../db.js";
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

function loadBatch(db: Db, id: number) {
  const row = db.prepare("SELECT * FROM batches WHERE id = ?").get(id) as unknown as BatchRow | undefined;
  if (!row) return null;
  const defects = db.prepare("SELECT * FROM defects WHERE batch_id = ? ORDER BY id").all(id) as unknown as DefectRow[];
  return { ...toBatch(row), defects: defects.map(toDefect) };
}

/** 404 if the batch does not exist, otherwise 409: the batch is not in a state that allows this action. */
function rejected(db: Db, id: number, res: Response) {
  const exists = db.prepare("SELECT 1 FROM batches WHERE id = ?").get(id);
  res.status(exists ? 409 : 404).json({ error: exists ? "Bu amal hozir mumkin emas" : "Topilmadi" });
}

export function factoryRouter(db: Db) {
  const r = Router();
  const update = (sql: string, ...params: (string | number)[]) => Number(db.prepare(sql).run(...params).changes);

  r.get("/batches", (_req, res) => {
    const rows = db.prepare("SELECT * FROM batches ORDER BY id").all() as unknown as BatchRow[];
    const defects = db.prepare("SELECT * FROM defects ORDER BY id").all() as unknown as DefectRow[];
    const byBatch = new Map<number, ReturnType<typeof toDefect>[]>();
    for (const d of defects) {
      const list = byBatch.get(d.batch_id);
      if (list) list.push(toDefect(d));
      else byBatch.set(d.batch_id, [toDefect(d)]);
    }
    res.json({ batches: rows.map((row) => ({ ...toBatch(row), defects: byBatch.get(row.id) ?? [] })) });
  });

  r.post("/batches", requireRole("workshop"), (req, res) => {
    const body = createBatchSchema.parse(req.body);
    const id = inTransaction(db, () => {
      const max = db.prepare("SELECT MAX(CAST(SUBSTR(code, 4) AS INTEGER)) AS m FROM batches WHERE code LIKE 'TX-%'").get() as { m: number | null };
      const code = `TX-${(max.m ?? 2410) + 1}`;
      const now = Date.now();
      const result = db
        .prepare(`
          INSERT INTO batches (code, model, color, color_hex, qty, sizes_json, stage, ready_for_qc, exported, origin, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'yangi', 0, 0, 'manual', ?, ?)`)
        .run(code, body.model, body.color, body.colorHex, body.qty, JSON.stringify(splitSizes(body.qty)), now, now);
      return Number(result.lastInsertRowid);
    });
    audit(db, req, "batch.create", "batch", id, { model: body.model, qty: body.qty });
    res.status(201).json({ batch: loadBatch(db, id) });
  });

  /* ——— Workshop: Yangi → Pechatda → Tikuvda, then hand over to QC ——— */

  r.post("/batches/:id/advance", requireRole("workshop"), (req: Request, res: Response) => {
    const id = idParam.parse(req.params.id);
    const changed = update(
      `UPDATE batches SET stage = CASE stage WHEN 'yangi' THEN 'pechat' WHEN 'pechat' THEN 'tikuv' END, updated_at = ?
       WHERE id = ? AND stage IN ('yangi', 'pechat')`,
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    audit(db, req, "batch.advance", "batch", id);
    res.json({ batch: loadBatch(db, id) });
  });

  r.post("/batches/:id/move-back", requireRole("workshop"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = update(
      `UPDATE batches SET stage = CASE stage WHEN 'pechat' THEN 'yangi' WHEN 'tikuv' THEN 'pechat' END, updated_at = ?
       WHERE id = ? AND stage IN ('pechat', 'tikuv') AND ready_for_qc = 0`,
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    audit(db, req, "batch.move_back", "batch", id);
    res.json({ batch: loadBatch(db, id) });
  });

  r.post("/batches/:id/finish-sewing", requireRole("workshop"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = update(
      "UPDATE batches SET ready_for_qc = 1, updated_at = ? WHERE id = ? AND stage = 'tikuv' AND ready_for_qc = 0",
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    audit(db, req, "batch.finish_sewing", "batch", id);
    res.json({ batch: loadBatch(db, id) });
  });

  /* ——— QC: inspect batches waiting in the queue, log defects, approve or send back ——— */

  r.post("/batches/:id/approve", requireRole("qc"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = update(
      "UPDATE batches SET stage = 'qc', ready_for_qc = 0, updated_at = ? WHERE id = ? AND ready_for_qc = 1",
      Date.now(),
      id,
    );
    if (!changed) return rejected(db, id, res);
    audit(db, req, "batch.approve", "batch", id);
    res.json({ batch: loadBatch(db, id) });
  });

  r.post("/batches/:id/return", requireRole("qc"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const changed = update("UPDATE batches SET ready_for_qc = 0, updated_at = ? WHERE id = ? AND ready_for_qc = 1", Date.now(), id);
    if (!changed) return rejected(db, id, res);
    audit(db, req, "batch.return_to_sewing", "batch", id);
    res.json({ batch: loadBatch(db, id) });
  });

  r.post("/batches/:id/defects", requireRole("qc"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = defectSchema.parse(req.body);
    const row = db.prepare("SELECT id, qty, ready_for_qc FROM batches WHERE id = ?").get(id) as
      | { id: number; qty: number; ready_for_qc: number }
      | undefined;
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
    const result = db
      .prepare("INSERT INTO defects (batch_id, type, qty, created_by, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, body.type, body.qty, req.user!.id, Date.now());
    audit(db, req, "defect.add", "defect", Number(result.lastInsertRowid), { batchId: id, type: body.type, qty: body.qty });
    res.status(201).json({ batch: loadBatch(db, id) });
  });

  r.delete("/batches/:id/defects/:defectId", requireRole("qc"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const defectId = idParam.parse(req.params.defectId);
    const changed = update("DELETE FROM defects WHERE id = ? AND batch_id = ?", defectId, id);
    if (!changed) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    audit(db, req, "defect.remove", "defect", defectId, { batchId: id });
    res.json({ batch: loadBatch(db, id) });
  });

  /* ——— Warehouse: ship units of QC-passed batches; every shipment can be undone ——— */

  r.get("/shipments", (_req, res) => {
    const rows = db
      .prepare(`
        SELECT s.id, s.batch_id, s.qty, s.created_at, b.code, b.model
        FROM shipments s JOIN batches b ON b.id = s.batch_id
        ORDER BY s.id DESC LIMIT 500`)
      .all() as unknown as ShipmentRow[];
    res.json({ shipments: rows.map(toShipment) });
  });

  r.post("/batches/:id/shipments", requireRole("warehouse"), (req, res) => {
    const id = idParam.parse(req.params.id);
    const { qty } = shipSchema.parse(req.body);
    const outcome = inTransaction(db, () => {
      const batch = db.prepare("SELECT * FROM batches WHERE id = ?").get(id) as unknown as BatchRow | undefined;
      if (!batch) return { status: 404 as const };
      if (batch.stage !== "qc") return { status: 409 as const };
      const brak = db.prepare("SELECT COALESCE(SUM(qty), 0) AS total FROM defects WHERE batch_id = ?").get(id) as { total: number };
      const amount = Math.min(qty, batch.qty - brak.total - batch.exported);
      if (amount <= 0) return { status: 409 as const };
      const now = Date.now();
      const result = db
        .prepare("INSERT INTO shipments (batch_id, qty, created_by, created_at) VALUES (?, ?, ?, ?)")
        .run(id, amount, req.user!.id, now);
      db.prepare("UPDATE batches SET exported = exported + ?, updated_at = ? WHERE id = ?").run(amount, now, id);
      return { status: 201 as const, shipmentId: Number(result.lastInsertRowid), amount };
    });
    if (outcome.status !== 201) {
      res.status(outcome.status).json({ error: outcome.status === 404 ? "Topilmadi" : "Bu amal hozir mumkin emas" });
      return;
    }
    audit(db, req, "shipment.create", "shipment", outcome.shipmentId, { batchId: id, qty: outcome.amount });
    const shipment = db
      .prepare("SELECT s.id, s.batch_id, s.qty, s.created_at, b.code, b.model FROM shipments s JOIN batches b ON b.id = s.batch_id WHERE s.id = ?")
      .get(outcome.shipmentId) as unknown as ShipmentRow;
    res.status(201).json({ batch: loadBatch(db, id), shipment: toShipment(shipment) });
  });

  r.delete("/shipments/:id", requireRole("warehouse"), (req, res) => {
    const shipmentId = idParam.parse(req.params.id);
    const outcome = inTransaction(db, () => {
      const shipment = db.prepare("SELECT id, batch_id, qty FROM shipments WHERE id = ?").get(shipmentId) as
        | { id: number; batch_id: number; qty: number }
        | undefined;
      if (!shipment) return null;
      db.prepare("DELETE FROM shipments WHERE id = ?").run(shipmentId);
      db.prepare("UPDATE batches SET exported = MAX(0, exported - ?), updated_at = ? WHERE id = ?").run(
        shipment.qty,
        Date.now(),
        shipment.batch_id,
      );
      return shipment;
    });
    if (!outcome) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    audit(db, req, "shipment.undo", "shipment", shipmentId, { batchId: outcome.batch_id, qty: outcome.qty });
    res.json({ batch: loadBatch(db, outcome.batch_id) });
  });

  /* ——— Admin: audit log and demo-data cleanup ——— */

  r.get("/audit", requireRole("admin"), (_req, res) => {
    const rows = db
      .prepare("SELECT id, user_id, username, action, entity, entity_id, details, ip, created_at FROM audit_log ORDER BY id DESC LIMIT 200")
      .all() as unknown as {
      id: number;
      user_id: number | null;
      username: string | null;
      action: string;
      entity: string | null;
      entity_id: number | null;
      details: string | null;
      ip: string | null;
      created_at: number;
    }[];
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

  r.post("/admin/clear-demo", requireRole("admin"), (req, res) => {
    const deleted = update("DELETE FROM batches WHERE origin = 'seed'");
    audit(db, req, "admin.clear_demo", "batch", undefined, { deleted });
    res.json({ deleted });
  });

  return r;
}
