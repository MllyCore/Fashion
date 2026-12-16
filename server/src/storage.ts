/* Uploaded design files: stored under generated names, never executed, never
 * served from the public folder.
 *
 * Two backends behind one interface: the local filesystem (VPS, tests) and
 * Vercel Blob (the functions runtime has no persistent disk).
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { config } from "./config.js";

export type FileKind = "job" | "preview" | "cut" | "source" | "thumbnail";

export const ALLOWED_EXTENSIONS: Record<Exclude<FileKind, "job">, string[]> = {
  preview: [".pdf", ".svg"],
  cut: [".dxf", ".plt"],
  source: [".cdr", ".ai", ".eps", ".psd"],
  thumbnail: [".png"],
};

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".dxf": "application/dxf",
  ".plt": "application/plt",
  ".png": "image/png",
};

export const mimeFor = (name: string) => MIME[path.extname(name).toLowerCase()] ?? "application/octet-stream";
export const extensionOf = (name: string) => path.extname(name).toLowerCase();

/** Keeps the visible file name harmless: no path segments (either separator style), no control characters, no leading dots. */
export function safeFileName(name: string): string {
  const base = path.posix
    .basename(name.replace(/\\/g, "/"))
    .replace(/[^\w.\- ()]/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);
  return base || "file";
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Content check for the formats that get rendered. Other formats are stored as opaque files. */
export function contentMatches(data: Buffer, ext: string): boolean {
  const bytes = data.subarray(0, 512);
  if (ext === ".pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
  if (ext === ".png") return bytes.subarray(0, 8).equals(PNG_MAGIC);
  if (ext === ".svg") {
    const start = bytes.toString("utf8").trimStart().slice(0, 200).toLowerCase();
    return start.startsWith("<?xml") || start.startsWith("<svg") || start.startsWith("<!doctype svg");
  }
  return true;
}

export interface StoredFile {
  storedName: string;
  size: number;
  sha256: string;
}

export interface FileStore {
  readonly maxFileBytes: number;
  /** Stores an uploaded file and returns its stored name, size and checksum. */
  put(data: Buffer, originalName: string): Promise<StoredFile>;
  exists(storedName: string): Promise<boolean>;
  remove(storedName: string): Promise<void>;
  /** Bytes currently stored. */
  usage(): Promise<number>;
  hasRoom(bytes: number): Promise<boolean>;
  /** Readable stream of the stored file; rejects when it does not exist. */
  open(storedName: string): Promise<Readable>;
}

class LocalFileStore implements FileStore {
  private readonly filesDir: string;

  constructor(
    root: string,
    private readonly quotaBytes: number,
    readonly maxFileBytes: number,
  ) {
    this.filesDir = path.join(root, "files");
    fs.mkdirSync(this.filesDir, { recursive: true, mode: 0o700 });
  }

  private pathOf(storedName: string) {
    const full = path.join(this.filesDir, path.basename(storedName));
    if (path.dirname(full) !== this.filesDir) throw new Error("bad stored name");
    return full;
  }

  async put(data: Buffer, originalName: string): Promise<StoredFile> {
    const ext = extensionOf(originalName).replace(/[^.a-z0-9]/g, "");
    const storedName = `${crypto.randomUUID()}${ext}`;
    fs.writeFileSync(this.pathOf(storedName), data, { mode: 0o600 });
    return { storedName, size: data.length, sha256: crypto.createHash("sha256").update(data).digest("hex") };
  }

  async exists(storedName: string): Promise<boolean> {
    return fs.existsSync(this.pathOf(storedName));
  }

  async remove(storedName: string): Promise<void> {
    try {
      fs.rmSync(this.pathOf(storedName), { force: true });
    } catch {
      /* already gone */
    }
  }

  async usage(): Promise<number> {
    let total = 0;
    for (const name of fs.readdirSync(this.filesDir)) {
      try {
        total += fs.statSync(path.join(this.filesDir, name)).size;
      } catch {
        /* removed meanwhile */
      }
    }
    return total;
  }

  async hasRoom(bytes: number): Promise<boolean> {
    return (await this.usage()) + bytes <= this.quotaBytes;
  }

  async open(storedName: string): Promise<Readable> {
    const target = this.pathOf(storedName);
    if (!fs.existsSync(target)) throw new Error("file not found");
    return fs.createReadStream(target);
  }
}

class BlobFileStore implements FileStore {
  private readonly prefix = "design-files/";

  constructor(
    private readonly quotaBytes: number,
    readonly maxFileBytes: number,
  ) {}

  async put(data: Buffer, originalName: string): Promise<StoredFile> {
    const { put } = await import("@vercel/blob");
    const ext = extensionOf(originalName).replace(/[^.a-z0-9]/g, "");
    const storedName = `${crypto.randomUUID()}${ext}`;
    await put(this.prefix + storedName, data, { access: "public", contentType: mimeFor(originalName) });
    return { storedName, size: data.length, sha256: crypto.createHash("sha256").update(data).digest("hex") };
  }

  async exists(storedName: string): Promise<boolean> {
    const { head } = await import("@vercel/blob");
    try {
      await head(this.prefix + storedName);
      return true;
    } catch {
      return false;
    }
  }

  async remove(storedName: string): Promise<void> {
    const { del } = await import("@vercel/blob");
    try {
      await del(this.prefix + storedName);
    } catch {
      /* already gone */
    }
  }

  async usage(): Promise<number> {
    const { list } = await import("@vercel/blob");
    let total = 0;
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: this.prefix, cursor });
      for (const blob of page.blobs) total += blob.size;
      cursor = page.cursor;
    } while (cursor);
    return total;
  }

  async hasRoom(bytes: number): Promise<boolean> {
    return (await this.usage()) + bytes <= this.quotaBytes;
  }

  async open(storedName: string): Promise<Readable> {
    const { head } = await import("@vercel/blob");
    const blob = await head(this.prefix + storedName);
    const res = await fetch(blob.url);
    if (!res.ok || !res.body) throw new Error("file not found");
    return Readable.fromWeb(res.body as ReadableStream);
  }
}

export function createFileStore(): FileStore {
  const quotaBytes = config.filesQuotaMb * 1024 * 1024;
  const maxFileBytes = config.maxFileMb * 1024 * 1024;
  if (config.blobStorage) return new BlobFileStore(quotaBytes, maxFileBytes);
  return new LocalFileStore(config.filesDir, quotaBytes, maxFileBytes);
}
