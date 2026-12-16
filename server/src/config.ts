/* Server configuration — everything comes from environment variables. */

const int = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

/** Vercel's functions runtime has no persistent disk: default to /tmp there. */
const onVercel = process.env.VERCEL === "1" || process.env.VERCEL === "true";

export const config = {
  host: process.env.HOST ?? "127.0.0.1",
  port: int(process.env.PORT, 3000),
  dbPath: process.env.DB_PATH ?? (onVercel ? "/tmp/texflow.db" : "/var/lib/texflow/texflow.db"),
  backupDir: process.env.BACKUP_DIR ?? (onVercel ? "/tmp/backups" : "/var/lib/texflow/backups"),
  /** HTTPS-only cookie. Turn off only for local http testing. */
  cookieSecure: (process.env.COOKIE_SECURE ?? "true") !== "false",
  /** A session lasts this long without activity; active sessions are extended up to sessionMaxMs. */
  sessionTtlMs: int(process.env.SESSION_TTL_HOURS, 12) * 3_600_000,
  sessionMaxMs: int(process.env.SESSION_MAX_DAYS, 7) * 86_400_000,
  /** Insert the demo batches the first time an empty database is opened. */
  seedDemo: (process.env.SEED_DEMO ?? "true") !== "false",
  /** Vercel terminates TLS in front of the function, so trust its forwarded
   * headers (`true` = trust all proxies; the string form only accepts IP/CIDR
   * or the loopback/linklocal/uniquelocal keywords). */
  trustProxy:
    process.env.TRUST_PROXY === undefined
      ? onVercel
        ? true
        : "loopback"
      : ["true", "1"].includes(process.env.TRUST_PROXY)
        ? true
        : ["false", "0"].includes(process.env.TRUST_PROXY)
          ? false
          : process.env.TRUST_PROXY,
  backupKeepDays: int(process.env.BACKUP_KEEP_DAYS, 14),
  /** Root for uploads: stored files go to <root>/files. */
  filesDir: process.env.FILES_DIR ?? (onVercel ? "/tmp/atelier" : "/var/lib/atelier-os"),
  /** Total space uploads may use for this server. */
  filesQuotaMb: int(process.env.FILES_QUOTA_MB, 500),
  maxFileMb: int(process.env.MAX_FILE_MB, 50),
  /** File backend: Blob on Vercel (no disk), the filesystem elsewhere. */
  blobStorage: (process.env.STORAGE ?? (onVercel ? "blob" : "local")) === "blob",
};
