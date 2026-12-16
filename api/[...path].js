/* Vercel entry (plain JS on purpose: no type-check step for this file): the
 * same Express app the VPS runs, mounted under /api/*.
 *
 * The database is opened once per instance, lazily on the first request, via
 * openFromEnv(): Turso/libSQL when LIBSQL_URL is set, the local SQLite file
 * otherwise. Anything that throws — module load, database open, the request
 * itself — is returned in the response body so failures are diagnosable
 * without runtime logs. */

let appPromise;

async function getApp() {
  if (!appPromise) {
    const { createApp } = await import("../server/dist/app.js");
    const { openFromEnv } = await import("../server/dist/db.js");
    appPromise = openFromEnv().then(createApp);
  }
  return appPromise;
}

export default async function handler(req, res) {
  try {
    const app = await getApp();
    // Express accepts the raw Node request/response: it wraps them itself.
    app(req, res);
  } catch (err) {
    const detail = err && (err.stack || err.message) || String(err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("content-type", "text/plain; charset=utf-8");
    }
    res.end(`atelier-os api failed to start: ${detail}`);
  }
}
