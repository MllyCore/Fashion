// End-to-end API test. Usage: npm test   (from server/)
// Starts the real server against a throwaway database and drives it over HTTP.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "texflow-test-"));
const dbPath = path.join(dir, "test.db");
const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const env = {
  ...process.env,
  DB_PATH: dbPath,
  BACKUP_DIR: path.join(dir, "backups"),
  PORT: String(PORT),
  HOST: "127.0.0.1",
  COOKIE_SECURE: "false",
  SEED_DEMO: "true",
  FILES_DIR: path.join(dir, "uploads"),
  FILES_QUOTA_MB: "50",
  MAX_FILE_MB: "1",
};

let failed = 0;
const check = (label, cond, extra = "") => {
  if (!cond) failed++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${label}${cond || !extra ? "" : `  → ${extra}`}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  const child = spawn(process.execPath, ["dist/index.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  child.stderr.on("data", (d) => process.stderr.write(`[server] ${d}`));
  return child;
}
async function waitForHealth() {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(100);
  }
  throw new Error("server did not start");
}
const stopServer = (child) =>
  new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill("SIGTERM");
  });

/** Minimal session-aware HTTP client. */
function client() {
  let cookie = "";
  let csrf = "";
  return {
    async req(method, url, body, opts = {}) {
      const headers = {};
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (cookie) headers.Cookie = cookie;
      if (csrf && !opts.noCsrf) headers["X-CSRF-Token"] = csrf;
      if (opts.origin) headers.Origin = opts.origin;
      if (opts.raw !== undefined) body = opts.raw;
      const res = await fetch(BASE + url, { method, headers, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
      for (const c of res.headers.getSetCookie()) {
        const pair = c.split(";")[0];
        if (pair.startsWith("texflow_sid=")) cookie = pair;
      }
      const text = await res.text();
      let json = null;
      try {
        json = text ? JSON.parse(text) : null;
      } catch {
        /* not JSON */
      }
      if (json?.csrfToken) csrf = json.csrfToken;
      return { status: res.status, json, text, headers: res.headers };
    },
    login(username, password) {
      return this.req("POST", "/api/auth/login", { username, password });
    },
  };
}

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const DXF = Buffer.from("0\nSECTION\n2\nENTITIES\n0\nLINE\n8\nCUT\n10\n0\n20\n0\n11\n100\n21\n0\n0\nENDSEC\n0\nEOF\n");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const CDR = Buffer.from("CDR8\u0000\u0000\u0000\u0000fake corel file");
const SVG = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');

const sheet = (over = {}) =>
  JSON.stringify({
    designCode: "TX-2501",
    name: "Oxford shirt",
    version: 1,
    designer: "Dilnoza",
    garmentType: "shirt",
    sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
    fabric: { type: "Oxford cotton", colorName: "White", colorHex: "#f1f5f9", widthCm: 150 },
    consumption: { metersPerUnit: 1.85, wastePercent: 7.4 },
    marker: { ratio: "1:2:3:1:1", lengthMeters: 12.4 },
    notes: "Seam allowance 10 mm.",
    files: { preview: "design.pdf", cut: "marker.dxf", source: "design.cdr" },
    ...over,
  });

/** One multipart part: the form field name, the file name, the bytes and the content type. */
const part = (field, name, data, type = "application/octet-stream") => ({ field, name, data, type });
const jobParts = (over = {}, extra = []) => [
  part("job", "job.json", Buffer.from(sheet(over)), "application/json"),
  part("preview", "design.pdf", PDF, "application/pdf"),
  part("cut", "marker.dxf", DXF, "application/dxf"),
  part("source", "design.cdr", CDR),
  ...extra,
];

async function postJob(parts, key, base = BASE) {
  const form = new FormData();
  for (const f of parts) form.append(f.field, new Blob([f.data], { type: f.type }), f.name);
  return fetch(`${base}/api/v1/jobs`, { method: "POST", headers: { "X-API-Key": key }, body: form });
}

async function postRaw(parts, key, base = BASE) {
  const boundary = `----texflowtest${Math.random().toString(16).slice(2)}`;
  const chunks = [];
  for (const f of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${f.field}"; filename="${f.name}"\r\nContent-Type: ${f.type}\r\n\r\n`));
    chunks.push(Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data));
    chunks.push(Buffer.from("\r\n"));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return fetch(`${base}/api/v1/jobs`, {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": `multipart/form-data; boundary=${boundary}` },
    body: Buffer.concat(chunks),
  });
}

const bridge = async (method, path, body, key, base = BASE) => {
  const res = await fetch(`${base}/api/v1/plotter${path}`, {
    method,
    headers: { "X-API-Key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, text: await res.text(), headers: res.headers };
};

const cli = (args, password) =>
  spawnSync(process.execPath, ["dist/cli.js", ...args], { cwd: root, env: { ...env, TEXFLOW_PASSWORD: password }, encoding: "utf8" });

// ───── CLI ─────
let out = cli(["create-user", "admin", "admin"], "adm1n-Xk7-quiet-river-42");
check("CLI creates the admin", out.status === 0, out.stderr);
out = cli(["create-user", "admin", "admin"], "adm1n-Xk7-quiet-river-42");
check("CLI refuses a duplicate user", out.status !== 0);
out = cli(["create-user", "bob", "qc"], "short");
check("CLI refuses a short password", out.status !== 0);
out = cli(["create-user", "bob", "boss"], "long-enough-password");
check("CLI refuses an unknown role", out.status !== 0);

let server = startServer();
try {
  await waitForHealth();

  // ───── public surface and authentication ─────
  const admin = client();
  check("health endpoint is public", (await fetch(`${BASE}/api/health`)).status === 200);
  let r = await admin.req("GET", "/api/batches");
  check("unauthenticated request → 401", r.status === 401);
  check("no X-Powered-By header", r.headers.get("x-powered-by") === null);
  check("API responses are not cached", r.headers.get("cache-control") === "no-store");

  r = await admin.login("admin", "wrong-password");
  check("wrong password → 401", r.status === 401);
  r = await admin.login("admin", "adm1n-Xk7-quiet-river-42");
  check("admin login → 200 with role", r.status === 200 && r.json?.user?.role === "admin");
  const setCookie = r.headers.getSetCookie().find((c) => c.startsWith("texflow_sid=")) ?? "";
  check("session cookie is HttpOnly + SameSite=Lax", /HttpOnly/i.test(setCookie) && /SameSite=Lax/i.test(setCookie), setCookie);
  r = await admin.req("GET", "/api/auth/me");
  check("/me returns the user and a CSRF token", r.status === 200 && !!r.json?.csrfToken);
  r = await admin.req("GET", "/api/nope");
  check("unknown route → 404 JSON", r.status === 404 && !!r.json?.error);
  r = await admin.req("GET", "/api/batches");
  check("demo batches are seeded", r.status === 200 && r.json.batches.length === 7, `got ${r.json?.batches?.length}`);

  // ───── CSRF and origin checks ─────
  const newBatch = { model: "X", color: "Oq", colorHex: "#ffffff", qty: 100 };
  r = await admin.req("POST", "/api/batches", newBatch, { noCsrf: true });
  check("write without CSRF token → 403", r.status === 403);
  r = await admin.req("POST", "/api/batches", newBatch, { origin: "https://evil.example" });
  check("write from another origin → 403", r.status === 403);
  r = await admin.req("POST", "/api/batches", newBatch, { origin: BASE });
  check("write from the same origin passes", r.status === 201);

  // ───── input validation ─────
  r = await admin.req("POST", "/api/batches", { model: "", color: "Oq", colorHex: "red", qty: 0 });
  check("invalid batch → 400 with issues", r.status === 400 && Array.isArray(r.json?.issues));
  r = await admin.req("POST", "/api/batches", { ...newBatch, extra: 1 });
  check("unknown field → 400", r.status === 400);
  r = await admin.req("POST", "/api/batches", newBatch, { raw: '{"model": "X"' });
  check("malformed JSON → 400", r.status === 400);
  r = await admin.req("POST", "/api/batches", newBatch, { raw: JSON.stringify({ model: "x".repeat(100_000) }) });
  check("oversized body → 413", r.status === 413);
  r = await admin.req("POST", "/api/batches/abc/advance");
  check("non-numeric id → 400", r.status === 400);
  r = await admin.req("POST", "/api/batches/999999/advance");
  check("unknown batch → 404", r.status === 404);

  r = await admin.req("POST", "/api/batches", { model: "Yashil futbolka", color: "Yashil", colorHex: "#16a34a", qty: 240 });
  const created = r.json?.batch;
  check("create batch → 201, sizes sum to qty", r.status === 201 && Object.values(created.sizes).reduce((a, b) => a + b, 0) === 240);
  check("new batch starts at Yangi with the next code", created.stage === "yangi" && created.code === "TX-2419");

  // ───── roles ─────
  for (const [username, role] of [["operator", "workshop"], ["inspector", "qc"], ["keeper", "warehouse"]]) {
    r = await admin.req("POST", "/api/users", { username, password: `Xk7-quiet-river-${username.length}4`, role });
    check(`admin creates the ${role} user`, r.status === 201);
  }
  r = await admin.req("POST", "/api/users", { username: "operator", password: "another-password-123", role: "qc" });
  check("duplicate username → 409", r.status === 409);
  r = await admin.req("POST", "/api/users", { username: "x", password: "short", role: "qc" });
  check("weak new user → 400", r.status === 400);
  r = await admin.req("POST", "/api/users", { username: "weak1", password: "password1234", role: "qc" });
  check("common password → 400", r.status === 400 && /keng tarqalgan/.test(r.json?.error ?? ""));
  r = await admin.req("POST", "/api/users", { username: "weak2", password: "weak2-is-my-name", role: "qc" });
  check("password containing the username → 400", r.status === 400);
  r = await admin.req("POST", "/api/users", { username: "weak3", password: "aaaaaaaaaaaaaa", role: "qc" });
  check("repeated-character password → 400", r.status === 400);
  r = await admin.req("POST", "/api/users", { username: "weak4", password: "texflow1234567", role: "qc" });
  check("old site-name password → 400", r.status === 400);
  r = await admin.req("POST", "/api/users", { username: "weak5", password: "atelier1234567", role: "qc" });
  check("site-name password → 400", r.status === 400);

  const ws = client();
  const qc = client();
  const wh = client();
  await ws.login("operator", "Xk7-quiet-river-84");
  await qc.login("inspector", "Xk7-quiet-river-94");
  await wh.login("keeper", "Xk7-quiet-river-64");

  r = await ws.req("GET", "/api/users");
  check("workshop user cannot list users → 403", r.status === 403);
  r = await ws.req("POST", `/api/batches/${created.id}/approve`);
  check("workshop user cannot approve → 403", r.status === 403);
  r = await qc.req("POST", "/api/batches", newBatch);
  check("QC user cannot create batches → 403", r.status === 403);
  r = await wh.req("POST", `/api/batches/${created.id}/advance`);
  check("warehouse user cannot advance → 403", r.status === 403);
  r = await ws.req("GET", "/api/audit");
  check("non-admin cannot read the audit log → 403", r.status === 403);
  r = await ws.req("GET", "/api/batches");
  check("every role can read batches", r.status === 200);

  // ───── workshop → QC → warehouse ─────
  r = await ws.req("POST", `/api/batches/${created.id}/advance`);
  check("advance Yangi → Pechatda", r.json?.batch?.stage === "pechat");
  r = await ws.req("POST", `/api/batches/${created.id}/advance`);
  check("advance Pechatda → Tikuvda", r.json?.batch?.stage === "tikuv");
  r = await ws.req("POST", `/api/batches/${created.id}/advance`);
  check("cannot advance past Tikuvda → 409", r.status === 409);
  r = await ws.req("POST", `/api/batches/${created.id}/move-back`);
  check("move back Tikuvda → Pechatda", r.json?.batch?.stage === "pechat");
  await ws.req("POST", `/api/batches/${created.id}/advance`);
  r = await ws.req("POST", `/api/batches/${created.id}/finish-sewing`);
  check("finish sewing → batch is in the QC queue", r.json?.batch?.readyForQC === true);
  r = await ws.req("POST", `/api/batches/${created.id}/move-back`);
  check("cannot move back while in the QC queue → 409", r.status === 409);

  r = await qc.req("POST", `/api/batches/${created.id}/defects`, { type: "Chok nuqsoni", qty: 12 });
  check("QC logs a defect", r.status === 201 && r.json?.batch?.defects?.length === 1);
  r = await qc.req("POST", `/api/batches/${created.id}/defects`, { type: "Chok nuqsoni", qty: 99999 });
  check("defect larger than the batch → 400", r.status === 400);
  r = await qc.req("POST", `/api/batches/${created.id}/defects`, { type: "Not a defect", qty: 1 });
  check("unknown defect type → 400", r.status === 400);
  const defectId = r.json?.batch?.defects?.[0]?.id ?? (await qc.req("GET", "/api/batches")).json.batches.find((b) => b.id === created.id).defects[0].id;
  r = await qc.req("DELETE", `/api/batches/${created.id}/defects/${defectId}`);
  check("QC removes a defect", r.status === 200 && r.json?.batch?.defects?.length === 0);
  await qc.req("POST", `/api/batches/${created.id}/defects`, { type: "Print xatosi", qty: 5 });
  r = await qc.req("POST", `/api/batches/${created.id}/return`);
  check("QC sends the batch back to sewing", r.json?.batch?.readyForQC === false && r.json?.batch?.stage === "tikuv");
  await ws.req("POST", `/api/batches/${created.id}/finish-sewing`);
  r = await qc.req("POST", `/api/batches/${created.id}/approve`);
  check("QC approves → batch is QC Tayyor", r.json?.batch?.stage === "qc" && r.json?.batch?.readyForQC === false);
  r = await qc.req("POST", `/api/batches/${created.id}/approve`);
  check("cannot approve twice → 409", r.status === 409);

  r = await wh.req("POST", `/api/batches/${created.id}/shipments`, { qty: 100 });
  const shipmentId = r.json?.shipment?.id;
  check("warehouse ships 100 units", r.status === 201 && r.json?.batch?.exported === 100 && r.json?.shipment?.qty === 100);
  r = await wh.req("POST", `/api/batches/${created.id}/shipments`, { qty: 10000 });
  check("over-shipment is clamped to what is available (235)", r.status === 201 && r.json?.batch?.exported === 235);
  r = await wh.req("POST", `/api/batches/${created.id}/shipments`, { qty: 10 });
  check("shipping with nothing left → 409", r.status === 409);
  r = await wh.req("DELETE", `/api/shipments/${shipmentId}`);
  check("undoing a shipment returns the stock", r.status === 200 && r.json?.batch?.exported === 135);
  r = await wh.req("GET", "/api/shipments");
  check("shipment history no longer lists the undone shipment", !r.json.shipments.some((s) => s.id === shipmentId) && r.json.shipments.length >= 3);

  // ───── user administration ─────
  r = await admin.req("PATCH", "/api/users/1", { active: false });
  check("admin cannot disable their own account → 400", r.status === 400);
  const qcUser = (await admin.req("GET", "/api/users")).json.users.find((u) => u.username === "inspector");
  r = await admin.req("PATCH", `/api/users/${qcUser.id}`, { active: false });
  check("admin disables a user", r.status === 200 && r.json?.user?.active === false);
  r = await qc.req("GET", "/api/batches");
  check("disabled user's session is revoked → 401", r.status === 401);
  r = await admin.req("POST", `/api/users/${qcUser.id}/password`, { password: "Zq9-bright-lamp-77" });
  check("admin resets a password", r.status === 204);
  r = await admin.req("POST", "/api/users/1/password", { password: "Zq9-bright-lamp-77" });
  check("admin cannot reset their own password here → 400", r.status === 400);

  // ───── own password ─────
  r = await ws.req("POST", "/api/auth/password", { currentPassword: "Xk7-quiet-river-84", newPassword: "short" });
  check("short new password → 400", r.status === 400);
  r = await ws.req("POST", "/api/auth/password", { currentPassword: "wrong", newPassword: "Wp3-calm-stone-88" });
  check("wrong current password → 401", r.status === 401);
  r = await ws.req("POST", "/api/auth/password", { currentPassword: "Xk7-quiet-river-84", newPassword: "Xk7-quiet-river-84" });
  check("new password must differ from the current one → 400", r.status === 400);
  r = await ws.req("POST", "/api/auth/password", { currentPassword: "Xk7-quiet-river-84", newPassword: "Wp3-calm-stone-88" });
  check("password change → 204", r.status === 204);
  r = await ws.login("operator", "Wp3-calm-stone-88");
  check("login with the new password works", r.status === 200);

  // ───── audit trail ─────
  const actions = (await admin.req("GET", "/api/audit")).json.audit.map((a) => a.action);
  const expected = ["auth.login", "auth.login_failed", "user.create", "batch.create", "batch.advance", "batch.move_back", "batch.finish_sewing", "defect.add", "defect.remove", "batch.return_to_sewing", "batch.approve", "shipment.create", "shipment.undo", "user.update", "user.password_reset", "auth.password_changed"];
  const missing = expected.filter((a) => !actions.includes(a));
  check("audit log records every action", missing.length === 0, `missing: ${missing.join(", ")}`);

  // ───── persistence across a restart ─────
  await stopServer(server);
  server = startServer();
  await waitForHealth();
  const again = client();
  await again.login("admin", "adm1n-Xk7-quiet-river-42");
  const b = (await again.req("GET", "/api/batches")).json.batches.find((x) => x.id === created.id);
  check("data survives a server restart", !!b && b.stage === "qc" && b.exported === 135 && b.defects.length === 1);

  // ───── demo cleanup and logout ─────
  r = await again.req("POST", "/api/admin/clear-demo");
  check("admin clears the demo data", r.status === 200 && r.json?.deleted === 7);
  r = await again.req("GET", "/api/batches");
  check("only manually created batches remain", r.json.batches.length === 2 && r.json.batches.every((x) => x.origin === "manual"));
  r = await again.req("POST", "/api/auth/logout");
  check("logout → 204", r.status === 204);
  r = await again.req("GET", "/api/auth/me");
  check("after logout /me reports no user", r.status === 200 && r.json?.user === null);

  // ───── backup script ─────
  out = spawnSync(process.execPath, ["dist/backup.js"], { cwd: root, env, encoding: "utf8" });
  const backups = fs.existsSync(env.BACKUP_DIR) ? fs.readdirSync(env.BACKUP_DIR) : [];
  check("backup script writes a compressed copy", out.status === 0 && backups.some((f) => f.endsWith(".db.gz")) && fs.statSync(path.join(env.BACKUP_DIR, backups[0])).size > 0, out.stderr);

  // ───── design intake (machine-to-machine, X-API-Key) ─────
  const intakeKey = cli(["create-api-key", "design-side", "intake"]).stdout.trim();
  const plotterKey = cli(["create-api-key", "plotter-bridge", "plotter"]).stdout.trim();
  check("CLI issues an intake API key", /^atk_[A-Za-z0-9_-]{30,}$/.test(intakeKey));
  check("CLI refuses a duplicate key name", cli(["create-api-key", "design-side", "intake"]).status !== 0);
  const keyList = cli(["list-api-keys"]).stdout;
  check("CLI lists keys without revealing them", /design-side\tintake\tactive/.test(keyList) && !keyList.includes(intakeKey));

  let resp = await postJob(jobParts(), "wrong-key-that-is-long-enough-000");
  check("intake without a valid key → 401", resp.status === 401);
  resp = await postJob(jobParts(), plotterKey);
  check("intake with the plotter key → 401 (wrong scope)", resp.status === 401);

  const body = async (r) => (await r.text()).slice(0, 200);
  resp = await postJob(jobParts().filter((f) => f.name !== "design.pdf"), intakeKey);
  check("missing preview → 422", resp.status === 422, await body(resp));
  resp = await postJob(jobParts().filter((f) => f.name !== "marker.dxf"), intakeKey);
  check("missing cut file → 422", resp.status === 422);
  resp = await postJob([part("job", "job.json", Buffer.from("{not json"), "application/json"), ...jobParts().slice(1)], intakeKey);
  check("job sheet that is not JSON → 422", resp.status === 422);
  resp = await postJob(jobParts({ sizes: { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 } }), intakeKey);
  check("job sheet with no pieces → 422", resp.status === 422);
  resp = await postJob(jobParts({ fabric: { type: "x", colorName: "y", colorHex: "blue", widthCm: 150 } }), intakeKey);
  check("job sheet with a bad colour → 422", resp.status === 422);
  resp = await postJob(jobParts().map((f) => (f.field === "preview" ? { ...f, name: "design.cdr", data: CDR } : f)), intakeKey);
  check("wrong extension for preview → 422", resp.status === 422);
  resp = await postJob(jobParts().map((f) => (f.name === "design.pdf" ? { ...f, data: Buffer.from("this is not a pdf") } : f)), intakeKey);
  check("file content that is not a PDF → 422", resp.status === 422);
  resp = await postJob(jobParts({}, [part("cut", "big.dxf", Buffer.alloc(1_200_000, 0x41), "application/dxf")]), intakeKey);
  check("file over the size limit → 413", resp.status === 413);

  resp = await postJob(jobParts({}, [part("cut", "marker-2.dxf", DXF, "application/dxf"), part("thumbnail", "design.png", PNG, "image/png")]), intakeKey);
  const received = await resp.json();
  check("valid job → 201", resp.status === 201);
  check("response follows the handoff format", /^[0-9a-f]{12}$/.test(received.id) && received.holat === "yangi" && /^\d{4}-\d{2}-\d{2}T.*\+00:00$/.test(received.qabul) && Array.isArray(received.ogohlantirish));
  check(
    "response lists job, preview, both cut files, source and thumbnail",
    JSON.stringify(received.files.map((f) => f.tur)) === JSON.stringify(["job", "preview", "cut", "cut", "source", "thumbnail"]) &&
      received.files[1].nom === "design.pdf" &&
      received.files[2].hajm === DXF.length,
  );

  resp = await postJob(jobParts(), intakeKey);
  const retry = await resp.json();
  check("resending the same design version is not duplicated", resp.status === 200 && retry.id === received.id && retry.ogohlantirish.some((w) => w.includes("allaqachon")));
  resp = await postJob(jobParts({ version: 2 }), intakeKey);
  const v2 = await resp.json();
  check("a new version of the same design is a new job", resp.status === 201 && v2.id !== received.id);

  // ───── design jobs in the Workspace ─────
  await admin.req("PATCH", `/api/users/${qcUser.id}`, { active: true });
  const ws2 = client();
  const qc2 = client();
  await ws2.login("operator", "Wp3-calm-stone-88");
  await qc2.login("inspector", "Zq9-bright-lamp-77");

  r = await admin.req("GET", "/api/design-jobs");
  const jobs = r.json.jobs;
  check("signed-in users see the received jobs", r.status === 200 && jobs.length === 2 && jobs.some((j) => j.id === received.id));
  const job = jobs.find((j) => j.id === received.id);
  check("job carries the job sheet and its files", job.designCode === "TX-2501" && job.sizes.M === 80 && job.fabric.colorHex === "#f1f5f9" && job.files.length === 6);
  const previewFile = job.files.find((f) => f.kind === "preview");
  const cutFiles = job.files.filter((f) => f.kind === "cut");

  r = await admin.req("GET", `/api/design-jobs/${job.id}/files/${previewFile.id}`);
  check("preview downloads with the right type", r.status === 200 && r.headers.get("content-type") === "application/pdf" && r.json === null && r.text.startsWith("%PDF-"));
  r = await admin.req("GET", `/api/design-jobs/${job.id}/files/${cutFiles[0].id}`);
  check("cut file downloads as an attachment", r.status === 200 && r.headers.get("content-disposition")?.startsWith("attachment") && r.text.includes("ENTITIES"));
  r = await admin.req("GET", `/api/design-jobs/${job.id}/files/999999`);
  check("unknown file → 404", r.status === 404);

  r = await wh.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "tayyor" });
  check("warehouse user cannot decide on a design job → 403", r.status === 403);
  r = await admin.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "tayyor" }, { noCsrf: true });
  check("decision without CSRF token → 403", r.status === 403);

  r = await qc2.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "rad" });
  check("rejecting without a reason → 400", r.status === 400);
  r = await qc2.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "rad", note: "Yoqa chizmasi xato" });
  check("QC can reject a job with a reason", r.status === 200 && r.json.job.state === "rad" && r.json.job.decisionNote === "Yoqa chizmasi xato" && r.json.job.decidedBy === "inspector");
  r = await ws2.req("POST", `/api/design-jobs/${job.id}/start`);
  check("a rejected job cannot start production → 409", r.status === 409);
  r = await qc2.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "tayyor", note: "Tekshirildi" });
  check("QC can mark a job ready", r.status === 200 && r.json.job.state === "tayyor");

  r = await ws2.req("POST", `/api/design-jobs/${job.id}/start`);
  check("a ready job starts production", r.status === 201 && r.json.batchId > 0 && r.json.job.batchId === r.json.batchId);
  const startedBatch = (await ws2.req("GET", "/api/batches")).json.batches.find((b) => b.id === r.json.batchId);
  check("the batch is built from the job sheet", startedBatch.code === "TX-2501-1" && startedBatch.model === "Oxford shirt" && startedBatch.qty === 280 && startedBatch.colorHex === "#f1f5f9" && startedBatch.stage === "yangi");
  r = await ws2.req("POST", `/api/design-jobs/${job.id}/start`);
  check("a job cannot start production twice → 409", r.status === 409);
  r = await qc2.req("POST", `/api/design-jobs/${job.id}/decision`, { state: "rad", note: "changed my mind" });
  check("a job in production can no longer be re-decided → 409", r.status === 409);

  // ───── plotter queue and the bridge ─────
  r = await ws2.req("POST", `/api/design-jobs/${job.id}/plotter`, { fileId: previewFile.id });
  check("only cut files can go to the plotter → 404", r.status === 404);
  r = await ws2.req("POST", `/api/design-jobs/${job.id}/plotter`, { fileId: cutFiles[0].id, machine: "Test plotter" });
  check("a cut file is queued for the plotter", r.status === 201 && r.json.job.state === "kesishda");
  const plotterJobId = r.json.plotterJobId;

  let br = await bridge("GET", "/jobs", undefined, plotterKey);
  const queued = JSON.parse(br.text).jobs;
  check("bridge lists the queued cut job", br.status === 200 && queued.length === 1 && queued[0].id === plotterJobId && queued[0].file.name === "marker.dxf" && queued[0].file.sha256.length === 64);
  br = await bridge("GET", "/jobs", undefined, intakeKey);
  check("intake key cannot use the plotter bridge → 401", br.status === 401);
  br = await bridge("GET", "/jobs", undefined, "no-key-at-all-but-long-enough-0000");
  check("bridge without a key → 401", br.status === 401);
  br = await bridge("GET", `/jobs/${plotterJobId}/file`, undefined, plotterKey);
  check("bridge downloads the cut file", br.status === 200 && br.text.includes("ENTITIES") && br.headers.get("content-disposition")?.startsWith("attachment"));
  br = await bridge("POST", `/jobs/${plotterJobId}/result`, { state: "yuborildi", note: "cut ok" }, plotterKey);
  check("bridge reports the cut as sent", br.status === 200);
  r = await admin.req("GET", `/api/design-jobs/${job.id}`);
  check("job is marked done once every cut was sent", r.json.job.state === "bajarildi");
  br = await bridge("POST", `/jobs/${plotterJobId}/result`, { state: "yuborildi" }, plotterKey);
  check("a result cannot be reported twice → 409", br.status === 409);

  r = await ws2.req("POST", `/api/design-jobs/${job.id}/plotter`, { fileId: cutFiles[1].id });
  check("a second marker can be queued", r.status === 201 && r.json.job.state === "kesishda");
  const secondId = r.json.plotterJobId;
  r = await ws2.req("POST", `/api/plotter-jobs/${secondId}/cancel`);
  check("a queued cut can be cancelled", r.status === 200);
  r = await admin.req("GET", `/api/design-jobs/${job.id}`);
  check("cancelling the last queued cut restores the job state", r.json.job.state === "bajarildi");
  r = await admin.req("GET", "/api/plotter-jobs");
  check("plotter job list shows both cuts", r.json.jobs.length === 2 && r.json.jobs.some((p) => p.state === "yuborildi") && r.json.jobs.some((p) => p.state === "bekor"));
  r = await wh.req("POST", `/api/plotter-jobs/${secondId}/retry`);
  check("warehouse user cannot manage the plotter queue → 403", r.status === 403);

  // ───── uploaded file names cannot escape their folder ─────
  // Sent as a raw multipart body, because FormData would clean the file names before they leave the client.
  resp = await postRaw(
    [
      part("job", "job.json", Buffer.from(sheet({ version: 3, files: { preview: "evil.pdf", cut: "marker.dxf", source: "evil.cdr" } })), "application/json"),
      part("preview", "../../evil.pdf", PDF, "application/pdf"),
      part("cut", "marker.dxf", DXF, "application/dxf"),
      part("source", "..\\..\\evil.cdr", CDR),
    ],
    intakeKey,
  );
  const evil = await resp.json();
  check("path segments in file names are stripped", resp.status === 201 && evil.files[1].nom === "evil.pdf" && evil.files[3].nom === "evil.cdr", JSON.stringify(evil).slice(0, 200));

  resp = await postJob(jobParts({ version: 5, files: { preview: "design.pdf", cut: "marker.dxf" } }).filter((f) => f.field !== "source"), intakeKey);
  const noSource = await resp.json();
  r = await admin.req("GET", `/api/design-jobs/${noSource.id}`);
  check("source is optional", r.status === 200 && r.json.job.files.length === 3);

  resp = await postJob(
    [
      part("job", "job.json", Buffer.from(sheet({ version: 4, files: { preview: "design.svg", cut: "marker.dxf" } })), "application/json"),
      part("preview", "design.svg", SVG, "image/svg+xml"),
      part("cut", "marker.dxf", DXF, "application/dxf"),
    ],
    intakeKey,
  );
  const svgJob = await resp.json();
  const svgFile = (await admin.req("GET", `/api/design-jobs/${svgJob.id}`)).json.job.files.find((f) => f.kind === "preview");
  r = await admin.req("GET", `/api/design-jobs/${svgJob.id}/files/${svgFile.id}`);
  check("an SVG preview is served with a sandbox policy", r.status === 200 && r.headers.get("content-type") === "image/svg+xml" && (r.headers.get("content-security-policy") ?? "").includes("sandbox"));

  // ───── removing a job (admin) ─────
  r = await ws2.req("DELETE", `/api/design-jobs/${svgJob.id}`);
  check("a workshop user cannot delete a job → 403", r.status === 403);
  r = await wh.req("DELETE", `/api/design-jobs/${svgJob.id}`);
  check("a warehouse user cannot delete a job → 403", r.status === 403);
  r = await admin.req("DELETE", "/api/design-jobs/000000000000");
  check("deleting an unknown job → 404", r.status === 404);
  r = await admin.req("DELETE", `/api/design-jobs/${svgJob.id}`);
  check("admin deletes a job → 204", r.status === 204);
  r = await admin.req("GET", `/api/design-jobs/${svgJob.id}`);
  check("the deleted job is gone", r.status === 404);
  check("its uploaded files are removed from disk", fs.readdirSync(path.join(env.FILES_DIR, "files")).length === fs.readdirSync(path.join(env.FILES_DIR, "files")).filter((f) => !f.endsWith(".svg")).length);

  const actions2 = (await admin.req("GET", "/api/audit")).json.audit.map((a) => a.action);
  const expected2 = ["design_job.received", "design_job.decision", "design_job.start_production", "plotter_job.create", "plotter_job.result", "design_job.delete"];
  const missing2 = expected2.filter((a) => !actions2.includes(a));
  check("audit log records intake, decisions, production and plotter events", missing2.length === 0, `missing: ${missing2.join(", ")}`);

  // ───── brute force (last: it locks this IP for 15 minutes) ─────
  const brute = client();
  let last;
  for (let i = 0; i < 6; i++) last = await brute.login("admin", "nope");
  check("repeated failed logins are rate limited → 429", last.status === 429 && Number(last.headers.get("retry-after")) > 0);
  r = await brute.login("admin", "adm1n-Xk7-quiet-river-42");
  check("rate limit also blocks the correct password", r.status === 429);
} finally {
  await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}

