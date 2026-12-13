/* User administration — admins only. */

import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db.js";
import { audit, requireRole } from "../http.js";
import { hashPassword, passwordProblem } from "../security.js";

const ROLES = ["admin", "workshop", "qc", "warehouse"] as const;

const createSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9][a-z0-9_.-]{2,31}$/, "Foydalanuvchi nomi: 3–32 ta belgi (harf, raqam, _ . -)"),
    password: z.string().min(12, "Parol kamida 12 ta belgidan iborat bo'lsin").max(128),
    role: z.enum(ROLES),
  })
  .strict();

const updateSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    active: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.role !== undefined || v.active !== undefined, { message: "O'zgarish ko'rsatilmagan" });

const resetSchema = z.object({ password: z.string().min(12, "Parol kamida 12 ta belgidan iborat bo'lsin").max(128) }).strict();

const idParam = z.coerce.number().int().positive();

interface UserListRow {
  id: number;
  username: string;
  role: (typeof ROLES)[number];
  active: number;
  created_at: number;
  last_login_at: number | null;
}

export function usersRouter(db: Db) {
  const r = Router();
  r.use(requireRole("admin"));

  r.get("/", (_req, res) => {
    const rows = db
      .prepare("SELECT id, username, role, active, created_at, last_login_at FROM users ORDER BY id")
      .all() as unknown as UserListRow[];
    res.json({
      users: rows.map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        active: u.active === 1,
        createdAt: u.created_at,
        lastLoginAt: u.last_login_at,
      })),
    });
  });

  r.post("/", async (req, res) => {
    const body = createSchema.parse(req.body);
    if (db.prepare("SELECT 1 FROM users WHERE username = ?").get(body.username)) {
      res.status(409).json({ error: "Bu foydalanuvchi nomi band" });
      return;
    }
    const problem = passwordProblem(body.password, body.username);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    const result = db
      .prepare("INSERT INTO users (username, password_hash, role, active, created_at) VALUES (?, ?, ?, 1, ?)")
      .run(body.username, await hashPassword(body.password), body.role, Date.now());
    const id = Number(result.lastInsertRowid);
    audit(db, req, "user.create", "user", id, { username: body.username, role: body.role });
    res.status(201).json({ user: { id, username: body.username, role: body.role, active: true, createdAt: Date.now(), lastLoginAt: null } });
  });

  r.patch("/:id", (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = updateSchema.parse(req.body);
    const target = db.prepare("SELECT id, username, role, active FROM users WHERE id = ?").get(id) as
      | { id: number; username: string; role: string; active: number }
      | undefined;
    if (!target) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    if (id === req.user!.id && (body.role !== undefined || body.active === false)) {
      res.status(400).json({ error: "O'z hisobingizning roli yoki holatini o'zgartira olmaysiz" });
      return;
    }
    const role = body.role ?? target.role;
    const active = body.active === undefined ? target.active : body.active ? 1 : 0;
    db.prepare("UPDATE users SET role = ?, active = ? WHERE id = ?").run(role, active, id);
    if (active === 0) db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    audit(db, req, "user.update", "user", id, { role, active: active === 1 });
    res.json({ user: { id, username: target.username, role, active: active === 1 } });
  });

  r.post("/:id/password", async (req, res) => {
    const id = idParam.parse(req.params.id);
    const body = resetSchema.parse(req.body);
    if (id === req.user!.id) {
      res.status(400).json({ error: "O'z parolingizni 'Parol' bo'limida o'zgartiring" });
      return;
    }
    const target = db.prepare("SELECT username FROM users WHERE id = ?").get(id) as { username: string } | undefined;
    if (!target) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    const problem = passwordProblem(body.password, target.username);
    if (problem) {
      res.status(400).json({ error: problem });
      return;
    }
    const result = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(await hashPassword(body.password), id);
    if (Number(result.changes) === 0) {
      res.status(404).json({ error: "Topilmadi" });
      return;
    }
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(id);
    audit(db, req, "user.password_reset", "user", id);
    res.status(204).end();
  });

  return r;
}
