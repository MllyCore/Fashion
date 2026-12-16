/* Machine-to-machine authentication with the X-API-Key header. Keys are stored only as hashes. */

import type { NextFunction, Request, Response } from "express";
import type { Db } from "./db.js";
import { sha256 } from "./security.js";

export type ApiScope = "intake" | "plotter";

interface ApiKeyRow {
  id: number;
  name: string;
  last_used_at: number | null;
}

const FIND = "SELECT id, name, last_used_at FROM api_keys WHERE key_hash = ? AND scope = ? AND active = 1";
const TOUCH = "UPDATE api_keys SET last_used_at = ? WHERE id = ?";

/** Accepts the request only if the key exists, is active and has the required scope. */
export function apiKeyAuth(db: Db, scope: ApiScope) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = req.headers["x-api-key"];
    if (typeof key !== "string" || key.length < 20 || key.length > 200) {
      res.status(401).json({ error: "API kalit noto'g'ri" });
      return;
    }
    const row = await db.get<ApiKeyRow>(FIND, sha256(key), scope);
    if (!row) {
      res.status(401).json({ error: "API kalit noto'g'ri" });
      return;
    }
    const now = Date.now();
    if (!row.last_used_at || now - row.last_used_at > 300_000) await db.run(TOUCH, now, row.id);
    req.apiKey = { id: row.id, name: row.name };
    next();
  };
}