// ───── storage quota: a second server with a 1 MB limit ─────
{
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "texflow-quota-"));
  const env2 = { ...env, DB_PATH: path.join(dir2, "q.db"), FILES_DIR: path.join(dir2, "uploads"), FILES_QUOTA_MB: "1", PORT: "3998" };
  const base2 = "http://127.0.0.1:3998";
  const server2 = spawn(process.execPath, ["dist/index.js"], { cwd: root, env: env2, stdio: ["ignore", "pipe", "pipe"] });
  try {
    for (let i = 0; i < 80; i++) {
      try {
        if ((await fetch(`${base2}/api/health`)).ok) break;
      } catch {
        /* not up yet */
      }
      await sleep(100);
    }
    const key = spawnSync(process.execPath, ["dist/cli.js", "create-api-key", "quota-test", "intake"], { cwd: root, env: env2, encoding: "utf8" }).stdout.trim();
    const big = Buffer.alloc(600_000, 0x41);
    const first = await postJob(jobParts({}, [part("cut", "big.dxf", big, "application/dxf")]), key, base2);
    check("first upload fits the quota → 201", first.status === 201);
    const second = await postJob(jobParts({ version: 2 }, [part("cut", "big.dxf", big, "application/dxf")]), key, base2);
    check("upload beyond the quota → 507", second.status === 507);
    // Memory storage: uploads never touch disk before validation, so the old
    // multer temp directory must not exist at all — and nothing may be left behind.
    const tmpDir = path.join(dir2, "uploads", "tmp");
    const filesLeft = fs.existsSync(tmpDir) ? fs.readdirSync(tmpDir) : [];
    check("a refused upload leaves no temp files behind", filesLeft.length === 0, filesLeft.join(", "));
  } finally {
    await stopServer(server2);
    fs.rmSync(dir2, { recursive: true, force: true });
  }
}

console.log(failed ? `\n${failed} CHECK(S) FAILED` : "\nALL CHECKS PASSED");
process.exit(failed ? 1 : 0);
