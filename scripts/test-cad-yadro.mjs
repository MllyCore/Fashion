/**
 * Tekshiruv: professional CAD yadrosi
 * ===================================
 *
 * 1. GRADING — o'lchov jadvali bo'yicha aniqligi
 * 2. NESTING — kontur kolliziyasi, ustma-ust yo'qligi
 * 3. AI — gradatsiya va seam-walk niyatlari
 * 4. TEKSHIRUV — E33/E34 integratsiyasi
 *
 * Sof funksiyalar — brauzer kerak emas.
 */

import { defaultPieces } from "../src/studio/data/pieces.ts";
import { SIZE_KEYS, RAZMER_JADVALI } from "../src/shared/types.ts";
import {
  qadamHisobla, gradatsiyaQil, razmerQatori, gradatsiyaniTekshir, rolniAniqla,
} from "../src/studio/lib/grading.ts";
import { markerNesting, konturlarKesishadi } from "../src/studio/lib/nesting.ts";
import { bbox } from "../src/studio/lib/geometry.ts";
import { buyruqTahlil } from "../src/studio/lib/aiBuyruq.ts";
import { andozaniTekshir } from "../src/studio/lib/validate.ts";

let otdi = 0;
let yiqildi = 0;

function tekshir(nom, shart, izoh = "") {
  if (shart) {
    otdi++;
    console.log(`  ✅ ${nom}`);
  } else {
    yiqildi++;
    console.log(`  ❌ ${nom}${izoh ? ` — ${izoh}` : ""}`);
  }
}

const yaqin = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

/* ═════════ 1. GRADING ═════════ */

console.log("\n════════ 1. GRADING — QADAM HISOBLASH ════════\n");

const q_ML = qadamHisobla("M", "L");
tekshir("M→L ko'krak farqi +6 sm", q_ML.dKokrak === 6, String(q_ML.dKokrak));
tekshir("M→L yon chok qadami 15 mm", yaqin(q_ML.dxYon, 15), String(q_ML.dxYon));
tekshir("M→L uzunlik qadami 10 mm", yaqin(q_ML.dUzunlik, 10), String(q_ML.dUzunlik));
tekshir("M→L nisbat 94/88", yaqin(q_ML.nisbat, 94 / 88, 0.001));

const q_SM = qadamHisobla("S", "M");
tekshir("S→M ko'krak farqi +4 sm", q_SM.dKokrak === 4, String(q_SM.dKokrak));

const q_MX = qadamHisobla("M", "M");
tekshir("M→M qadam 0", q_MX.dxYon === 0 && q_MX.dUzunlik === 0);

/* Simmetriya: M→L va L→M qarama-qarshi bo'lishi kerak */
const q_LM = qadamHisobla("L", "M");
tekshir("L→M teskari ishora", yaqin(q_LM.dxYon, -q_ML.dxYon), `${q_LM.dxYon} vs ${-q_ML.dxYon}`);

console.log("\n════════ 2. GRADING — GEOMETRIYA ════════\n");

const M = defaultPieces("tshirt");
const oldM = M.find((p) => p.label.includes("OLD PANEL"));
const bM = bbox(oldM);

const L = gradatsiyaQil(M, "M", "L");
const oldL = L.pieces.find((p) => p.label.includes("OLD PANEL"));
const bL = bbox(oldL);

tekshir("M→L: nuqtalar soni saqlandi", oldL.anchors.length === oldM.anchors.length);
tekshir("M→L: balandlik +10 mm (orqaUzunlik)", yaqin(bL.h - bM.h, 10, 0.5), `${bM.h} → ${bL.h}`);
tekshir("M→L: kenglik +30 mm", yaqin(bL.w - bM.w, 30, 0.5), `${bM.w} → ${bL.w}`);
tekshir("M→L: razmer yorlig'i", oldL.size === "L", String(oldL.size));

