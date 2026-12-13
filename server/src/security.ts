/* Password hashing, tokens and the login rate limiter. */

import crypto from "node:crypto";

const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const KEYLEN = 64;

function scrypt(password: string, salt: Buffer, opts = SCRYPT): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, KEYLEN, opts, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/* At most two password hashes at a time: scrypt is deliberately memory-hungry and this is a 1 GB box. */
const MAX_HASHING = 2;
let hashing = 0;
const waiting: (() => void)[] = [];
async function withSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (hashing >= MAX_HASHING) await new Promise<void>((resolve) => waiting.push(resolve));
  hashing++;
  try {
    return await fn();
  } finally {
    hashing--;
    waiting.shift()?.();
  }
}

export function hashPassword(password: string): Promise<string> {
  return withSlot(async () => {
    const salt = crypto.randomBytes(16);
    const key = await scrypt(password, salt);
    return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${key.toString("base64")}`;
  });
}

export function verifyPassword(password: string, stored: string): Promise<boolean> {
  return withSlot(async () => {
    const parts = stored.split("$");
    if (parts.length !== 6 || parts[0] !== "scrypt") return false;
    const [, n, r, p, saltB64, keyB64] = parts;
    const N = Number(n);
    const rr = Number(r);
    const pp = Number(p);
    if (![N, rr, pp].every((v) => Number.isInteger(v) && v > 0 && v <= 32768)) return false;
    const expected = Buffer.from(keyB64, "base64");
    const key = await scrypt(password, Buffer.from(saltB64, "base64"), { N, r: rr, p: pp, maxmem: 96 * 1024 * 1024 });
    return key.length === expected.length && crypto.timingSafeEqual(key, expected);
  });
}

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

/* ——— Password policy ——— */

/* Common passwords that are long enough to pass the length rule, plus the obvious ones for this site. */
const COMMON_PASSWORDS = new Set([
  "123456789012", "1234567890123", "1234567890ab", "111111111111", "000000000000", "abcdefghijkl", "qwertyuiop12", "qwertyuiop123",
  "qwerty123456", "qwerty1234567", "asdfghjkl123", "asdfghjkl1234", "zxcvbnm12345", "1q2w3e4r5t6y", "1qaz2wsx3edc", "qazwsxedcrfv",
  "password1234", "password12345", "password123456", "passw0rd1234", "p@ssw0rd1234", "pass1234pass", "test1234test", "qwer1234qwer",
  "asdf1234asdf", "zxcv1234zxcv", "welcome1234", "welcome12345", "welcome123456", "letmein12345", "letmein123456", "changeme1234",
  "iloveyou1234", "iloveyou12345", "sunshine1234", "princess1234", "football1234", "baseball1234", "trustno12345", "monkey1234567",
  "dragon1234567", "master1234567", "shadow1234567", "michael123456", "jennifer12345", "jordan1234567", "hunter1234567", "harley1234567",
  "ranger1234567", "buster1234567", "soccer1234567", "hockey1234567", "batman1234567", "superman12345", "charlie12345", "andrew1234567",
  "joshua1234567", "maggie1234567", "mustang12345", "access1234567", "computer12345", "internet12345", "server1234567", "network12345",
  "database1234", "administrator", "administrator1", "admin12345678", "admin123456789", "admin@123456", "admin123456!", "root123456789",
  "ubuntu1234567", "hello12345678", "abc123456789", "password123!", "password1234!", "qwerty@12345", "welcome@1234", "summer2026!!",
  "winter2026!!", "spring2026!!", "autumn2026!!", "texflow12345", "texflow123456", "texflowfactory", "texflow1234!", "factory12345",
  "atelier12345", "atelier123456", "atelier-os123", "atelieros1234", "atelier2026!!",
  "factory123456", "workshop1234", "workshop12345", "warehouse1234", "warehouse12345", "company12345",
]);

/** Returns a message explaining why the password is not acceptable, or null if it is fine. */
export function passwordProblem(password: string, username?: string): string | null {
  if (password.length < 12) return "Parol kamida 12 ta belgidan iborat bo'lsin";
  if (password.length > 128) return "Parol 128 ta belgidan oshmasin";
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return "Bu parol juda keng tarqalgan, boshqasini tanlang";
  if (lower.includes("atelier") || lower.includes("texflow") || lower.includes("password") || lower.includes("parol")) return "Parol juda oson topiladigan so'zni o'z ichiga olmasin";
  if (username && lower.includes(username.toLowerCase())) return "Parol foydalanuvchi nomini o'z ichiga olmasin";
  if (/(.)\1{5,}/.test(password)) return "Parol ketma-ket bir xil belgilardan iborat bo'lmasin";
  if (new Set(lower).size < 6) return "Parol turli belgilardan iborat bo'lsin";
  return null;
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/* ——— Login rate limiting: 5 failures per 15 minutes, per IP and per username ——— */
const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;
const failures = new Map<string, { count: number; resetAt: number }>();

function prune(now: number) {
  if (failures.size < 500) return;
  for (const [key, entry] of failures) if (entry.resetAt <= now) failures.delete(key);
}

export function loginAllowed(key: string): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  prune(now);
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) return { allowed: true, retryAfter: 0 };
  if (entry.count < MAX_FAILURES) return { allowed: true, retryAfter: 0 };
  return { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}

export function loginFailed(key: string) {
  const now = Date.now();
  const entry = failures.get(key);
  if (!entry || entry.resetAt <= now) failures.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count++;
}

export function loginSucceeded(key: string) {
  failures.delete(key);
}
