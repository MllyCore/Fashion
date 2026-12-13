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
t("hajm 1,2 MB dan kichik (bundle portlamasin)", () => {
  shart(sv.hajm < 1_200_000, `hajm: ${(sv.hajm/1024).toFixed(0)} kB`);
  console.log(`     ${(sv.hajm/1024).toFixed(0)} kB (Drive ZIP: 18 190 kB — 21× kichik)`);
});
t("indekslar to'g'ri (har mesh: idx_max < vertex soni)", () => {
  /* REGRESSIYA: birinchi versiyada accessorlar bufferView ni bo'lishgan va
     qayta qadoqlashda ofset siljigan — indekslar 3 239 235 649 chiqqan.
     Model "blob" bo'lgan. Bu test shuni ushlaydi. */
  for (const m of sv.json.meshes) {
    for (const p of m.primitives) {
      const vn = sv.json.accessors[p.attributes.POSITION].count;
      const bv = sv.json.bufferViews[sv.json.accessors[p.indices].bufferView];
      const acc = sv.json.accessors[p.indices];
      let eng = 0;
      const ofs = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
      for (let i = 0; i < Math.min(acc.count, 300); i++) {
        const v = acc.componentType === 5125
          ? sv.bin.readUInt32LE(ofs + i * 4)
          : sv.bin.readUInt16LE(ofs + i * 2);
        if (v > eng) eng = v;
      }
      shart(eng < vn, `${m.name}: idx ${eng} >= vertex ${vn} — BUZILGAN`);
    }
  }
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
t("geometriya proporsiyasi to'g'ri (inson shakli)", () => {
  /* GLB faylda model 1.15 m da saqlanadi; ilova uni 1.74 m ga
     masshtablaydi (glbBalandlik). Shuning uchun bu yerda **nisbat**
     muhim: tana bo'yi 1.15, kengligi (qo'l yozgan) ~0.80 → nisbat 0.70.
     Blob bo'lsa bu nisbat 1.0 ga yaqinlashadi. */
  const pos = pf.json.accessors[pf.json.meshes[0].primitives[0].attributes.POSITION];
  const b = pos.max[1] - pos.min[1];
  const e = pos.max[0] - pos.min[0];
  const nisbat = e / b;
  shart(b > 1.0 && b < 1.5, `balandlik: ${b.toFixed(2)} m`);
  shart(nisbat > 0.45 && nisbat < 0.95, `kenglik/bo'y nisbati shubhali: ${nisbat.toFixed(2)}`);
  console.log(`     ${b.toFixed(2)} m bo'y · ${e.toFixed(2)} m kenglik · nisbat ${nisbat.toFixed(2)}`);
});
t("hajm 1,6 MB dan kichik", () => {
  shart(pf.hajm < 1_600_000, `${(pf.hajm/1024).toFixed(0)} kB`);
  console.log(`     ${(pf.hajm/1024).toFixed(0)} kB (Drive ZIP: 92 420 kB — 66× kichik)`);
});
t("namuna (sampling) tekshiruvi — uchburchaklar yaroqli", () => {
  /* Har uchburchakning uch indeksi ham vertex sonidan kichik bo'lishi shart */
  const p = pf.json.meshes[0].primitives[0];
  const vn = pf.json.accessors[p.attributes.POSITION].count;
  const acc = pf.json.accessors[p.indices];
  const bv = pf.json.bufferViews[acc.bufferView];
  const ofs = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const qadam = Math.max(3, Math.floor(acc.count / 900) * 3);
  for (let i = 0; i < acc.count - 2; i += qadam) {
    const j = acc.componentType === 5123 ? 2 : 4;
    for (let k = 0; k < 3; k++) {
      const v = j === 4 ? pf.bin.readUInt32LE(ofs + (i+k)*4) : pf.bin.readUInt16LE(ofs + (i+k)*2);
      shart(v < vn, `idx ${v} >= ${vn}`);
    }
  }
});

console.log("\n── C. Umumiy chegaralar ──");
t("jami hajm 2,8 MB dan kichik", () => {
  const j = sv.hajm + pf.hajm;
  shart(j < 2_800_000, (j/1024).toFixed(0) + " kB");
  console.log(`     jami: ${(j/1024).toFixed(0)} kB`);
});
t("ikkala model BIR XIL emas (foydalanuvchi shikoyati)", () => {
  /* Foydalanuvchi: «hammaisida bir xil nimadir shakl turipti».
     Har model alohida fayl, alohida geometriya bo'lishi shart. */
  const s1 = geometriya(sv.json), s2 = geometriya(pf.json);
  shart(s1.vertex !== s2.vertex, "vertex soni bir xil — bir xil model?");
  shart(sv.hajm !== pf.hajm, "hajm bir xil — bir xil fayl?");
});
t("model reyestri kodda to'g'ri", () => {
  const src = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");
  shart(src.includes("/models/v_neck_sweater.glb"), "sviter manzili yo'q");
  shart(src.includes("/models/puffer_jacket.glb"), "puffer manzili yo'q");
  shart(src.includes("GLTFLoader"), "GLTFLoader import yo'q");
  shart(src.includes("glbYukla"), "glbYukla eksporti yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
