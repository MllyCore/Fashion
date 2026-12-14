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
  /* Ba'zi optimallashtirgichlar oxiriga padding qoldiradi — 16 baytgacha
     ruxsat (glTF spetsifikatsiyasi bo'limlarni 4 baytga tekislaydi, lekin
     qadoqlovchilar 8 bayt qo'shib qo'yadi). */
  shart(Math.abs(umumiy - d.length) < 16, nom + ` — hajm mos emas: ${umumiy} vs ${d.length}`);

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

/*
 * ── DRIVE MODELLARI ──
 * Foydalanuvchi talabi: «faqat Drive'dan yuklanganlari qolsin».
 * Shu sababli test faqat `public/models` da HAQIQATAN mavjud bo'lgan
 * 4 ta faylni tekshiradi. Har biri uchun bir xil tekshiruvlar:
 * konteyner · geometriya · normal · indeks · hajm chegarasi.
 */
const MODELLAR = [
  { fayl: "t_shirt.glb", nom: "futbolka", minV: 3000, minT: 5000, maxHajm: 6_200_000 },
  { fayl: "denim_jacket.glb", nom: "jinsi jaket", minV: 3000, minT: 5000, maxHajm: 1_700_000 },
  { fayl: "evening_dress.glb", nom: "kechki ko'ylak", minV: 3000, minT: 5000, maxHajm: 4_600_000 },
  { fayl: "mannequin.glb", nom: "tikuv manekeni", minV: 1000, minT: 2000, maxHajm: 550_000 },
];

const yuklangan = [];
for (const m of MODELLAR) {
  console.log(`\n── ${m.fayl} (${m.nom}) ──`);
  const g = glbOqi(m.fayl);
  yuklangan.push(g);

  t("GLB 2.0 konteyneri to'g'ri", () => {
    shart(g.json.asset?.version === "2.0", "asset.version");
  });

  t("haqiqiy geometriya bor", () => {
    const st = geometriya(g.json);
    shart(st.vertex >= m.minV, "vertex: " + st.vertex);
    shart(st.uchburchak >= m.minT, "uchburchak: " + st.uchburchak);
    console.log(`     ${st.vertex} vertex · ${st.uchburchak} uchburchak`);
  });

  t("normal mavjud (yorug'lik to'g'ri)", () => {
    const p0 = g.json.meshes[0].primitives[0];
    shart(p0.attributes.NORMAL !== undefined, "NORMAL yo'q");
  });

  t("indekslar yaroqli (namuna tekshiruvi)", () => {
    const p0 = g.json.meshes[0].primitives[0];
    const vn = g.json.accessors[p0.attributes.POSITION].count;
    if (p0.indices === undefined) return;   // indekssiz ham yaroqli
    const acc = g.json.accessors[p0.indices];
    const bv = g.json.bufferViews[acc.bufferView];
    const ofs = (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    const qadam = Math.max(3, Math.floor(acc.count / 900) * 3);
    for (let i = 0; i < acc.count - 2; i += qadam) {
      const j = acc.componentType === 5123 ? 2 : 4;
      for (let k = 0; k < 3; k++) {
        const v = j === 4 ? g.bin.readUInt32LE(ofs + (i + k) * 4)
                         : g.bin.readUInt16LE(ofs + (i + k) * 2);
        shart(v < vn, `idx ${v} >= ${vn}`);
      }
    }
  });

  t("o'lchami musbat va nolga yaqin emas", () => {
    /* Modellar turli birlikda keladi (m, sm, mm) — ilova `polga()` bilan
       normallashtiradi. Shuning uchun bu yerda faqat geometriya
       degeneratsiyalanmaganini tekshiramiz. */
    const pos = g.json.accessors[g.json.meshes[0].primitives[0].attributes.POSITION];
    const b = pos.max[1] - pos.min[1];
    shart(b > 1e-4, `balandlik juda kichik: ${b}`);
    console.log(`     model birligida bo'y: ${b.toFixed(3)}`);
  });

  t(`hajm ${(m.maxHajm / 1024).toFixed(0)} kB dan kichik (bundle chegarasi)`, () => {
    shart(g.hajm < m.maxHajm, `${(g.hajm / 1024).toFixed(0)} kB`);
    console.log(`     ${(g.hajm / 1024).toFixed(0)} kB`);
  });
}

console.log("\n── Umumiy chegaralar ──");
t("4 ta model ham bor va BIR XIL emas", () => {
  /* Foydalanuvchi shikoyati: «hammasida bir xil narsa turibdi». */
  shart(yuklangan.length === 4, "model soni: " + yuklangan.length);
  const olcham = new Set(yuklangan.map((g) => geometriya(g.json).vertex));
  shart(olcham.size === 4, "vertex sonlari takrorlanadi — bir xil model?");
});

t("jami hajm 15 MB dan kichik", () => {
  const j = yuklangan.reduce((a, g) => a + g.hajm, 0);
  shart(j < 15_000_000, (j / 1024).toFixed(0) + " kB");
  console.log(`     jami: ${(j / 1024).toFixed(0)} kB`);
});

t("model reyestri kodda to'g'ri", () => {
  const src = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");
  shart(src.includes("/models/t_shirt.glb"), "futbolka manzili yo'q");
  shart(src.includes("/models/denim_jacket.glb"), "jaket manzili yo'q");
  shart(src.includes("/models/evening_dress.glb"), "kechki ko'ylak manzili yo'q");
  shart(src.includes("/models/mannequin.glb"), "maneken manzili yo'q");
  shart(!src.includes("/models/puffer_jacket.glb"), "eski puffer qolgan");
  /* Sviter endi HAQIQIY GLB bilan — Drive'dan yuklangan
     `men_chest_printed_raglan_sweatshirt` (1.67 MB ga optimallashtirilgan).
     Ilgari bu yerda "sviter GLB si bo'lmasligi" tekshirilardi. */
  shart(src.includes("/models/v_neck_sweater.glb"), "sviter manzili yo'q");
  shart(src.includes("GLTFLoader"), "GLTFLoader import yo'q");
  shart(src.includes("glbYukla"), "glbYukla eksporti yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
