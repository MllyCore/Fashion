#!/usr/bin/env node
/**
 * «Yangi loyiha» va loyiha ochish — izolyatsiya regressiya testi.
 *
 * NEGA KERAK: loyihalar ro'yxatidagi barcha kartalar bir xil ko'rinardi.
 * Yuzaki sabab — ko'rsatish maydonlari (`kiyimTuriKodi`, `matoRangHex`)
 * eski yozuvlarda yo'q edi. Lekin HAQIQIY sabab boshqa joyda edi:
 *
 *   1. `Studio` sahifalar orasida qayta mount bo'lmaydi — faqat `rejim`
 *      prop o'zgaradi. Tiklash effekti esa `useRef(false)` bilan faqat
 *      BIR MARTA ishlardi, ya'ni «Yangi loyiha» bosilganda oldingi
 *      loyihaning sahnasi qolib ketardi.
 *   2. `resetProject()` faqat `pieces` ni tiklab, `garmentType` va
 *      `fabricColorHex` ni TEGMASDI.
 *
 * Natijada foydalanuvchi qaysi kiyimni tanlamasin, saqlangan loyiha
 * oldingi loyihaning kiyimi va rangi bilan yozilardi.
 *
 * Bu test ikkala qulfni ham ushlab turadi.
 */
import {
  useStudioStore, BOSHLANGICH_TUR, BOSHLANGICH_RANG,
} from "../src/studio/store.ts";
import { sahnaYuklash, sahnaOl } from "../src/studio/lib/sahna.ts";

const st = () => useStudioStore.getState();
const holat = () => {
  const s = st();
  return { tur: s.garmentType, hex: s.fabricColorHex, bolak: s.pieces.length };
};

let ot = 0, yiq = 0;
const t = (nom, fn) => {
  try { fn(); ot++; console.log("  ✓ " + nom); }
  catch (e) { yiq++; console.log("  ✗ " + nom + " → " + e.message); }
};

const blok = (id) => ({
  id, label: id,
  anchors: [ { id: "1", x: 0, y: 0 }, { id: "2", x: 9, y: 9 }, { id: "3", x: 0, y: 9 } ],
  closed: true, fill: "", ox: 0, oy: 0, rotation: 0, seamAllowance: 0, grainAngle: 0,
});

console.log("\n── A. «Yangi loyiha» sahnani TOZALAYDI ──");

st().setGarmentType("jacket");
st().setFabricColor("#2c2c2c", "Grafit");
const jaketdanKeyin = holat();

st().resetProject();
const yangi = holat();

t("kiyim turi boshlang'ichga qaytadi", () => {
  if (yangi.tur !== BOSHLANGICH_TUR) throw new Error(`tur=${yangi.tur}`);
});
t("mato rangi boshlang'ichga qaytadi", () => {
  if (yangi.hex !== BOSHLANGICH_RANG) throw new Error(`hex=${yangi.hex}`);
});
t("oldingi loyiha rangi qolmagan", () => {
  if (yangi.hex === jaketdanKeyin.hex) throw new Error("rang saqlanib qolgan");
});
t("standart bo'laklar qayta yaratilgan", () => {
  if (yangi.bolak !== 5) throw new Error(`bo'lak=${yangi.bolak}`);
  const ids = st().pieces.map((p) => p.id).join(",");
  if (!ids.includes("front")) throw new Error("old panel yo'q");
});

console.log("\n── B. Har loyiha O'Z sahnasi bilan ochiladi ──");

const loyihalar = [
  { id: "A", sahna: { pieces: [blok("front")], strokes: [], sizes: { S: 3 },
      garmentType: "shorts_chain", fabricColorHex: "#be123c", fabricColorName: "Qizil" } },
  { id: "B", sahna: { pieces: [blok("front")], strokes: [], sizes: { M: 7 },
      garmentType: "v_neck_sweater", fabricColorHex: "#0369a1", fabricColorName: "Ko'k" } },
  { id: "C", sahna: { pieces: [blok("front")], strokes: [], sizes: { L: 2 },
      garmentType: "jacket", fabricColorHex: "#b45309", fabricColorName: "Sariq" } },
];

const natijalar = [];
for (const l of loyihalar) {
  sahnaYuklash(l.sahna, { standartBolaklar: true });
  natijalar.push(holat());
}

t("uch loyiha — uch xil kiyim turi", () => {
  if (new Set(natijalar.map((x) => x.tur)).size !== 3)
    throw new Error(natijalar.map((x) => x.tur).join(","));
});
t("uch loyiha — uch xil mato rangi", () => {
  if (new Set(natijalar.map((x) => x.hex)).size !== 3)
    throw new Error(natijalar.map((x) => x.hex).join(","));
});
t("A → B → A: oldingi loyiha o'zgarmaydi", () => {
  sahnaYuklash(loyihalar[0].sahna); const a1 = JSON.stringify(sahnaOl());
  sahnaYuklash(loyihalar[1].sahna); const b1 = JSON.stringify(sahnaOl());
  sahnaYuklash(loyihalar[0].sahna); const a2 = JSON.stringify(sahnaOl());
  if (a1 !== a2) throw new Error("A o'zgardi");
  if (a1 === b1) throw new Error("A va B bir xil");
});
t("ochilgandan keyin «yangi» yana toza", () => {
  st().resetProject();
  const s = holat();
  if (s.tur !== BOSHLANGICH_TUR || s.hex !== BOSHLANGICH_RANG)
    throw new Error(`${s.tur}/${s.hex}`);
});

console.log("\n── C. Har kiyim turi o'z andixasini beradi ──");

const turlar = ["tshirt", "shirt", "jacket", "shorts_chain", "v_neck_sweater", "evening_dress"];
t("6 xil kiyim → 6 xil bo'laklar to'plami", () => {
  const imzolar = turlar.map((tur) => {
    st().setGarmentType(tur);
    return st().pieces.map((p) => p.id).join(",");
  });
  if (new Set(imzolar).size !== turlar.length)
    throw new Error("takrorlanish bor: " + imzolar.join(" | "));
});
t("shortda yoqa yo'q (v1 xatosi qaytmagan)", () => {
  st().setGarmentType("shorts_chain");
  if (st().pieces.some((p) => p.id === "collar")) throw new Error("yoqa bor");
});
t("kechki libosda yubka va lif bor (o'z andozasi)", () => {
  /* Puffer o'chirildi (foydalanuvchi buyrug'i) — o'rniga kechki libos
     tekshiriladi: uning andozasi boshqalardan butunlay farq qladi. */
  st().setGarmentType("evening_dress");
  const nomlar = st().pieces.map((p) => p.label.toUpperCase()).join(" ");
  if (!/YUBKA/.test(nomlar)) throw new Error("yubka yo'q");
  if (!/LIF/.test(nomlar)) throw new Error("lif yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
