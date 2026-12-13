/* Uploaded design files: stored under generated names, never executed, never served from the public folder. */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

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
export function contentMatches(filePath: string, ext: string): boolean {
  const head = Buffer.alloc(512);
  const fd = fs.openSync(filePath, "r");
  let read = 0;
  try {
    read = fs.readSync(fd, head, 0, head.length, 0);
  } finally {
    fs.closeSync(fd);
  }
  const bytes = head.subarray(0, read);
  if (ext === ".pdf") return bytes.subarray(0, 5).toString("latin1") === "%PDF-";
  if (ext === ".png") return bytes.subarray(0, 8).equals(PNG_MAGIC);
  if (ext === ".svg") {
    const start = bytes.toString("utf8").trimStart().slice(0, 200).toLowerCase();
    return start.startsWith("<?xml") || start.startsWith("<svg") || start.startsWith("<!doctype svg");
  }
  return true;
}

export class FileStore {
  private readonly filesDir: string;
  private readonly tmpDir: string;

  constructor(
    root: string,
    private readonly quotaBytes: number,
    readonly maxFileBytes: number,
  ) {
    this.filesDir = path.join(root, "files");
    this.tmpDir = path.join(root, "tmp");
    fs.mkdirSync(this.filesDir, { recursive: true, mode: 0o700 });
    fs.mkdirSync(this.tmpDir, { recursive: true, mode: 0o700 });
    // Uploads that were in progress when the process stopped.
    for (const stale of fs.readdirSync(this.tmpDir)) fs.rmSync(path.join(this.tmpDir, stale), { force: true });
  }

  get tempDir() {
    return this.tmpDir;
  }

  usage(): number {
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

  hasRoom(bytes: number) {
    return this.usage() + bytes <= this.quotaBytes;
  }

  /** Moves an uploaded temp file into the store and returns its stored name, size and checksum. */
  put(tmpPath: string, originalName: string): { storedName: string; size: number; sha256: string } {
    const ext = extensionOf(originalName).replace(/[^.a-z0-9]/g, "");
    const storedName = `${crypto.randomUUID()}${ext}`;
    const hash = crypto.createHash("sha256");
    const buffer = Buffer.alloc(1 << 20);
    const fd = fs.openSync(tmpPath, "r");
    let size = 0;
    try {
      let n = 0;
      while ((n = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
        hash.update(buffer.subarray(0, n));
        size += n;
      }
    } finally {
      fs.closeSync(fd);
    }
    const target = path.join(this.filesDir, storedName);
    fs.renameSync(tmpPath, target);
    fs.chmodSync(target, 0o600);
    return { storedName, size, sha256: hash.digest("hex") };
  }

  pathOf(storedName: string) {
    const full = path.join(this.filesDir, path.basename(storedName));
    if (path.dirname(full) !== this.filesDir) throw new Error("bad stored name");
    return full;
  }

  exists(storedName: string) {
    return fs.existsSync(this.pathOf(storedName));
  }

  remove(storedName: string) {
    try {
      fs.rmSync(this.pathOf(storedName), { force: true });
    } catch {
      /* already gone */
    }
  }
}
