/* Design intake: the design side posts finished design packages here.
 * Contract: docs/DESIGN_SIDE_HANDOFF.md — POST /api/v1/jobs, multipart/form-data, X-API-Key header.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import { Router, type Request, type Response } from "express";
import multer, { MulterError } from "multer";
import { z } from "zod";
import { apiKeyAuth } from "../apiKeys.js";
import { inTransaction, type Db } from "../db.js";
import { audit, clientIp } from "../http.js";
import { ALLOWED_EXTENSIONS, FileStore, contentMatches, extensionOf, safeFileName, type FileKind } from "../storage.js";

const pieces = z.number().int().min(0).max(1_000_000);

const jobSheetSchema = z
  .object({
    designCode: z
      .string()
      .trim()
      .min(1)
      .max(40)
      .regex(/^[A-Za-z0-9._-]+$/, "faqat harf, raqam va . _ - belgilaridan iborat bo'lishi kerak"),
    name: z.string().trim().min(1).max(120),
    version: z.number().int().min(1).max(1_000_000),
    designer: z.string().trim().min(1).max(80),
    garmentType: z.enum(["tshirt", "shirt", "jacket"]),
    sizes: z.object({ XS: pieces, S: pieces, M: pieces, L: pieces, XL: pieces, XXL: pieces }),
    fabric: z.object({
      type: z.string().trim().min(1).max(80),
      colorName: z.string().trim().min(1).max(40),
      colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "#RRGGBB ko'rinishida bo'lishi kerak"),
      widthCm: z.number().positive().max(1000),
    }),
    consumption: z.object({
      metersPerUnit: z.number().positive().max(1000),
      wastePercent: z.number().min(0).max(100),
    }),
    marker: z.object({
      ratio: z.string().trim().min(1).max(80),
      lengthMeters: z.number().positive().max(100_000),
    }),
    notes: z.string().max(2000).default(""),
    files: z.object({
      preview: z.string().max(200),
      cut: z.string().max(200),
      source: z.string().max(200).optional(),
    }),
  })
  .strict()
  .refine((sheet) => Object.values(sheet.sizes).some((n) => n > 0), {
    message: "kamida bitta o'lchamda miqdor bo'lishi kerak",
    path: ["sizes"],
  });

const iso = (ms: number) => new Date(ms).toISOString().replace("Z", "+00:00");

/** Everything except the job sheet itself, which is stored separately. */
type PartKind = Exclude<FileKind, "job">;

interface StoredFile {
  kind: FileKind;
  name: string;
  size: number;
  storedName: string;
  sha256: string;
}

