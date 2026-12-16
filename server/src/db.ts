/* Database: an async interface over a local SQLite file (VPS / tests) or a
 * remote libSQL database such as Turso (Vercel), plus schema, migrations and
 * the one-time demo seed.
 *
 * Every operation goes through a mutex: SQLite has a single connection here,
 * and a transaction must never interleave with queries from another request.
 */

import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import { config } from "./config.js";
import { hashPassword, sha256 } from "./security.js";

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

export type SqlValue = string | number | bigint | boolean | null | Uint8Array;

export interface RunResult {
  changes: number;
  lastInsertRowid: number | bigint;
}

export interface Db {
  get<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): Promise<T[]>;
  run(sql: string, ...params: SqlValue[]): Promise<RunResult>;
  exec(sql: string): Promise<void>;
  /** Run fn inside a write transaction; rolls back on any error. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Serialises operations on one connection. */
export class Mutex {
  private tail: Promise<void> = Promise.resolve();
  async run<T>(fn: () => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const previous = this.tail;
    this.tail = previous.then(() => gate);
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}

const sqliteParam = (v: SqlValue): null | number | bigint | string | Uint8Array =>
  typeof v === "boolean" ? (v ? 1 : 0) : v;

class SqliteDb implements Db {
  private readonly stmts = new Map<string, StatementSync>();
  /** Same connection, but without taking the mutex again (transactions already hold it). */
  private readonly tx: Db;

  constructor(
    private readonly db: DatabaseSync,
    private readonly mutex: Mutex,
  ) {
    this.tx = {
      get: <T>(sql: string, ...params: SqlValue[]) => Promise.resolve(this.rawGet(sql, params) as T | undefined),
      all: <T>(sql: string, ...params: SqlValue[]) => Promise.resolve(this.rawAll(sql, params) as T[]),
      run: (sql: string, ...params: SqlValue[]) => Promise.resolve(this.rawRun(sql, params)),
      exec: (sql: string) => {
        this.db.exec(sql);
        return Promise.resolve();
      },
      transaction: <T>() => Promise.reject<T>(new Error("nested transaction")),
      close: () => Promise.resolve(),
    };
  }

  private stmt(sql: string): StatementSync {
    let statement = this.stmts.get(sql);
    if (!statement) {
      statement = this.db.prepare(sql);
      this.stmts.set(sql, statement);
    }
    return statement;
  }

  private rawGet(sql: string, params: SqlValue[]) {
    return this.stmt(sql).get(...params.map(sqliteParam)) as Record<string, unknown> | undefined;
  }

  private rawAll(sql: string, params: SqlValue[]) {
    return this.stmt(sql).all(...params.map(sqliteParam)) as Record<string, unknown>[];
  }

  private rawRun(sql: string, params: SqlValue[]): RunResult {
    const result = this.stmt(sql).run(...params.map(sqliteParam));
    return { changes: Number(result.changes), lastInsertRowid: result.lastInsertRowid };
  }

  get<T>(sql: string, ...params: SqlValue[]): Promise<T | undefined> {
    return this.mutex.run(() => this.rawGet(sql, params) as T | undefined);
  }

  all<T>(sql: string, ...params: SqlValue[]): Promise<T[]> {
    return this.mutex.run(() => this.rawAll(sql, params) as T[]);
  }

  run(sql: string, ...params: SqlValue[]): Promise<RunResult> {
    return this.mutex.run(() => this.rawRun(sql, params));
  }

  exec(sql: string): Promise<void> {
    return this.mutex.run(() => {
      this.db.exec(sql);
    });
  }

  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
    return this.mutex.run(async () => {
      this.db.exec("BEGIN IMMEDIATE");
      try {
        const out = await fn(this.tx);
        this.db.exec("COMMIT");
        return out;
      } catch (err) {
        try {
          this.db.exec("ROLLBACK");
        } catch {
          /* already rolled back */
        }
        throw err;
      }
    });
  }

  close(): Promise<void> {
    return this.mutex.run(() => {
      this.db.close();
    });
  }
}

export async function openDb(file: string, seedDemo: boolean): Promise<Db> {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const raw = new DatabaseSync(file);
  raw.exec("PRAGMA journal_mode = WAL");
  raw.exec("PRAGMA synchronous = NORMAL");
  raw.exec("PRAGMA foreign_keys = ON");
  raw.exec("PRAGMA busy_timeout = 5000");
  const db = new SqliteDb(raw, new Mutex());
  await migrate(db);
  if (seedDemo) await seed(db);
  return db;
}

/** Opens the database the environment asks for: libSQL (Turso, as provisioned
 * by the Vercel Marketplace integration) when a URL is configured, otherwise
 * the local SQLite file. */
