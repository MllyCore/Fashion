/* Server configuration — everything comes from environment variables. */

const int = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

export const config = {
  host: process.env.HOST ?? "127.0.0.1",
  port: int(process.env.PORT, 3000),
  dbPath: process.env.DB_PATH ?? "/var/lib/texflow/texflow.db",
  backupDir: process.env.BACKUP_DIR ?? "/var/lib/texflow/backups",
  /** HTTPS-only cookie. Turn off only for local http testing. */
  cookieSecure: (process.env.COOKIE_SECURE ?? "true") !== "false",
  /** A session lasts this long without activity; active sessions are extended up to sessionMaxMs. */
  sessionTtlMs: int(process.env.SESSION_TTL_HOURS, 12) * 3_600_000,
  sessionMaxMs: int(process.env.SESSION_MAX_DAYS, 7) * 86_400_000,
  /** Insert the demo batches the first time an empty database is opened. */
  seedDemo: (process.env.SEED_DEMO ?? "true") !== "false",
  trustProxy: process.env.TRUST_PROXY ?? "loopback",
  backupKeepDays: int(process.env.BACKUP_KEEP_DAYS, 14),
  /** Root for uploads: stored files go to <root>/files, uploads in progress to <root>/tmp. */
  filesDir: process.env.FILES_DIR ?? "/var/lib/atelier-os",
  /** Total space uploads may use on this server. */
  filesQuotaMb: int(process.env.FILES_QUOTA_MB, 500),
  maxFileMb: int(process.env.MAX_FILE_MB, 50),
};
