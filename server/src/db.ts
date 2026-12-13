/* Database: schema, migrations and the one-time demo seed. */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;
export type Stage = "yangi" | "pechat" | "tikuv" | "qc";

export const SIZE_KEYS = ["S", "M", "L", "XL", "XXL"] as const;
const SIZE_SPLIT: Record<(typeof SIZE_KEYS)[number], number> = { S: 0.14, M: 0.28, L: 0.3, XL: 0.18, XXL: 0.1 };

/** Size breakdown for a quantity; the rounding remainder goes to the largest size. */
export function splitSizes(qty: number): Record<string, number> {
  const sizes: Record<string, number> = {};
  let used = 0;
  for (const k of SIZE_KEYS) {
    sizes[k] = Math.round(qty * SIZE_SPLIT[k]);
    used += sizes[k];
  }
  sizes.L += qty - used;
  return sizes;
}

export function openDb(file: string, seedDemo: boolean): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA synchronous = NORMAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  migrate(db);
  if (seedDemo) seed(db);
  return db;
}

/** Run fn inside a write transaction; rolls back on any error. */
export function inTransaction<T>(db: Db, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* already rolled back */
    }
    throw err;
  }
}

function migrate(db: Db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('admin','workshop','qc','warehouse')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      last_login_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      csrf_token TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      ip TEXT,
      user_agent TEXT
    );
    CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      model TEXT NOT NULL,
      color TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      sizes_json TEXT NOT NULL,
      stage TEXT NOT NULL CHECK (stage IN ('yangi','pechat','tikuv','qc')),
      ready_for_qc INTEGER NOT NULL DEFAULT 0,
      exported INTEGER NOT NULL DEFAULT 0 CHECK (exported >= 0),
      origin TEXT NOT NULL DEFAULT 'manual',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS defects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      qty INTEGER NOT NULL CHECK (qty > 0),
      created_by INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS defects_batch ON defects(batch_id);

    CREATE TABLE IF NOT EXISTS shipments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
      qty INTEGER NOT NULL CHECK (qty > 0),
      created_by INTEGER REFERENCES users(id),
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS shipments_batch ON shipments(batch_id);

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      username TEXT,
      action TEXT NOT NULL,
      entity TEXT,
      entity_id INTEGER,
      details TEXT,
      ip TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS audit_created ON audit_log(created_at);

    CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      key_hash TEXT NOT NULL UNIQUE,
      scope TEXT NOT NULL CHECK (scope IN ('intake','plotter')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      last_used_at INTEGER
    );

    -- Design jobs: a finished design package sent by the design side.
    CREATE TABLE IF NOT EXISTS design_jobs (
      id TEXT PRIMARY KEY,
      design_code TEXT NOT NULL,
      name TEXT NOT NULL,
      version INTEGER NOT NULL,
      designer TEXT NOT NULL,
      garment_type TEXT NOT NULL,
      sizes_json TEXT NOT NULL,
      fabric_json TEXT NOT NULL,
      consumption_json TEXT NOT NULL,
      marker_json TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      state TEXT NOT NULL DEFAULT 'yangi' CHECK (state IN ('yangi','tayyor','rad','kesishda','bajarildi')),
      decision_note TEXT NOT NULL DEFAULT '',
      decided_by INTEGER REFERENCES users(id),
      decided_at INTEGER,
      batch_id INTEGER REFERENCES batches(id) ON DELETE SET NULL,
      source_ip TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE (design_code, version)
    );
    CREATE INDEX IF NOT EXISTS design_jobs_created ON design_jobs(created_at);

    CREATE TABLE IF NOT EXISTS design_job_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id TEXT NOT NULL REFERENCES design_jobs(id) ON DELETE CASCADE,
      kind TEXT NOT NULL CHECK (kind IN ('job','preview','cut','source','thumbnail')),
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      size INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS design_job_files_job ON design_job_files(job_id);

    -- Cut jobs waiting for, or already sent to, the cutting plotter.
    CREATE TABLE IF NOT EXISTS plotter_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      design_job_id TEXT NOT NULL REFERENCES design_jobs(id) ON DELETE CASCADE,
      file_id INTEGER NOT NULL REFERENCES design_job_files(id) ON DELETE CASCADE,
      state TEXT NOT NULL DEFAULT 'navbatda' CHECK (state IN ('navbatda','yuborildi','xato','bekor')),
      requested_by INTEGER REFERENCES users(id),
      machine TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS plotter_jobs_state ON plotter_jobs(state);
  `);
  db.prepare("INSERT INTO meta(key, value) VALUES ('schema_version', '2') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
}

/* Demo data — the same batches the front-end used before the backend existed. */
function seed(db: Db) {
  if (db.prepare("SELECT value FROM meta WHERE key = 'demo_seeded'").get()) return;

  const now = Date.now();
  const rows: [string, string, string, string, number, Stage, number, number, number][] = [
    ["TX-2411", "Oq ko'ylak Oxford", "Oq", "#f1f5f9", 480, "qc", 5280, 0, 300],
    ["TX-2412", "Ko'k futbolka Pima", "To'q dengiz", "#0f4c5c", 720, "tikuv", 3960, 0, 100],
    ["TX-2413", "Amber ko'ylak-to'n", "Amber", "#d97706", 360, "pechat", 2640, 0, 0],
    ["TX-2414", "Kulrang futbolka Heavy", "Kulrang", "#94a3b8", 900, "pechat", 1800, 0, 0],
    ["TX-2415", "Oq ko'ylak Oxford", "Oq", "#f1f5f9", 540, "yangi", 420, 0, 0],
    ["TX-2416", "To'q dengiz futbolka", "To'q dengiz", "#16697a", 600, "yangi", 150, 0, 0],
    ["TX-2417", "Qora futbolka Heavy", "Qora", "#111827", 640, "tikuv", 35, 1, 0],
  ];
  const defects: Record<string, [string, number][]> = {
    "TX-2411": [["Chok nuqsoni", 6]],
    "TX-2412": [["Print xatosi", 11]],
    "TX-2414": [["Mato teshigi", 4]],
  };

  inTransaction(db, () => {
    const insBatch = db.prepare(`
      INSERT INTO batches (code, model, color, color_hex, qty, sizes_json, stage, ready_for_qc, exported, origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed', ?, ?)`);
    const insDefect = db.prepare("INSERT INTO defects (batch_id, type, qty, created_at) VALUES (?, ?, ?, ?)");
    const insShip = db.prepare("INSERT INTO shipments (batch_id, qty, created_at) VALUES (?, ?, ?)");

    for (const [code, model, color, hex, qty, stage, mins, ready, exported] of rows) {
      const createdAt = now - mins * 60_000;
      const res = insBatch.run(code, model, color, hex, qty, JSON.stringify(splitSizes(qty)), stage, ready, exported, createdAt, createdAt);
      const id = Number(res.lastInsertRowid);
      for (const [type, dqty] of defects[code] ?? []) insDefect.run(id, type, dqty, createdAt + 30 * 60_000);
      if (exported > 0) insShip.run(id, exported, createdAt + 60 * 60_000);
    }
    db.prepare("INSERT INTO meta(key, value) VALUES ('demo_seeded', '1')").run();
  });
}