const XL = gradatsiyaQil(M, "M", "XL");
const oldXL = XL.pieces.find((p) => p.label.includes("OLD PANEL"));
const bXL = bbox(oldXL);
tekshir("M→XL: kenglik +60 mm", yaqin(bXL.w - bM.w, 60, 0.5), `${bXL.w - bM.w}`);
tekshir("M→XL: uzunlik +20 mm", yaqin(bXL.h - bM.h, 20, 0.5), `${bXL.h - bM.h}`);

const XS = gradatsiyaQil(M, "M", "XS");
const oldXS = XS.pieces.find((p) => p.label.includes("OLD PANEL"));
tekshir("M→XS: kichraydi", bbox(oldXS).w < bM.w);
tekshir("M→XS: simmetrik (-40 mm)", yaqin(bbox(oldXS).w - bM.w, -40, 0.5), String(bbox(oldXS).w - bM.w));

/* Immutability — baza buzilmasligi shart */
tekshir("Gradatsiya bazani buzmaydi", yaqin(bbox(M.find((p) => p.label.includes("OLD PANEL"))).w, bM.w));

/* Yeng ham gradatsiya qilinadi */
const yengM = M.find((p) => p.label.includes("YENG"));
const yengL = L.pieces.find((p) => p.label.includes("YENG"));
tekshir("Yeng ham o'zgardi", bbox(yengL).w !== bbox(yengM).w);

console.log("\n════════ 3. GRADING — QATOR VA TEKSHIRUV ════════\n");

const qator = razmerQatori(M, "M");
tekshir("Qatorda 6 razmer", Object.keys(qator).length === 6);

const kengliklar = SIZE_KEYS.map((s) => {
  const p = qator[s].find((x) => x.label.includes("OLD PANEL"));
  return bbox(p).w;
});
tekshir("Kengliklar monoton o'sadi", kengliklar.every((v, i) => i === 0 || v > kengliklar[i - 1]), kengliklar.map((v) => v.toFixed(0)).join(" < "));

const gt = gradatsiyaniTekshir(qator, "M");
tekshir("Grade check: hammasi o'tdi", gt.every((t) => t.ok), gt.filter((t) => !t.ok).map((t) => t.size).join(","));
tekshir("Grade check: xato 0", gt.every((t) => t.xato === 0), gt.map((t) => t.xato).join(","));

/* Har razmerda nuqta soni bir xil bo'lishi kerak */
tekshir(
  "Har razmerda nuqta soni teng",
  SIZE_KEYS.every((s) => {
    const p = qator[s].find((x) => x.label.includes("OLD PANEL"));
    return p.anchors.length === oldM.anchors.length;
  }),
);

/* ═════════ 4. NESTING ═════════ */

console.log("\n════════ 4. NESTING — KOLLIZIYA ════════\n");

const A = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
const bA = { x0: 0, y0: 0, x1: 100, y1: 100 };
const C = [{ x: 200, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 100 }, { x: 200, y: 100 }];
const bC = { x0: 200, y0: 0, x1: 300, y1: 100 };
const D = [{ x: 50, y: 50 }, { x: 150, y: 50 }, { x: 150, y: 150 }, { x: 50, y: 150 }];
const bD = { x0: 50, y0: 50, x1: 150, y1: 150 };

tekshir("Aynan ustma-ust → kesishadi", konturlarKesishadi(A, bA, A, bA, 3));
tekshir("Uzoqdagi → kesishmaydi", !konturlarKesishadi(A, bA, C, bC, 3));
tekshir("Qisman → kesishadi", konturlarKesishadi(A, bA, D, bD, 3));

console.log("\n════════ 5. NESTING — MARKER ════════\n");

