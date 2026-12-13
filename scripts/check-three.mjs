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

/**
 * Izohlar va satr literallarini bo'sh joy bilan almashtiradi —
 * hujjat izohidagi misollar xato deb hisoblanmasin.
 * Qatorlar soni saqlanadi (xato raqami to'g'ri chiqishi uchun).
 */
function izohlarniOl(satrlar) {
  let blokda = false;
  return satrlar.map((line) => {
    let out = "";
    let i = 0;
    while (i < line.length) {
      if (blokda) {
        const end = line.indexOf("*/", i);
        if (end < 0) { i = line.length; continue; }
        out += " ".repeat(end + 2 - i);
        i = end + 2;
        blokda = false;
        continue;
      }
      const c = line[i], n = line[i + 1];
      if (c === "/" && n === "/") { out += " ".repeat(line.length - i); break; }
      if (c === "/" && n === "*") { blokda = true; out += "  "; i += 2; continue; }
      out += c;
      i++;
    }
    return out;
  });
}

const files = walk("src");
const xatolar = [];

for (const file of files) {
  const src = readFileSync(file, "utf8");
  const lines = izohlarniOl(src.split("\n"));

  /* guard fayli Object.assign ni o'raydi — unda naqsh ataylab bor */
  if (file.endsWith("three-himoya.ts")) continue;

  /* Ko'p qatorli skanerlash: `Object.assign(` chaqiruvini topib,
     balanslangan qavslar ichidagi `position:` kabi kalitlarni izlaymiz.
     Qator-darajali tekshiruv buni o'tkazib yuborardi. */
  let blokda = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (blokda) {
      if (/\*\//.test(line)) blokda = false;
      continue;
    }
    if (/^\s*\/\*/.test(line) && !/\*\//.test(line)) { blokda = true; continue; }
    if (/^\s*\/\//.test(line)) continue;

    const idx = line.indexOf("Object.assign");
    if (idx < 0) continue;
    if (line.slice(0, idx).includes("//")) continue;

    /* `(` dan boshlab balanslangan qavsni topamiz (ko'p qatorli bo'lishi mumkin) */
    let chuqurlik = 0;
    let boshlandi = false;
    let yigindi = "";
    let ichidaSatr = null;
    outer: for (let j = i; j < Math.min(lines.length, i + 40); j++) {
      const q = j === i ? lines[j].slice(idx + "Object.assign".length) : lines[j];
      for (let k = 0; k < q.length; k++) {
        const c = q[k];
        if (ichidaSatr) {
          if (c === "\\") { k++; continue; }
          if (c === ichidaSatr) ichidaSatr = null;
          continue;
        }
        if (c === '"' || c === "'" || c === "`") { ichidaSatr = c; continue; }
        if (c === "(") { chuqurlik++; boshlandi = true; }
        else if (c === ")") { chuqurlik--; if (boshlandi && chuqurlik === 0) break outer; }
        if (boshlandi) yigindi += c;
      }
      if (boshlandi) yigindi += " ";
    }

    if (!boshlandi) continue;

    for (const prop of READONLY) {
      const re = new RegExp(`[{,]\\s*${prop}\\s*:`);
      if (re.test(yigindi)) {
        xatolar.push({
          file: relative(process.cwd(), file),
          line: i + 1,
          code: line.trim().slice(0, 120),
          prop,
        });
      }
    }
  }

  /* To'g'ridan-to'g'ri taqiqlangan assignment: obj.position = new Vector3 */
  lines.forEach((line, i) => {
    if (/\.(position|scale|quaternion|matrix)\s*=\s*(new THREE\.|\{)/.test(line) && !line.trimStart().startsWith("*")) {
      xatolar.push({
        file: relative(process.cwd(), file),
        line: i + 1,
        code: line.trim().slice(0, 120),
        prop: "assignment",
      });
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
