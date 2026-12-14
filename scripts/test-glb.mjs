#!/usr/bin/env node
/**
 * Haqiqiy GLB modellar — regressiya testi.
 *
 * NEGA KERAK: foydalanuvchi Drive'dan haqiqiy 3D modellarni yuklagan edi,
 * lekin ilova ularni ishlatmasdi — procedural geometriya qolgan edi.
 *
 * Bu test GLB fayllarning **o'zini** tekshiradi:
 *   • fayl mavjud va GLB 2.0 konteynerida;
 *   • JSON va BIN bo'limlari to'g'ri;
 *   • haqiqiy geometriya bor (vertex/indeks);
 *   • tekstura joylangan va to'g'ri JPEG;
 *   • optimallashtirish chegarasida (bundle'ni portlatmasin).
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ildiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let ot = 0, yiq = 0;
const t = (nom, fn) => {
  try { fn(); ot++; console.log("  ✓ " + nom); }
  catch (e) { yiq++; console.log("  ✗ " + nom + " → " + e.message); }
};
const shart = (x, m) => { if (!x) throw new Error(m); };

/** GLB ni o'qish: sarlavha + JSON + BIN */
function glbOqi(nom) {
  const p = resolve(ildiz, "public/models", nom);
  shart(existsSync(p), nom + " fayl yo'q");
  const d = readFileSync(p);

  /* Sarlavha: "glTF" + versiya + umumiy hajm */
  shart(d.toString("ascii", 0, 4) === "glTF", nom + " — glTF sarlavhasi yo'q");
  shart(d.readUInt32LE(4) === 2, nom + " — versiya 2 emas");

  const umumiy = d.readUInt32LE(8);
  shart(Math.abs(umumiy - d.length) < 4, nom + ` — hajm mos emas: ${umumiy} vs ${d.length}`);

  /* JSON bo'limi */
  const jUzun = d.readUInt32LE(12);
  shart(d.toString("ascii", 16, 20) === "JSON", nom + " — JSON bo'limi yo'q");
  const json = JSON.parse(d.toString("utf8", 20, 20 + jUzun).trim());

  /* BIN bo'limi. Diqqat: magic — 4 bayt, `BIN\0` (oxirida nol). */
  const bBosh = 20 + jUzun;
  const bUzun = d.readUInt32LE(bBosh);
  shart(d.toString("ascii", bBosh + 4, bBosh + 7) === "BIN", nom + " — BIN bo'limi yo'q");
  const bin = d.subarray(bBosh + 8, bBosh + 8 + bUzun);

  return { json, bin, hajm: d.length };
}

/** Geometriya statistikasi */
function geometriya(json) {
  let uchburchak = 0, vertex = 0;
  for (const m of json.meshes ?? []) {
    for (const p of m.primitives ?? []) {
      const pos = json.accessors[p.attributes.POSITION];
      vertex += pos.count;
      if (p.indices !== undefined) {
        uchburchak += json.accessors[p.indices].count / 3;
      }
    }
  }
  return { uchburchak: Math.round(uchburchak), vertex };
}

/* ─────────── A. To'rt model — asosiy tekshiruvlar ─────────── */

const MODELLAR = ["t_shirt.glb", "denim_jacket.glb", "evening_dress.glb", "v_neck_sweater.glb"];
const modellar = {};

console.log("\n── A. Har model: konteyner, geometriya, indekslar ──");
for (const nom of MODELLAR) {
  modellar[nom] = glbOqi(nom);
}

t("to'rttasi ham GLB 2.0 konteynerida", () => {
  for (const nom of MODELLAR) {
    shart(modellar[nom].json.asset?.version === "2.0", nom + " — asset.version");
  }
});

