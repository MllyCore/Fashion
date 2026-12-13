/* Authentication: login, logout, current session, own password. */

import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import type { Db } from "../db.js";
import { audit, clientIp, csrf, requireAuth, sessionCookieName, sessionCookieOptions, type Role } from "../http.js";
import { hashPassword, loginAllowed, loginFailed, loginSucceeded, passwordProblem, randomToken, sha256, verifyPassword } from "../security.js";

const loginSchema = z
  .object({
    username: z.string().trim().toLowerCase().min(1).max(32),
    password: z.string().min(1).max(128),
  })
  .strict();

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z.string().min(12, "Yangi parol kamida 12 ta belgidan iborat bo'lsin").max(128),
  })
  .strict();

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  role: Role;
  active: number;
}

export const publicUser = (u: UserRow) => ({ id: u.id, username: u.username, role: u.role });

/* Compared against when the username is unknown, so a wrong username costs the same time as a wrong password. */
let dummyHash: Promise<string> | undefined;
const dummy = () => (dummyHash ??= hashPassword(randomToken(24)));

export function authRouter(db: Db) {
  const r = Router();
  const cookieOptions = sessionCookieOptions;

  r.post("/login", async (req, res) => {
    const { username, password } = loginSchema.parse(req.body);
    const ipKey = `ip:${clientIp(req)}`;
    const userKey = `user:${username}`;

    for (const key of [ipKey, userKey]) {
      const gate = loginAllowed(key);
      if (!gate.allowed) {
        res.setHeader("Retry-After", String(gate.retryAfter));
        res.status(429).json({ error: "Juda ko'p urinish. Keyinroq qayta urinib ko'ring." });
        return;
      }
    }

    const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as unknown as UserRow | undefined;
    const ok = await verifyPassword(password, row ? row.password_hash : await dummy());
    if (!row || !ok || row.active !== 1) {
      loginFailed(ipKey);
      loginFailed(userKey);
      req.user = undefined;
      audit(db, req, "auth.login_failed", "user", row?.id, { username });
      res.status(401).json({ error: "Foydalanuvchi nomi yoki parol noto'g'ri" });
      return;
    }

    loginSucceeded(ipKey);
    loginSucceeded(userKey);
    const now = Date.now();
    const sid = randomToken();
    const csrfToken = randomToken();
    db.prepare(`
      INSERT INTO sessions (id_hash, user_id, csrf_token, created_at, expires_at, ip, user_agent)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
      sha256(sid),
      row.id,
      csrfToken,
      now,
      now + config.sessionTtlMs,
      clientIp(req),
      String(req.headers["user-agent"] ?? "").slice(0, 200),
    );
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, row.id);

    req.user = publicUser(row);
    audit(db, req, "auth.login", "user", row.id);
    res.cookie(sessionCookieName(), sid, { ...cookieOptions(), maxAge: config.sessionTtlMs });
    res.json({ user: req.user, csrfToken });
  });

  r.post("/logout", requireAuth, csrf, (req, res) => {
    db.prepare("DELETE FROM sessions WHERE id_hash = ?").run(req.session!.idHash);
    audit(db, req, "auth.logout", "user", req.user!.id);
    res.clearCookie(sessionCookieName(), cookieOptions());
    res.status(204).end();
  });

  /* Answers "am I signed in?" without an error, so the login page loads cleanly. */
  r.get("/me", (req, res) => {
    res.json(req.user ? { user: req.user, csrfToken: req.session!.csrfToken } : { user: null, csrfToken: null });
  });

  r.post("/password", requireAuth, csrf, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const problem = passwordProblem(newPassword, req.user!.username);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    if (currentPassword === newPassword) {
      res.status(400).json({ error: "Yangi parol eskisidan farq qilishi kerak" });
      return;
    }
    const row = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as unknown as UserRow;
    if (!(await verifyPassword(currentPassword, row.password_hash))) {
      res.status(401).json({ error: "Joriy parol noto'g'ri" });
      return;
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(await hashPassword(newPassword), row.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND id_hash != ?").run(row.id, req.session!.idHash);
    audit(db, req, "auth.password_changed", "user", row.id);
    res.status(204).end();
  });

  return r;
}
