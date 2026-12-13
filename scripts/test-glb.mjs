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

console.log("\n── A. v_neck_sweater.glb (Drive: 18 MB glTF) ──");
const sv = glbOqi("v_neck_sweater.glb");

t("GLB 2.0 konteyneri to'g'ri", () => {
  shart(sv.json.asset?.version === "2.0", "asset.version");
});
t("geometriya bor", () => {
  const g = geometriya(sv.json);
  shart(g.vertex > 1000, "vertex: " + g.vertex);
  shart(g.uchburchak > 10000, "uchburchak: " + g.uchburchak);
  console.log(`     ${g.vertex} vertex · ${g.uchburchak} uchburchak`);
});
t("7 panel saqlangan (Sketchfab Design_Piece)", () => {
  shart(sv.json.meshes.length === 7, "mesh: " + sv.json.meshes.length);
});
t("ortiqcha TEXCOORD to'plamlari olib tashlangan", () => {
  for (const m of sv.json.meshes) {
    for (const p of m.primitives) {
      const attr = Object.keys(p.attributes);
      const tex = attr.filter((a) => a.startsWith("TEXCOORD"));
      shart(tex.length <= 1, `TEXCOORD: ${tex.length} ta — 1 bo'lishi kerak`);
      shart(attr.includes("POSITION"), "POSITION yo'q");
    }
  }
});
t("tekstura joylangan va yaroqli", () => {
  shart(sv.json.images?.length === 1, "images: " + (sv.json.images?.length ?? 0));
  shart(sv.json.images[0].mimeType === "image/jpeg", "JPEG emas");
  const bv = sv.json.bufferViews[sv.json.images[0].bufferView];
  const jpeg = sv.bin.subarray(bv.byteOffset, bv.byteOffset + bv.byteLength);
  shart(jpeg[0] === 0xff && jpeg[1] === 0xd8, "JPEG sarlavhasi noto'g'ri");
  shart(jpeg.length > 5000, "tekstura juda kichik: " + jpeg.length);
});
t("hajm 1,5 MB dan kichik (bundle portlamasin)", () => {
  shart(sv.hajm < 1_500_000, `hajm: ${(sv.hajm/1024).toFixed(0)} kB`);
  console.log(`     ${(sv.hajm/1024).toFixed(0)} kB (Drive ZIP: 18 190 kB — 16× kichik)`);
});

console.log("\n── B. puffer_jacket.glb (Drive: 92 MB FBX) ──");
const pf = glbOqi("puffer_jacket.glb");

t("GLB 2.0 konteyneri to'g'ri", () => {
  shart(pf.json.asset?.version === "2.0", "asset.version");
});
t("FBX geometriyasi butun (hujjat 'buzilgan' degan edi)", () => {
  const g = geometriya(pf.json);
  shart(g.vertex > 3000, "vertex: " + g.vertex);
  shart(g.uchburchak > 5000, "uchburchak: " + g.uchburchak);
  console.log(`     ${g.vertex} vertex · ${g.uchburchak} uchburchak`);
});
t("normal mavjud (yorug'lik to'g'ri)", () => {
  const p = pf.json.meshes[0].primitives[0];
  shart(p.attributes.NORMAL !== undefined, "NORMAL yo'q");
});
t("o'lcham 1.4 m atrofida (kamera sig'adi)", () => {
  const pos = pf.json.accessors[pf.json.meshes[0].primitives[0].attributes.POSITION];
  const balandlik = pos.max[1] - pos.min[1];
  shart(balandlik > 1.2 && balandlik < 1.8, "balandlik: " + balandlik.toFixed(2) + " m");
  console.log(`     balandlik: ${balandlik.toFixed(2)} m`);
});
t("hajm 300 kB dan kichik", () => {
  shart(pf.hajm < 300_000, `${(pf.hajm/1024).toFixed(0)} kB`);
  console.log(`     ${(pf.hajm/1024).toFixed(0)} kB (Drive ZIP: 92 420 kB — 500× kichik)`);
});

console.log("\n── C. Umumiy chegaralar ──");
t("jami hajm 1,5 MB dan kichik", () => {
  const j = sv.hajm + pf.hajm;
  shart(j < 1_500_000, (j/1024).toFixed(0) + " kB");
});
t("model reyestri kodda to'g'ri", () => {
  const src = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");
  shart(src.includes("/models/v_neck_sweater.glb"), "sviter manzili yo'q");
  shart(src.includes("/models/puffer_jacket.glb"), "puffer manzili yo'q");
  shart(src.includes("GLTFLoader"), "GLTFLoader import yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
