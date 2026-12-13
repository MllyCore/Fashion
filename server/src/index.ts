/* Entry point: open the database, start the HTTP server, shut down cleanly. */

import { createApp } from "./app.js";
import { config } from "./config.js";
import { openDb } from "./db.js";

const db = openDb(config.dbPath, config.seedDemo);
const server = createApp(db).listen(config.port, config.host, () => {
  console.log(`atelier-os api listening on ${config.host}:${config.port} (db: ${config.dbPath})`);
});

let closing = false;
const shutdown = (signal: string) => {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  // Do not wait forever for idle keep-alive connections.
  setTimeout(() => {
    db.close();
    process.exit(1);
  }, 8000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
