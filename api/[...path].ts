/* Vercel entry: the same Express app the VPS runs, mounted under /api/*.
 * The database is opened once per instance (lazily, on the first request) via
 * openFromEnv(): Turso/libSQL when LIBSQL_URL is set, the local SQLite file
 * otherwise. */

import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp } from "../server/dist/app.js";
import { openFromEnv } from "../server/dist/db.js";

type App = ReturnType<typeof createApp>;

let appPromise: Promise<App> | undefined;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  appPromise ??= openFromEnv().then(createApp);
  const app = await appPromise;
  // Express accepts the raw Node request/response: it wraps them itself.
  (app as unknown as (r: IncomingMessage, s: ServerResponse) => void)(req, res);
}