export async function openFromEnv(): Promise<Db> {
  const url =
    process.env.BACKEND_TURSO_DATABASE_URL ??
    process.env.LIBSQL_URL ??
    process.env.TURSO_DATABASE_URL ??
    process.env.DATABASE_URL;
  const token =
    process.env.BACKEND_TURSO_AUTH_TOKEN ??
    process.env.LIBSQL_AUTH_TOKEN ??
    process.env.TURSO_AUTH_TOKEN ??
    process.env.DATABASE_AUTH_TOKEN;
  let db: Db;
  if (url) {
    const { openLibsql } = await import("./dbLibsql.js");
    db = await openLibsql(url, token, config.seedDemo);
  } else {
    db = await openDb(config.dbPath, config.seedDemo);
  }
  await bootstrap(db);
  return db;
}

/** One-time, environment-driven bootstrap for a fresh database: creates the
 * first admin user and the machine API key when the tables are still empty.
 * Runs on every boot but is a no-op once the rows exist (and costs nothing
 * once the variables are removed). */
export async function bootstrap(db: Db) {
  const adminUser = process.env.BOOTSTRAP_ADMIN_USER;
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (adminUser && adminPassword) {
    if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(adminUser.toLowerCase())) {
      throw new Error("BOOTSTRAP_ADMIN_USER must be 3–32 characters (a-z, 0-9, _ . -)");
    }
    const name = adminUser.toLowerCase();
    const existing = await db.get<{ id: number }>("SELECT id FROM users WHERE username = ?", name);
    if (existing) {
      // While the variable is present, keep this account's password in sync —
      // remove BOOTSTRAP_ADMIN_PASSWORD once the credential is set.
      await db.run("UPDATE users SET password_hash = ?, active = 1 WHERE id = ?", await hashPassword(adminPassword), existing.id);
    } else {
      const any = await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM users");
      if (!any?.c) {
        await db.run(
          "INSERT INTO users (username, password_hash, role, active, created_at) VALUES (?, ?, 'admin', 1, ?)",
          name,
          await hashPassword(adminPassword),
          Date.now(),
        );
      }
    }
  }
  const apiKey = process.env.BOOTSTRAP_API_KEY;
  if (apiKey) {
    const any = await db.get<{ c: number }>("SELECT COUNT(*) AS c FROM api_keys");
    if (!any?.c) {
      await db.run(
        "INSERT INTO api_keys (name, key_hash, scope, active, created_at) VALUES (?, ?, 'intake', 1, ?)",
        process.env.BOOTSTRAP_API_KEY_NAME ?? "factory",
        sha256(apiKey),
        Date.now(),
      );
    }
  }
}

export async function migrate(db: Db) {
  // Fast path: a fresh schema_version means the DDL below has already run
  // (each statement is a network round trip on Turso). Bump the version when
  // the schema changes so the full migrate runs again.
  const current = await db.get<{ value: string }>("SELECT value FROM meta WHERE key = 'schema_version'").catch(() => undefined);
  if (current?.value === "2") return;
  await db.exec(`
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
  await db.run("INSERT INTO meta(key, value) VALUES ('schema_version', '2') ON CONFLICT(key) DO UPDATE SET value = excluded.value");
}

/* Demo data — the same batches the front-end used before the backend existed. */
export async function seed(db: Db) {
  if (await db.get("SELECT value FROM meta WHERE key = 'demo_seeded'")) return;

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

  await db.transaction(async (tx) => {
    const batchSql = `
      INSERT INTO batches (code, model, color, color_hex, qty, sizes_json, stage, ready_for_qc, exported, origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed', ?, ?)`;
    const defectSql = "INSERT INTO defects (batch_id, type, qty, created_at) VALUES (?, ?, ?, ?)";
    const shipSql = "INSERT INTO shipments (batch_id, qty, created_at) VALUES (?, ?, ?)";

    for (const [code, model, color, hex, qty, stage, mins, ready, exported] of rows) {
      const createdAt = now - mins * 60_000;
      const result = await tx.run(batchSql, code, model, color, hex, qty, JSON.stringify(splitSizes(qty)), stage, ready, exported, createdAt, createdAt);
      const id = Number(result.lastInsertRowid);
      for (const [type, dqty] of defects[code] ?? []) await tx.run(defectSql, id, type, dqty, createdAt + 30 * 60_000);
      if (exported > 0) await tx.run(shipSql, id, exported, createdAt + 60 * 60_000);
    }
    await tx.run("INSERT INTO meta(key, value) VALUES ('demo_seeded', '1')");
  });
}
