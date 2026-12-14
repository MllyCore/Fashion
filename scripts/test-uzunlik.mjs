/**
 * Tekshiruv: uzunlik o'zgartirish (grading) + AI buyruq qamrovi
 * =============================================================
 *
 * 1. `uzunlikOzgartir` — faqat harakatlanuvchi chet suriladi
 * 2. Shakl proporsiyasi saqlanadi (kontur buzilmaydi)
 * 3. `uzunlikXavfsiz` — o'z-o'zini kesishdan himoya
 * 4. `buyruqTahlil` — tabiiy til iboralari to'g'ri niyatga
 *
 * Sof funksiyalar — brauzer kerak emas.
 */

import { defaultPieces } from "../src/studio/data/pieces.ts";
import { uzunlikOzgartir, uzunlikXavfsiz, bbox, polygonArea } from "../src/studio/lib/geometry.ts";
import { buyruqTahlil } from "../src/studio/lib/aiBuyruq.ts";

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

/* ═════════ 1. GRADING GEOMETRIYASI ═════════ */

console.log("\n════════ 1. UZUNLIK — GRADING ════════\n");

const asos = defaultPieces("v_neck_sweater").find((p) => p.label.startsWith("OLD PANEL"));
const b0 = bbox(asos);

/* Pastga uzaytirish */
const uzun = uzunlikOzgartir(asos, 30, "past");
const b1 = bbox(uzun);

tekshir("Balandlik +30 mm", yaqin(b1.h, b0.h + 30, 0.02), `${b0.h} → ${b1.h}`);
tekshir("Yuqori chet qotib turdi", yaqin(b1.y0, b0.y0, 0.02), `${b0.y0} → ${b1.y0}`);
tekshir("Pastki chet surildi", yaqin(b1.y1, b0.y1 + 30, 0.02), `${b0.y1} → ${b1.y1}`);
tekshir("Kenglik o'zgarmadi", yaqin(b1.w, b0.w, 0.02), `${b0.w} → ${b1.w}`);
tekshir("Nuqtalar soni saqlandi", uzun.anchors.length === asos.anchors.length);

/* Qisqartirish */
const qisqa = uzunlikOzgartir(asos, -25, "past");
const b2 = bbox(qisqa);
tekshir("Qisqartirish -25 mm", yaqin(b2.h, b0.h - 25, 0.02), `${b0.h} → ${b2.h}`);
tekshir("Qisqartirishda ham yuqori chet joyida", yaqin(b2.y0, b0.y0, 0.02));

/* Yuqori chetdan o'zgartirish (yelka/bo'yin) */
const yelka = uzunlikOzgartir(asos, 20, "yuqori");
const b3 = bbox(yelka);
tekshir("Yuqori chetdan +20 mm", yaqin(b3.h, b0.h + 20, 0.02));
tekshir("Yuqoridan o'zgartirishda past qotib turdi", yaqin(b3.y1, b0.y1, 0.02), `${b0.y1} → ${b3.y1}`);

/* Nol va degenerativ holatlar */
tekshir("0 mm — o'zgarmaydi", uzunlikOzgartir(asos, 0) === asos);
tekshir("NaN — o'zgarmaydi", uzunlikOzgartir(asos, NaN) === asos);
tekshir("Bo'sh anchors — xato bermaydi", uzunlikOzgartir({ ...asos, anchors: [] }, 20).anchors.length === 0);

/* Shakl proporsiyasi — maydon nisbati o'lcham nisbatiga mos */
const maydon0 = polygonArea(asos.anchors);
const maydon1 = polygonArea(uzun.anchors);
const nisbatKutilgan = (b0.h + 30) / b0.h;
const nisbatHaqiqiy = maydon1 / maydon0;
tekshir(
  "Shakl proporsiyasi saqlandi",
  Math.abs(nisbatHaqiqiy - nisbatKutilgan) < 0.06,
  `kutilgan ${nisbatKutilgan.toFixed(3)}, haqiqiy ${nisbatHaqiqiy.toFixed(3)}`,
);

