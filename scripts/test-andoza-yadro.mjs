/**
 * Tekshiruv: andoza yadrosi (chok grafi, validate, DXF, qalam snap)
 * =================================================================
 *
 * Bu test **sof funksiyalarni** tekshiradi — brauzer kerak emas.
 * Maqsad: yangi modullar regressiyaga uchramasin.
 */

import { defaultPieces } from "../src/studio/data/pieces.ts";
import { avtoChokJuftlari, chekkaUzunligi, choklarniYurish } from "../src/studio/lib/seam.ts";
import { andozaniTekshir } from "../src/studio/lib/validate.ts";
import { dxfYasash, ASTM_QATLAMLAR } from "../src/studio/lib/dxf.ts";
import { snapQil, uzunlikniOrnat, burchakSnap, olchov } from "../src/studio/lib/stylus.ts";
import { contourSelfIntersects } from "../src/studio/lib/geometry2d.ts";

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

console.log("\n════════ 1. CHOK GRAFI ════════\n");

const pieces = defaultPieces("tshirt");
tekshir("Futbolka bo'laklari mavjud", pieces.length >= 4, `${pieces.length} ta`);

const old = pieces.find((p) => p.id === "front");
tekshir("front bo'lagi topildi", !!old);

/* Chekka uzunligi — musbat va chekli */
const uzunlik = chekkaUzunligi(old, { a: 0, b: 5 });
tekshir("Chekka uzunligi musbat", uzunlik > 0, `${uzunlik.toFixed(1)} mm`);
tekshir("Chekka uzunligi chekli", Number.isFinite(uzunlik));

/* Barcha chekkalar */
let jamiUzunlik = 0;
for (let i = 0; i < old.anchors.length; i++) {
  jamiUzunlik += chekkaUzunligi(old, { a: i, b: (i + 1) % old.anchors.length });
}
tekshir("Perimetr yig'indisi musbat", jamiUzunlik > 1000, `${jamiUzunlik.toFixed(0)} mm`);

/* Avto juftlash */
const juftlar = avtoChokJuftlari(pieces, 900);
tekshir("Avto juftlash natija beradi", juftlar.length > 0, `${juftlar.length} juft`);
tekshir("Juftliklar turli bo'laklar orasida",
  juftlar.every((j) => j.a.pieceId !== j.b.pieceId));

/* Walking */
const graf = { edges: [], pairs: juftlar };
const walk = choklarniYurish(pieces, graf);
tekshir("Walking barcha juftliklar uchun natija beradi",
  walk.length === juftlar.length, `${walk.length}/${juftlar.length}`);
tekshir("Walking farq chekli son",
  walk.every((w) => Number.isFinite(w.farq)));

console.log("\n════════ 2. TEKSHIRUV (VALIDATE) ════════\n");

const hisobot = andozaniTekshir(pieces, graf, "M");
tekshir("Hisobot qaytadi", !!hisobot);
tekshir("Ball 0..100 oralig'ida", hisobot.ball >= 0 && hisobot.ball <= 100, `${hisobot.ball}`);
tekshir("Natijalar massivi", Array.isArray(hisobot.natijalar));
tekshir("Har natijada kod bor", hisobot.natijalar.every((n) => !!n.kod));
tekshir("Har natijada tavsiya bor", hisobot.natijalar.every((n) => !!n.tavsiya));
tekshir("yuborishMumkin boolean", typeof hisobot.yuborishMumkin === "boolean");

/* Bo'sh sahna — E00 chiqishi kerak */
const bosh = andozaniTekshir([], undefined, "M");
tekshir("Bo'sh sahnada E00", bosh.natijalar.some((n) => n.kod === "E00"));
tekshir("Bo'sh sahnada yuborib bo'lmaydi", !bosh.yuborishMumkin);

/* Ochiq kontur — E01 */
const ochiq = andozaniTekshir(
  [{ ...old, closed: false }],
  undefined,
  "M",
);
tekshir("Ochiq konturda E01", ochiq.natijalar.some((n) => n.kod === "E01"));

