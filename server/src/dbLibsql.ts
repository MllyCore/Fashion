/* Remote libSQL (Turso) backend for the Db interface — used when LIBSQL_URL is
 * configured, i.e. on Vercel where there is no persistent disk for SQLite. */

import { createClient, type Client, type InValue } from "@libsql/client";
import { migrate, Mutex, seed, type Db, type RunResult, type SqlValue } from "./db.js";

const arg = (v: SqlValue): InValue => (typeof v === "boolean" ? (v ? 1 : 0) : v);

/** Integers may come back as bigint; keep the plain-number shapes the routes
 * expect wherever that is safe. */
function normalize(value: unknown): unknown {
  if (typeof value === "bigint" && Number.isSafeInteger(Number(value))) return Number(value);
  return value;
}

function row<T>(values: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(values)) out[key] = normalize(values[key]);
  return out as T;
}

function runResult(res: { rowsAffected: number; lastInsertRowid?: bigint | null }): RunResult {
  return { changes: res.rowsAffected, lastInsertRowid: res.lastInsertRowid ?? 0 };
}

type Executor = { execute: Client["execute"] } & Partial<Pick<Client, "executeMultiple" | "close">>;

interface TxHandle {
  commit(): Promise<void>;
  rollback(): Promise<void>;
}

function wrap(executor: Executor, mutex: Mutex | null, startTransaction?: () => Promise<TxHandle>): Db {
  // With a mutex the shared client serialises; a transaction already runs on its
  // own connection held by the caller, so it skips the mutex.
  const gate = <T>(fn: () => T | Promise<T>): Promise<T> => (mutex ? mutex.run(fn) : Promise.resolve().then(fn));
  return {
    async get<T>(sql: string, ...params: SqlValue[]): Promise<T | undefined> {
      return gate(async () => {
        const res = await executor.execute({ sql, args: params.map(arg) });
        return res.rows.length ? row<T>(res.rows[0] as unknown as Record<string, unknown>) : undefined;
      });
    },
    async all<T>(sql: string, ...params: SqlValue[]): Promise<T[]> {
      return gate(async () => {
        const res = await executor.execute({ sql, args: params.map(arg) });
        return res.rows.map((r) => row<T>(r as unknown as Record<string, unknown>));
      });
    },
    async run(sql: string, ...params: SqlValue[]): Promise<RunResult> {
      return gate(async () => runResult(await executor.execute({ sql, args: params.map(arg) })));
    },
    async exec(sql: string): Promise<void> {
      return gate(async () => {
        if (executor.executeMultiple) await executor.executeMultiple(sql);
        else await executor.execute(sql);
      });
    },
    transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
      // Only the shared client path can start transactions; nested ones reject.
      if (!mutex || !startTransaction) return Promise.reject(new Error("nested transaction"));
      return mutex.run(async () => {
        const tx = await startTransaction();
        try {
          const out = await fn(wrap(tx as unknown as Executor, null));
          await tx.commit();
          return out;
        } catch (err) {
          try {
            await tx.rollback();
          } catch {
            /* already rolled back */
          }
          throw err;
        }
      });
    },
    close(): Promise<void> {
      return gate(() => {
        executor.close?.();
      });
    },
  };
}

export async function openLibsql(url: string, authToken: string | undefined, seedDemo: boolean): Promise<Db> {
  const client = createClient({ url, authToken });
  const db = wrap(client, new Mutex(), () => client.transaction("write"));
  // Not every libSQL server accepts every pragma; foreign keys are enforced by
  // the server itself, so failures here are harmless.
  for (const pragma of ["PRAGMA foreign_keys = ON", "PRAGMA busy_timeout = 5000"]) {
    try {
      await db.exec(pragma);
    } catch {
      /* best effort */
    }
  }
  await migrate(db);
  if (seedDemo) await seed(db);
  return db;
}
