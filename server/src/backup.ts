/* Online backup: copy the live database with VACUUM INTO, compress it, and drop old copies.
 * Run from a timer as the same user as the API.
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { config } from "./config.js";
import { openDb } from "./db.js";

const db = await openDb(config.dbPath, false);
fs.mkdirSync(config.backupDir, { recursive: true, mode: 0o700 });

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
const target = path.join(config.backupDir, `texflow-${stamp}.db`);
await db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
await db.close();

fs.createReadStream(target)
  .pipe(zlib.createGzip())
  .pipe(fs.createWriteStream(`${target}.gz`, { mode: 0o600 }))
  .on("finish", () => {
    fs.rmSync(target);
    const cutoff = Date.now() - config.backupKeepDays * 86_400_000;
    for (const file of fs.readdirSync(config.backupDir)) {
      if (!/^texflow-.*\.db\.gz$/.test(file)) continue;
      const full = path.join(config.backupDir, file);
      if (fs.statSync(full).mtimeMs < cutoff) fs.rmSync(full);
    }
    console.log(`backup written: ${target}.gz`);
  })
  .on("error", (err) => {
    console.error(err);
    process.exitCode = 1;
  });
