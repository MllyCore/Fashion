#!/usr/bin/env node
/**
 * ATELIER.OS — Three.js xavfsizlik tekshiruvi
 * ============================================
 * Three.js da `position`, `rotation`, `quaternion`, `scale`, `matrix`
 * read-only (Object.defineProperties orqali, writable: false).
 *
 * Ular `Object.assign(mesh, { position: ... })` bilan yozilsa brauzerda
 * "Attempted to assign to readonly property" xatosi beradi va butun
 * sahifa crash bo'ladi (hook tartibi buziladi).
 *
 * To'g'ri usul: `mesh.position.set(x, y, z)`.
 *
 * Bu skript CI da ishlaydi — bunday xato main ga tushmasin.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const READONLY = ["position", "rotation", "quaternion", "scale", "matrix", "matrixWorld", "modelViewMatrix", "normalMatrix"];
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".vercel"]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

const files = walk("src");
const xatolar = [];

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const lines = src.split("\n");

  lines.forEach((line, i) => {
    if (!line.includes("Object.assign")) return;

    /* Object.assign(... { position: ... }) shaklini aniqlash */
    for (const prop of READONLY) {
      const re = new RegExp(`${prop}\\s*:\\s*`);
      if (re.test(line) && line.includes("Object.assign")) {
        xatolar.push({
          file: relative(process.cwd(), file),
          line: i + 1,
          code: line.trim().slice(0, 120),
          prop,
        });
      }
    }
  });

  /* To'g'ridan-to'g'ri taqiqlangan assignment: obj.position = {...} */
  lines.forEach((line, i) => {
    for (const prop of READONLY) {
      const re = new RegExp(`\\b\\w+\\.${prop}\\s*=\\s*(new THREE\\.|\\{)`);
      if (re.test(line) && !line.includes("//") && !line.includes("const ")) {
        /* .rotation.y = ... — bu ruxsat etilgan; faqat to'liq obyektni almashtirish xavfli */
        if (/\.(position|scale|quaternion|matrix)\s*=\s*new THREE\.|\.(position|scale|quaternion)\s*=\s*\{/.test(line)) {
          xatolar.push({
            file: relative(process.cwd(), file),
            line: i + 1,
            code: line.trim().slice(0, 120),
            prop,
          });
        }
      }
    }
  });
}

if (xatolar.length) {
  console.error("\n❌ Three.js readonly property xatosi topildi:\n");
  for (const x of xatolar) {
    console.error(`  ${x.file}:${x.line}  (${x.prop})`);
    console.error(`    ${x.code}\n`);
  }
  console.error("To'g'ri usul:");
  console.error("  ❌ Object.assign(mesh, { position: new THREE.Vector3(1,2,3) })");
  console.error("  ✅ mesh.position.set(1, 2, 3)\n");
  process.exit(1);
}

console.log(`✅ Three.js tekshiruvi: ${files.length} fayl, readonly xato yo'q`);