for (const [kiyim, toplam] of [["tshirt", 4], ["v_neck_sweater", 4], ["jacket", 3]]) {
  const ps = defaultPieces(kiyim);
  const r = markerNesting(ps, toplam, { enMm: 1500 });
  const kutilgan = ps.filter((p) => !p.hidden && p.closed && p.anchors.length >= 3).length * toplam;

  tekshir(`${kiyim}: hammasi joylashdi`, r.joylashuv.length === kutilgan, `${r.joylashuv.length}/${kutilgan}`);
  tekshir(`${kiyim}: bandlik ≤ 100%`, r.bandlik > 0 && r.bandlik <= 1.0, `${(r.bandlik * 100).toFixed(1)}%`);
  tekshir(`${kiyim}: enidan chiqmadi`, r.joylashuv.every((j) => j.x >= 0 && j.x + j.w <= r.enMm + 0.01));

  /* Ustma-ust yo'qligi — oraliq hisobga olingan */
  let ustma = 0;
  for (let i = 0; i < r.joylashuv.length; i++) {
    for (let k = i + 1; k < r.joylashuv.length; k++) {
      const a = r.joylashuv[i], b = r.joylashuv[k];
      if (a.x + 3 > b.x && b.x + 3 > a.x && a.y + 3 > b.y && b.y + 3 > a.y) ustma++;
    }
  }
  tekshir(`${kiyim}: ustma-ust yo'q`, ustma === 0, `${ustma} ta`);
}

/* Marker bbox shelf dan yaxshiroq bo'lishi kerak (kamida jacket da) */
const { markerHisobla } = await import("../src/studio/lib/marker.ts");
const psJ = defaultPieces("jacket");
const eski = markerHisobla(psJ, 3, 1500);
const yangi = markerNesting(psJ, 3, { enMm: 1500 });
tekshir(
  "Kontur nesting bbox dan qisqaroq",
  yangi.uzunlikMm <= eski.uzunlikMm,
  `${yangi.uzunlikMm} vs ${eski.uzunlikMm}`,
);

/* ═════════ 6. AI NIYATLARI ═════════ */

console.log("\n════════ 6. AI — YANGI NIYATLAR ════════\n");

const nomlar = defaultPieces("tshirt").map((p) => p.label);

for (const [matn, maqsad] of [
  ["gradatsiya qil L", "L"],
  ["L razmerga o'tkaz", "L"],
  ["M dan XL ga o'tkaz", "XL"],
]) {
  const r = buyruqTahlil(matn, nomlar);
  tekshir(`«${matn}» → gradatsiya/${maqsad}`, r.niyat === "gradatsiya" && r.matn === maqsad, `${r.niyat}/${r.matn}`);
}

for (const matn of ["choklarni tekshir", "seam walk", "tikuv mosligini ko'r", "chok mos emas"]) {
  const r = buyruqTahlil(matn, nomlar);
  tekshir(`«${matn}» → chok-yurish`, r.niyat === "chok-yurish", r.niyat);
}

/* ═════════ 7. TEKSHIRUV INTEGRATSIYASI ═════════ */

console.log("\n════════ 7. TEKSHIRUV — E33/E34 ════════\n");

const hisobot = andozaniTekshir(M);
tekshir("Tekshiruv ishlaydi", hisobot.ball > 0 && hisobot.ball <= 100, String(hisobot.ball));
tekshir("Natijalar massivi", Array.isArray(hisobot.natijalar) && hisobot.natijalar.length > 0);
tekshir("Har natijada kod bor", hisobot.natijalar.every((n) => typeof n.kod === "string"));

/* Rol aniqlash — diagnostika */
const bOld = bbox(oldM);
const rollar = oldM.anchors.map((a) => rolniAniqla(a, bOld, oldM));
tekshir("Rol aniqlash ishlaydi", rollar.every((r) => typeof r === "string"));
tekshir("Bo'yin nuqtasi topildi", rollar.includes("boyin"), rollar.join(","));

/* ═════════ YAKUN ═════════ */

console.log("\n════════════════════════════════════════");
console.log(`${otdi} o'tdi · ${yiqildi} yiqildi`);
if (yiqildi > 0) process.exit(1);
