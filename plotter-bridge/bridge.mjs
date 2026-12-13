#!/usr/bin/env node
/**
 * ATELIER.OS — plotter bridge.
 *
 * Runs on the computer the cutting plotter is attached to. It asks the server for cut jobs,
 * saves each cut file into a folder, optionally runs a command that hands the file to the
 * plotter software, and reports the result back.
 *
 * Settings (environment variables):
 *   ATELIER_URL       https://your-site            (required)
 *   ATELIER_API_KEY   key with the "plotter" scope (required)
 *   OUTPUT_DIR        folder for the cut files     (default ./cut-files)
 *   POLL_SECONDS      how often to ask             (default 15)
 *   PLOT_COMMAND      command run for each file; "{file}" is replaced by the saved file's path
 *                     (optional — without it the bridge only saves the file)
 *
 * Needs Node.js 18 or newer. No other software.
 */

import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const SERVER = (process.env.ATELIER_URL ?? "").replace(/\/+$/, "");
const KEY = process.env.ATELIER_API_KEY ?? "";
const OUT = path.resolve(process.env.OUTPUT_DIR ?? "./cut-files");
const POLL_MS = Math.max(5, Number(process.env.POLL_SECONDS ?? 15)) * 1000;
const PLOT_COMMAND = process.env.PLOT_COMMAND ?? "";

if (!SERVER || !KEY) {
  console.error("Set ATELIER_URL and ATELIER_API_KEY.");
  process.exit(1);
}

const headers = { "X-API-Key": KEY };
const log = (...args) => console.log(new Date().toISOString(), ...args);

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

async function handle(job) {
  const ext = path.extname(job.file.name).toLowerCase() === ".plt" ? ".plt" : ".dxf";
  const safeCode = job.designCode.replace(/[^\w.-]/g, "_");
  const target = path.join(OUT, `${safeCode}-v${job.version}-job${job.id}${ext}`);
  const temp = `${target}.part`;

  const res = await fetch(`${SERVER}/api/v1/plotter/jobs/${job.id}/file`, { headers });
  if (!res.ok) throw new Error(`download → ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  const sha256 = crypto.createHash("sha256").update(data).digest("hex");
  if (sha256 !== job.file.sha256) throw new Error("checksum mismatch");

  fs.writeFileSync(temp, data, { mode: 0o600 });
  fs.renameSync(temp, target);
  log(`saved ${path.basename(target)} (${data.length} bytes)`);

  if (PLOT_COMMAND) {
    const [command, ...args] = PLOT_COMMAND.split(" ");
    await run(command, args.map((a) => a.replaceAll("{file}", target)), { timeout: 10 * 60_000 });
    log(`plot command finished for job ${job.id}`);
  }

  await fetch(`${SERVER}/api/v1/plotter/jobs/${job.id}/result`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ state: "yuborildi", note: PLOT_COMMAND ? "sent to plotter" : "file saved" }),
  });
}

async function reportFailure(job, err) {
  log(`job ${job.id} failed: ${err.message}`);
  try {
    await fetch(`${SERVER}/api/v1/plotter/jobs/${job.id}/result`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ state: "xato", note: err.message.slice(0, 300) }),
    });
  } catch (e) {
    log(`could not report the failure: ${e.message}`);
  }
}

fs.mkdirSync(OUT, { recursive: true });
log(`bridge started; saving cut files to ${OUT}; server ${SERVER}`);

let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

while (!stopping) {
  try {
    const { jobs } = await getJson(`${SERVER}/api/v1/plotter/jobs?state=navbatda`);
    for (const job of jobs) {
      try {
        await handle(job);
      } catch (err) {
        await reportFailure(job, err);
      }
    }
  } catch (err) {
    log(`cannot reach the server: ${err.message}`);
  }
  await new Promise((resolve) => setTimeout(resolve, POLL_MS));
}
log("bridge stopped");
