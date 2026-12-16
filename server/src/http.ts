/* Shared HTTP plumbing: sessions, authorization, CSRF, audit, errors. */

import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { config } from "./config.js";
import type { Db } from "./db.js";
import { safeEqual, sha256 } from "./security.js";

export type Role = "admin" | "workshop" | "qc" | "warehouse";
export interface AuthUser {
  id: number;
  username: string;
  role: Role;
}
interface AuthSession {
  idHash: string;
  csrfToken: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      session?: AuthSession;
      /** Set for machine-to-machine requests authenticated with an API key. */
      apiKey?: { id: number; name: string };
    }
  }
}

/** The __Host- prefix makes the browser reject the cookie unless it is Secure and Path=/. */
export const sessionCookieName = () => (config.cookieSecure ? "__Host-texflow_sid" : "texflow_sid");

export function clientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  return (first?.trim() || req.socket.remoteAddress || "unknown").slice(0, 64);
}

function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) {
      try {
        return decodeURIComponent(part.slice(eq + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

interface SessionRow {
  id_hash: string;
  csrf_token: string;
  created_at: number;
  expires_at: number;
  id: number;
  username: string;
  role: Role;
}

export const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: "lax" as const,
  path: "/",
});

const FIND_SESSION = `
    SELECT s.id_hash, s.csrf_token, s.created_at, s.expires_at, u.id, u.username, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id_hash = ? AND s.expires_at > ? AND u.active = 1`;
const EXTEND_SESSION = "UPDATE sessions SET expires_at = ? WHERE id_hash = ?";

/** Looks up the session cookie, if any, and attaches the user to the request. */
export function sessionMiddleware(db: Db) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const sid = readCookie(req, sessionCookieName());
    if (sid && sid.length <= 128) {
      const now = Date.now();
      const row = await db.get<SessionRow>(FIND_SESSION, sha256(sid), now);
      if (row) {
        req.user = { id: row.id, username: row.username, role: row.role };
        req.session = { idHash: row.id_hash, csrfToken: row.csrf_token };
        // Idle timeout: renew once less than half the lifetime is left, never past the absolute limit.
        if (row.expires_at - now < config.sessionTtlMs / 2) {
          const expiresAt = Math.min(now + config.sessionTtlMs, row.created_at + config.sessionMaxMs);
          await db.run(EXTEND_SESSION, expiresAt, row.id_hash);
          res.cookie(sessionCookieName(), sid, { ...sessionCookieOptions(), maxAge: expiresAt - now });
        }
      }
    }
    next();
  };
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ error: "Tizimga kiring" });
    return;
  }
  next();
}

/** Admins may do everything; everyone else needs one of the listed roles. */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: "Tizimga kiring" });
      return;
    }
    if (req.user.role !== "admin" && !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Ruxsat yo'q" });
      return;
    }
    next();
  };
}

/** Every state-changing request must come from this site and carry the session's CSRF token. */
export function csrf(req: Request, res: Response, next: NextFunction) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    next();
    return;
  }
  // Behind a reverse proxy (Vercel external rewrite, nginx) Host may be the
  // upstream's address while the browser's Origin names the public site.
  // x-forwarded-host carries the host the visitor actually requested.
  const fwd = req.headers["x-forwarded-host"];
  const forwarded = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0].trim();
  const host = forwarded || req.headers.host;
  const origin = req.headers.origin;
  if (origin && origin !== `${req.protocol}://${host}`) {
    res.status(403).json({ error: "So'rov manbasi noto'g'ri" });
    return;
  }
  const token = req.headers["x-csrf-token"];
  if (!req.session || typeof token !== "string" || !safeEqual(token, req.session.csrfToken)) {
    res.status(403).json({ error: "Xavfsizlik belgisi noto'g'ri" });
    return;
  }
  next();
}

export async function audit(
  db: Db,
  req: Request,
  action: string,
  entity?: string,
  entityId?: number,
  details?: Record<string, unknown>,
) {
  await db.run(
    `
    INSERT INTO audit_log (user_id, username, action, entity, entity_id, details, ip, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    req.user?.id ?? null,
    req.user?.username ?? req.apiKey?.name ?? null,
    action,
    entity ?? null,
    entityId ?? null,
    details ? JSON.stringify(details) : null,
    clientIp(req),
    Date.now(),
  );
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "So'rov noto'g'ri",
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
    return;
  }
  const status = (err as { status?: number } | null)?.status;
  if (typeof status === "number" && status >= 400 && status < 500) {
    res.status(status).json({ error: "So'rov noto'g'ri" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Server xatosi" });
}