/* Self-intersection */
const kesishgan = [
  { id: "a", x: 0, y: 0 },
  { id: "b", x: 100, y: 100 },
  { id: "c", x: 100, y: 0 },
  { id: "d", x: 0, y: 100 },
];
tekshir("O'z-o'zini kesish aniqlanadi", contourSelfIntersects(kesishgan, true));
tekshir("To'g'ri to'rtburchak kesishmaydi",
  !contourSelfIntersects(
    [{ id: "a", x: 0, y: 0 }, { id: "b", x: 100, y: 0 }, { id: "c", x: 100, y: 100 }, { id: "d", x: 0, y: 100 }],
    true,
  ));

console.log("\n════════ 3. DXF EKSPORT (ASTM D6673) ════════\n");

const dxf = dxfYasash(pieces);
tekshir("DXF bo'sh emas", dxf.length > 1000, `${dxf.length} belgi`);
tekshir("DXF sarlavhasi R12", dxf.includes("AC1009"));
tekshir("DXF birliklari mm", dxf.includes("$INSUNITS"));
tekshir("DXF da boundary qatlami", dxf.includes("\n1\n"));
tekshir("DXF da sew qatlami", dxf.includes(ASTM_QATLAMLAR.SEW));
tekshir("DXF da grain qatlami", dxf.includes(ASTM_QATLAMLAR.GRAIN));
tekshir("DXF da LAYER jadvali", dxf.includes("LAYER"));
tekshir("DXF EOF bilan tugaydi", dxf.trimEnd().endsWith("EOF"));
tekshir("DXF da bo'lak nomi", dxf.includes("OLD PANEL") || dxf.includes("ORQA"));

/* Guruh kodlari juftligi — har qator juft bo'lishi shart */
const qatorlar = dxf.trimEnd().split("\n");
tekshir("DXF qatorlar soni juft", qatorlar.length % 2 === 0, `${qatorlar.length}`);

console.log("\n════════ 4. QALAM / SNAP ════════\n");

/* Uzunlik */
const a = { x: 0, y: 0 };
const b = { x: 100, y: 0 };
tekshir("O'lchov uzunligi", Math.abs(olchov(a, b).uzunlik - 100) < 1e-6);
tekshir("O'lchov burchagi", Math.abs(olchov(a, b).burchak) < 1e-6);

/* Aniq uzunlik */
const c = uzunlikniOrnat(a, { x: 30, y: 40 }, 200);
tekshir("Uzunlikni ornatish — 200 mm", Math.abs(olchov(a, c).uzunlik - 200) < 1e-6,
  `${olchov(a, c).uzunlik.toFixed(2)}`);

/* Burchak snap */
const d = burchakSnap(a, { x: 100, y: 3 }, 45);
tekshir("Burchak snap 45° — gorizontal", Math.abs(d.y) < 35, `y=${d.y.toFixed(1)}`);

/* Nuqtaga yopishish — bo'lak ox/oy bilan joylashgan, shuning uchun
   birinchi anchor'ning sahna koordinatasi olinadi. */
const a0 = pieces[0].anchors[0];
const sahnaNuqta = { x: a0.x + pieces[0].ox + 2, y: a0.y + pieces[0].oy + 2 };
const kutilgan = { x: a0.x + pieces[0].ox, y: a0.y + pieces[0].oy };
const snapNatija = snapQil(
  sahnaNuqta,
  [pieces[0]],
  { ortogonal: false, burchakQadami: 45, yopishRadius: 14, segmentYopishRadius: 6, aniqUzunlik: 0, grid: 0 },
);
tekshir("Nuqtaga yopishdi", snapNatija.tur === "nuqta", snapNatija.tur);
tekshir("Yopishgan nuqta aniq",
  Math.hypot(snapNatija.nuqta.x - kutilgan.x, snapNatija.nuqta.y - kutilgan.y) < 1e-6,
  `${snapNatija.nuqta.x},${snapNatija.nuqta.y} vs ${kutilgan.x},${kutilgan.y}`);

/* Grid */
const gridSnap = snapQil(
  { x: 97, y: 103 },
  [],
  { ortogonal: false, burchakQadami: 45, yopishRadius: 0, segmentYopishRadius: 0, aniqUzunlik: 0, grid: 10 },
);
tekshir("Grid snap 10 mm", gridSnap.nuqta.x === 100 && gridSnap.nuqta.y === 100,
  `${gridSnap.nuqta.x},${gridSnap.nuqta.y}`);

console.log("\n════════ NATIJA ════════\n");
console.log(`${otdi} o'tdi · ${yiqildi} yiqildi\n`);

if (yiqildi > 0) {
  process.exit(1);
}