export function intakeRouter(db: Db, store: FileStore) {
  const r = Router();

  const upload = multer({
    dest: store.tempDir,
    limits: { fileSize: store.maxFileBytes, files: 30, fields: 0, parts: 40 },
  }).fields([
    { name: "job", maxCount: 1 },
    { name: "preview", maxCount: 1 },
    { name: "cut", maxCount: 20 },
    { name: "source", maxCount: 1 },
    { name: "thumbnail", maxCount: 1 },
  ]);

  const uploaded = (req: Request) => Object.values((req.files ?? {}) as Record<string, Express.Multer.File[]>).flat();
  const discard = (req: Request) => {
    for (const file of uploaded(req)) fs.rmSync(file.path, { force: true });
  };

  r.post(
    "/",
    apiKeyAuth(db, "intake"),
    (req: Request, res: Response, next) => {
      upload(req, res, (err: unknown) => {
        if (!err) {
          next();
          return;
        }
        discard(req);
        if (err instanceof MulterError && err.code === "LIMIT_FILE_SIZE") {
          res.status(413).json({ error: "Fayl hajmi ruxsat etilgandan katta" });
          return;
        }
        if (err instanceof MulterError) {
          res.status(422).json({ error: `Fayllar xatosi: ${err.code}` });
          return;
        }
        next(err);
      });
    },
    (req: Request, res: Response) => {
      const files = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
      const fail = (message: string) => {
        discard(req);
        res.status(422).json({ error: message });
      };

      const jobFile = files.job?.[0];
      if (!jobFile) return fail("job qismi (job.json) yuborilmagan");

      let sheet: z.infer<typeof jobSheetSchema>;
      try {
        sheet = jobSheetSchema.parse(JSON.parse(fs.readFileSync(jobFile.path, "utf8")));
      } catch (err) {
        if (err instanceof z.ZodError) {
          const detail = err.issues.map((i) => `${i.path.join(".") || "job"}: ${i.message}`).join("; ");
          return fail(`job sheet noto'g'ri: ${detail}`);
        }
        return fail("job sheet JSON formatida emas");
      }

      const preview = files.preview?.[0];
      if (!preview) return fail("preview fayli yuborilmagan");
      const cuts = files.cut ?? [];
      if (!cuts.length) return fail("cut fayli yuborilmagan");
      const source = files.source?.[0];
      const thumbnail = files.thumbnail?.[0];

      const parts: [PartKind, Express.Multer.File][] = [
        ["preview", preview],
        ...cuts.map((file): [PartKind, Express.Multer.File] => ["cut", file]),
        ...(source ? [["source", source] as [PartKind, Express.Multer.File]] : []),
        ...(thumbnail ? [["thumbnail", thumbnail] as [PartKind, Express.Multer.File]] : []),
      ];
      for (const [kind, file] of parts) {
        const ext = extensionOf(file.originalname);
        if (!ALLOWED_EXTENSIONS[kind].includes(ext)) {
          return fail(`${kind}: "${safeFileName(file.originalname)}" — ruxsat etilgan kengaytmalar: ${ALLOWED_EXTENSIONS[kind].join(", ")}`);
        }
        if (!contentMatches(file.path, ext)) return fail(`${kind}: fayl mazmuni ${ext} formatiga mos emas`);
      }

      const totalBytes = jobFile.size + parts.reduce((sum, [, file]) => sum + file.size, 0);
      if (!store.hasRoom(totalBytes)) {
        discard(req);
        res.status(507).json({ error: "Serverda fayllar uchun joy qolmadi" });
        return;
      }

      const warnings: string[] = [];
      if (safeFileName(preview.originalname) !== safeFileName(sheet.files.preview)) {
        warnings.push(`preview fayl nomi job sheet'dagi files.preview (${sheet.files.preview}) bilan mos kelmadi`);
      }
      if (!cuts.some((file) => safeFileName(file.originalname) === safeFileName(sheet.files.cut))) {
        warnings.push(`cut fayl nomi job sheet'dagi files.cut (${sheet.files.cut}) bilan mos kelmadi`);
      }
      if (sheet.files.source && (!source || safeFileName(source.originalname) !== safeFileName(sheet.files.source))) {
        warnings.push("source fayl nomi job sheet'dagi files.source bilan mos kelmadi");
      }

      // Idempotent: the same design version sent again (for example after a network retry) is not duplicated.
      const existing = db
        .prepare("SELECT id, state, created_at FROM design_jobs WHERE design_code = ? AND version = ?")
        .get(sheet.designCode, sheet.version) as { id: string; state: string; created_at: number } | undefined;
      if (existing) {
        discard(req);
        const rows = db.prepare("SELECT original_name, kind, size FROM design_job_files WHERE job_id = ? ORDER BY id").all(existing.id) as unknown as {
          original_name: string;
          kind: string;
          size: number;
        }[];
        res.status(200).json({
          id: existing.id,
          holat: existing.state,
          qabul: iso(existing.created_at),
          files: rows.map((f) => ({ nom: f.original_name, tur: f.kind, hajm: f.size })),
          ogohlantirish: ["Bu dizayn versiyasi allaqachon qabul qilingan"],
        });
        return;
      }

      const id = crypto.randomBytes(6).toString("hex");
      const now = Date.now();
      const stored: StoredFile[] = [];
      try {
        stored.push({ kind: "job", name: safeFileName(jobFile.originalname), ...store.put(jobFile.path, "job.json") });
        for (const [kind, file] of parts) {
          stored.push({ kind, name: safeFileName(file.originalname), ...store.put(file.path, file.originalname) });
        }
        inTransaction(db, () => {
          db.prepare(`
            INSERT INTO design_jobs (id, design_code, name, version, designer, garment_type, sizes_json, fabric_json, consumption_json, marker_json, notes, state, source_ip, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'yangi', ?, ?, ?)`).run(
            id,
            sheet.designCode,
            sheet.name,
            sheet.version,
            sheet.designer,
            sheet.garmentType,
            JSON.stringify(sheet.sizes),
            JSON.stringify(sheet.fabric),
            JSON.stringify(sheet.consumption),
            JSON.stringify(sheet.marker),
            sheet.notes,
            clientIp(req),
            now,
            now,
          );
          const insertFile = db.prepare(`
            INSERT INTO design_job_files (job_id, kind, original_name, stored_name, size, sha256, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`);
          for (const file of stored) insertFile.run(id, file.kind, file.name, file.storedName, file.size, file.sha256, now);
        });
      } catch (err) {
        for (const file of stored) store.remove(file.storedName);
        discard(req);
        throw err;
      }

      audit(db, req, "design_job.received", "design_job", undefined, { id, designCode: sheet.designCode, version: sheet.version, files: stored.length });
      res.status(201).json({
        id,
        holat: "yangi",
        qabul: iso(now),
        files: stored.map((f) => ({ nom: f.name, tur: f.kind, hajm: f.size })),
        ogohlantirish: warnings,
      });
    },
  );

  return r;
}
