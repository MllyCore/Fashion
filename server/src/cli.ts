/* Server-side admin commands. Passwords are read from TEXFLOW_PASSWORD, never from arguments.
 *
 *   TEXFLOW_PASSWORD='...' node dist/cli.js create-user <username> <role>
 *   TEXFLOW_PASSWORD='...' node dist/cli.js reset-password <username>
 *   node dist/cli.js list-users
 *   node dist/cli.js create-api-key <name> <intake|plotter>   (prints the key once)
 *   node dist/cli.js list-api-keys
 *   node dist/cli.js revoke-api-key <name>
 */

import { config } from "./config.js";
import { openDb } from "./db.js";
import { hashPassword, passwordProblem, randomToken, sha256 } from "./security.js";

const ROLES = ["admin", "workshop", "qc", "warehouse"] as const;
const [command, arg1, arg2] = process.argv.slice(2);
const db = openDb(config.dbPath, false);

function readPassword(username?: string): string {
  const password = process.env.TEXFLOW_PASSWORD ?? "";
  const problem = passwordProblem(password, username);
  if (problem) throw new Error(`TEXFLOW_PASSWORD rejected: ${problem}`);
  return password;
}

function readUsername(): string {
  const username = (arg1 ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username)) throw new Error("username must be 3–32 characters (a-z, 0-9, _ . -)");
  return username;
}

async function main() {
  if (command === "create-user") {
    const username = readUsername();
    const role = arg2 ?? "";
    if (!(ROLES as readonly string[]).includes(role)) throw new Error(`role must be one of: ${ROLES.join(", ")}`);
    if (db.prepare("SELECT 1 FROM users WHERE username = ?").get(username)) throw new Error("user already exists");
    const password = readPassword(username);
    const now = Date.now();
    const result = db
      .prepare("INSERT INTO users (username, password_hash, role, active, created_at) VALUES (?, ?, ?, 1, ?)")
      .run(username, await hashPassword(password), role, now);
    db.prepare("INSERT INTO audit_log (username, action, entity, entity_id, details, ip, created_at) VALUES ('cli', 'user.create', 'user', ?, ?, 'local', ?)")
      .run(Number(result.lastInsertRowid), JSON.stringify({ username, role }), now);
    console.log(`created ${username} (${role})`);
  } else if (command === "reset-password") {
    const username = readUsername();
    const password = readPassword(username);
    const result = db.prepare("UPDATE users SET password_hash = ? WHERE username = ?").run(await hashPassword(password), username);
    if (Number(result.changes) === 0) throw new Error("user not found");
    db.prepare("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)").run(username);
    console.log(`password reset for ${username}`);
  } else if (command === "list-users") {
    const rows = db.prepare("SELECT id, username, role, active, created_at, last_login_at FROM users ORDER BY id").all() as unknown as {
      id: number;
      username: string;
      role: string;
      active: number;
      created_at: number;
      last_login_at: number | null;
    }[];
    for (const u of rows) {
      console.log(`${u.id}\t${u.username}\t${u.role}\t${u.active ? "active" : "disabled"}\tlast login: ${u.last_login_at ? new Date(u.last_login_at).toISOString() : "never"}`);
    }
  } else if (command === "create-api-key") {
    const name = (arg1 ?? "").trim().toLowerCase();
    const scope = arg2 ?? "";
    if (!/^[a-z0-9][a-z0-9_-]{1,39}$/.test(name)) throw new Error("name must be 2–40 characters (a-z, 0-9, _ -)");
    if (scope !== "intake" && scope !== "plotter") throw new Error("scope must be intake or plotter");
    if (db.prepare("SELECT 1 FROM api_keys WHERE name = ?").get(name)) throw new Error("an API key with this name already exists");
    const key = `atk_${randomToken(32)}`;
    db.prepare("INSERT INTO api_keys (name, key_hash, scope, active, created_at) VALUES (?, ?, ?, 1, ?)").run(name, sha256(key), scope, Date.now());
    // Shown once: only its hash is stored.
    console.log(key);
  } else if (command === "list-api-keys") {
    const rows = db.prepare("SELECT id, name, scope, active, created_at, last_used_at FROM api_keys ORDER BY id").all() as unknown as {
      id: number;
      name: string;
      scope: string;
      active: number;
      created_at: number;
      last_used_at: number | null;
    }[];
    for (const k of rows) {
      console.log(`${k.id}\t${k.name}\t${k.scope}\t${k.active ? "active" : "revoked"}\tlast used: ${k.last_used_at ? new Date(k.last_used_at).toISOString() : "never"}`);
    }
  } else if (command === "revoke-api-key") {
    const name = (arg1 ?? "").trim().toLowerCase();
    const result = db.prepare("UPDATE api_keys SET active = 0 WHERE name = ?").run(name);
    if (Number(result.changes) === 0) throw new Error("API key not found");
    console.log(`revoked ${name}`);
  } else {
    throw new Error(
      "usage: cli.js create-user <username> <role> | reset-password <username> | list-users | create-api-key <name> <intake|plotter> | list-api-keys | revoke-api-key <name>",
    );
  }
}

main()
  .catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  })
  .finally(() => db.close());