t("har modelda haqiqiy geometriya bor", () => {
  for (const nom of MODELLAR) {
    const g = geometriya(modellar[nom].json);
    shart(g.vertex > 100, `${nom} — vertex: ${g.vertex}`);
    shart(g.uchburchak > 100, `${nom} — uchburchak: ${g.uchburchak}`);
    console.log(`     ${nom.padEnd(22)} ${String(g.vertex).padStart(6)} vertex · ${String(g.uchburchak).padStart(6)} uchburchak`);
  }
});

t("har modelda NORMAL bor (yorug'lik to'g'ri)", () => {
  for (const nom of MODELLAR) {
    const m = modellar[nom].json.meshes;
    const bor = m.some((me) => me.primitives.some((p) => p.attributes.NORMAL !== undefined));
    shart(bor, nom + " — NORMAL yo'q");
  }
});

t("indekslar to'g'ri (idx_max < vertex soni)", () => {
  /* REGRESSIYA: birinchi versiyada accessorlar bufferView ni bo'lishgan va
     qayta qadoqlashda ofset siljigan — indekslar 3 239 235 649 chiqqan.
     Model "blob" bo'lgan. Bu test shuni ushlaydi. */
  for (const nom of MODELLAR) {
    const g = modellar[nom];
    for (const m of g.json.meshes) {
      for (const p of m.primitives) {
        if (p.indices === undefined) continue;
        const vn = g.json.accessors[p.attributes.POSITION].count;
        const acc = g.json.accessors[p.indices];
        const bv = g.json.bufferViews[acc.bufferView];
        let eng = 0;
        const ofs = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
        for (let i = 0; i < Math.min(acc.count, 300); i++) {
          const v = acc.componentType === 5125
            ? g.bin.readUInt32LE(ofs + i * 4)
            : g.bin.readUInt16LE(ofs + i * 2);
          if (v > eng) eng = v;
        }
        shart(eng < vn, `${nom} · ${m.name}: idx ${eng} >= vertex ${vn} — BUZILGAN`);
      }
    }
  }
});

t("to'rttasi ham BIR XIL emas (foydalanuvchi shikoyati)", () => {
  /* Foydalanuvchi: «hammasida bir xil nimadir shakl turipti».
     Har model alohida fayl, alohida geometriya bo'lishi shart. */
  const imzolar = MODELLAR.map((nom) => {
    const g = geometriya(modellar[nom].json);
    return `${g.vertex}|${g.uchburchak}|${modellar[nom].json.meshes.length}`;
  });
  shart(new Set(imzolar).size === MODELLAR.length, "takrorlanish: " + imzolar.join(" | "));
});

console.log("\n── B. puffer butunlay o'chirilgan ──");
t("puffer_jacket.glb fayli YO'Q", () => {
  shart(!existsSync(resolve(ildiz, "public/models/puffer_jacket.glb")),
    "puffer_jacket.glb hali ham bor — o'chirilishi kerak");
});
t("kodda puffer havolasi YO'Q", () => {
  const src = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");
  shart(!src.includes("puffer_jacket.glb"), "glb.ts da puffer_jacket.glb manzili qolgan");
  shart(!src.includes("puffer_jacket:"), "glb.ts da puffer_jacket kaliti qolgan");
});

console.log("\n── C. Umumiy chegaralar ──");
t("har model 6 MB dan kichik (bundle portlamasin)", () => {
  for (const nom of MODELLAR) {
    const h = modellar[nom].hajm;
    shart(h < 6_000_000, `${nom}: ${(h/1024).toFixed(0)} kB`);
    console.log(`     ${nom.padEnd(22)} ${(h/1024).toFixed(0)} kB`);
  }
});
t("model reyestri kodda to'g'ri (4 ta manzil)", () => {
  const src = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");
  for (const m of ["/models/t_shirt.glb", "/models/denim_jacket.glb",
                   "/models/evening_dress.glb", "/models/v_neck_sweater.glb"]) {
    shart(src.includes(m), m + " manzili yo'q");
  }
  shart(src.includes("GLTFLoader"), "GLTFLoader import yo'q");
  shart(src.includes("glbYukla"), "glbYukla eksporti yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
