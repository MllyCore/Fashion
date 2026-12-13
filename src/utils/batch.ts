import type { Batch } from "../services/factoryApi";

/** Qidiruv: partiya kodi, model yoki rang bo'yicha (bo'sh qidiruv — hammasi) */
export function matchesBatch(b: Pick<Batch, "code" | "model"> & { color?: string }, q: string) {
  const s = q.trim().toLowerCase();
  return !s || b.code.toLowerCase().includes(s) || b.model.toLowerCase().includes(s) || (b.color ?? "").toLowerCase().includes(s);
}