/* Bezier nazorat nuqtalari birga siljidi */
const engPast = asos.anchors.reduce((eng, a, i) => (a.y > asos.anchors[eng].y ? i : eng), 0);
const egrili = {
  ...asos,
  anchors: asos.anchors.map((a, i) =>
    i === engPast ? { ...a, cpOut: { x: a.x + 10, y: a.y } } : a,
  ),
};
const egriliUzun = uzunlikOzgartir(egrili, 15, "past");
const cp0 = egrili.anchors[engPast].cpOut;
const cp1 = egriliUzun.anchors[engPast].cpOut;
tekshir("Bezier cpOut saqlandi", Boolean(cp1));
tekshir("Bezier cpOut siljidi", cp1 && !yaqin(cp1.y, cp0.y, 0.001), `y: ${cp0.y} → ${cp1?.y}`);
tekshir("Bezier cpOut x o'zgarmadi", cp1 && yaqin(cp1.x, cp0.x));

/* Belgilar (notch, seamMark) saqlanadi */
const belgili = {
  ...asos,
  anchors: asos.anchors.map((a, i) => (i === 1 ? { ...a, notch: true } : a)),
};
const belgiliUzun = uzunlikOzgartir(belgili, 10);
tekshir("notch belgisi saqlandi", belgiliUzun.anchors[1].notch === true);

/* Immutability — asl bo'lak buzilmaydi */
tekshir("Asl bo'lak o'zgarmadi (immutable)", yaqin(bbox(asos).h, b0.h, 0.001));
tekshir("Asl anchor obyekti qayta ishlatildi", asos.anchors[0] === uzunlikOzgartir(asos, 0).anchors[0]);

/* ═════════ 2. XAVFSIZLIK ═════════ */

console.log("\n════════ 2. XAVFSIZLIK CHEGARASI ════════\n");

const baland = bbox(asos).h;
tekshir("Kichik qisqartirish xavfsiz", uzunlikXavfsiz(asos, -10) === true);
tekshir("80% dan oshgan qisqartirish xavfli", uzunlikXavfsiz(asos, -baland * 0.85) === false);
tekshir("Uzaytirish doim xavfsiz", uzunlikXavfsiz(asos, baland * 3) === true);
tekshir("79% qisqartirish hali xavfsiz", uzunlikXavfsiz(asos, -baland * 0.79) === true);

/* ═════════ 3. AI BUYRUQ QAMROVI ═════════ */

console.log("\n════════ 3. AI BUYRUQ — UZUNLIK ════════\n");

const nomlar = defaultPieces("v_neck_sweater").map((p) => p.label);

const holatlar = [
  ["yengni 20 mm qisqartir", "uzunlik", 20, "qisqartir"],
  ["etakni 30 mm uzaytir", "uzunlik", 30, "uzaytir"],
  ["old panelni 15 mm qisqartir", "uzunlik", 15, "qisqartir"],
  ["bo'lakni 10 mm cho'z", "uzunlik", 10, "uzaytir"],
  ["yengni kaltalashtir 25 mm", "uzunlik", 25, "qisqartir"],
  ["uzunroq qil 40 mm", "uzunlik", 40, "uzaytir"],
];

for (const [matn, niyat, qiymat, yonalish] of holatlar) {
  const r = buyruqTahlil(matn, nomlar);
  tekshir(
    `«${matn}» → ${niyat}/${qiymat}/${yonalish}`,
    r.niyat === niyat && r.qiymat === qiymat && r.yonalish === yonalish,
    `olingan: ${r.niyat}/${r.qiymat}/${r.yonalish}`,
  );
}

/* Miqdorsiz buyruq — niyat to'g'ri, lekin qiymat yo'q */
const miqdorsiz = buyruqTahlil("yengni qisqartir", nomlar);
tekshir("Miqdorsiz: niyat uzunlik", miqdorsiz.niyat === "uzunlik", miqdorsiz.niyat);
tekshir("Miqdorsiz: qiymat undefined", miqdorsiz.qiymat === undefined);
tekshir("Miqdorsiz: ishonch pastroq", miqdorsiz.ishonch < 0.9, String(miqdorsiz.ishonch));

/* ═════════ 4. YORDAM ═════════ */

console.log("\n════════ 4. YORDAM NIYATI ════════\n");

for (const ibora of ["yordam", "help", "nima qila olasan", "qanday buyruqlar bor"]) {
  const r = buyruqTahlil(ibora, nomlar);
  tekshir(`«${ibora}» → yordam`, r.niyat === "yordam", r.niyat);
}

/* ═════════ YAKUN ═════════ */

console.log("\n════════════════════════════════════════");
console.log(`${otdi} o'tdi · ${yiqildi} yiqildi`);
if (yiqildi > 0) process.exit(1);
