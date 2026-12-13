#!/usr/bin/env node
/**
 * Ko'rsatish maydonlari — regressiya testi.
 *
 * NEGA KERAK: 2026-12 da «Loyihalar» kartalari bir xil ko'rindi (bitta
 * siluet, bitta oq muqova). Sabab: `kiyimTuriKodi`, `matoRangHex`,
 * `matoRangNomi` maydonlarini faqat `loyihaSaqlash` yozardi. 06acc35 dan
 * oldin saqlangan loyihalarda bu maydonlar YO'Q edi → karta `undefined`
 * siluet (futbolka) va `muqovaFoni(undefined)` → `` "undefinedf2" `` kabi
 * yaroqsiz CSS olardi, brauzer uni rad etib fon oq qolardi.
 *
 * Bu test ikkita narsani qat'iylashtiradi:
 *   1) `korsatishMaydonlari()` har doim to'g'ri qiymat beradi (sahnadan);
 *   2) migratsiya v4 eski yozuvlarni to'ldiradi, lekin qo'lda
 *      tahrirlangan sahnaga TEGMAYDI.
 */
/* `vite-node` bilan ishga tushadi — TS/TSX to'g'ridan-to'g'ri yuklanadi. */
import { korsatishMaydonlari, migratsiyaV3, sahnaYaroqli } from "../src/modules/loyihalar/store.ts";
import { muqovaFoni } from "../src/shared/KiyimSilueti.tsx";

const shart = (v, m) => { if (!v) throw new Error(m); };

const blok = (id) => ({
  id, label: id,
  anchors: [ { id: "1", x: 0, y: 0 }, { id: "2", x: 9, y: 9 }, { id: "3", x: 0, y: 9 } ],
  closed: true, fill: "", ox: 0, oy: 0, rotation: 0, seamAllowance: 0, grainAngle: 0,
});

const sahna = (tur, hex) => ({
  pieces: [blok("front"), blok("back")],
  strokes: [], sizes: { S: 4, M: 6 },
  garmentType: tur, fabricColorHex: hex, fabricColorName: "Mato",
});

let ot = 0, yiq = 0;
const t = (nom, fn) => {
  try { fn(); ot++; console.log("  ✓ " + nom); }
  catch (e) { yiq++; console.log("  ✗ " + nom + " → " + e.message); }
};
const teng = (a, b, m) => {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
};

console.log("\n── A. Maydonlar yo'q eski loyiha (06acc35 dan oldin) ──");
t("kiyimTuriKodi sahnadan tiklanadi", () => {
  const l = { id: "x", nom: "X", kiyimTuri: "Futbolka", sahna: sahna("puffer_jacket", "#2c2c2c") };
  teng(korsatishMaydonlari(l).kiyimTuriKodi, "puffer_jacket", "kod");
});
t("matoRangHex sahnadan tiklanadi", () => {
  teng(korsatishMaydonlari({ id: "x", sahna: sahna("shorts_chain", "#be123c") }).matoRangHex, "#be123c", "hex");
});
t("eski 'Futbolka' matni to'g'rilanadi", () => {
  const l = { id: "x", kiyimTuri: "Futbolka", sahna: sahna("shorts_chain", "#be123c") };
  teng(korsatishMaydonlari(l).kiyimTuri, "Short + zanjir", "nom");
});
t("jami va bolaklarSoni haqiqiy", () => {
  const k = korsatishMaydonlari({ id: "x", sahna: sahna("tshirt", "#ffffff") });
  teng(k.jami, 10, "jami");
  teng(k.bolaklarSoni, 2, "bolaklar");
});
t("muqova hech qachon 'undefined' emas", () => {
  const k = korsatishMaydonlari({ id: "x", sahna: sahna("jacket", "#b45309") });
  const f = muqovaFoni(k.matoRangHex, k.kiyimTuriKodi);
  if (f.includes("undefined")) throw new Error(f);
});

console.log("\n── B. Har xil loyiha → har xil ko'rinish ──");
const turlar = [
  "tshirt", "shirt", "jacket", "puffer_jacket", "shorts_chain",
  "v_neck_sweater", "evening_dress",
];
const ranglar = ["#2c2c2c", "#be123c", "#0369a1", "#7c3aed", "#15803d", "#e7d8bf", "#5b1f2e"];
t("7 xil kiyim → 7 xil muqova", () => {
  const n = turlar.map((tur, i) => {
    const k = korsatishMaydonlari({ id: "x", sahna: sahna(tur, ranglar[i]) });
    return `${k.kiyimTuriKodi}|${muqovaFoni(k.matoRangHex, k.kiyimTuriKodi)}`;
  });
  if (new Set(n).size !== turlar.length) throw new Error("takrorlanish bor");
});

console.log("\n── C. Migratsiya foydalanuvchi ma'lumotini saqlaydi ──");
t("eski loyihalar yo'qolmaydi va normallashadi", () => {
  const eski = turlar.map((tur, i) => ({
    id: `f-${i}`, nom: `F${i}`, muallif: "Men", muallifAvatar: "#000",
    kiyimTuri: "Futbolka", jami: 0, bolaklarSoni: 0, ommaviy: true,
    nusxaSoni: 0, korishSoni: 0, yaratilgan: 1, ozgartirilgan: 1,
    sahna: sahna(tur, ranglar[i]),
  }));
  const r = migratsiyaV3({ loyihalar: eski });
  /* 6 ta foydalanuvchi loyihasi + yetishmayotgan namunalar.
     `namunalarYasa()` 4 ta namuna beradi (kechki libos — namuna-4) — Bu ataylab: yangi namuna mavjud
     foydalanuvchiga ham ko'rinishi kerak. */
  teng(r.loyihalar.length, turlar.length + 4, "soni");
  shart(r.loyihalar.some((l) => l.id === "namuna-4"), "kechki libos namunasi yo'q");
  for (const l of r.loyihalar) {
    if (!l.kiyimTuriKodi) throw new Error(l.id + " kodsiz");
    if (!/^#[0-9a-f]{6}$/i.test(String(l.matoRangHex))) throw new Error(l.id + " hexsiz");
  }
});
t("qo'lda tahrirlangan bo'laklar tegilmaydi", () => {
  const qolda = {
    id: "q", nom: "Q", muallif: "Men", muallifAvatar: "#000", kiyimTuri: "Futbolka",
    jami: 1, bolaklarSoni: 1, ommaviy: true, nusxaSoni: 0, korishSoni: 0,
    yaratilgan: 1, ozgartirilgan: 1,
    sahna: {
      pieces: [blok("mening_bolagim")], strokes: [], sizes: { S: 1 },
      garmentType: "puffer_jacket", fabricColorHex: "#7c3aed", fabricColorName: "B",
    },
  };
  const l = migratsiyaV3({ loyihalar: [qolda] }).loyihalar[0];
  teng(l.sahna.pieces.map((p) => p.id), ["mening_bolagim"], "bo'laklar");
  teng(l.kiyimTuriKodi, "puffer_jacket", "kod");
});

console.log("\n── D. Chidamlilik (noto'g'ri ma'lumot) ──");
t("muqovaFoni(undefined) yaroqli CSS beradi", () => {
  const f = muqovaFoni(undefined, undefined);
  if (f.includes("undefined") || !f.startsWith("linear-gradient(")) throw new Error(f);
});
t("muqovaFoni buzuq hex'da yiqilmaydi", () => {
  for (const x of ["", "salom", "#12", null]) {
    const f = muqovaFoni(x, "tshirt");
    if (f.includes("undefined") || f.includes("null")) throw new Error(String(x));
  }
});
t("sahnaYaroqli buzilgan sahnani rad etadi", () => {
  if (sahnaYaroqli({ pieces: "x", strokes: [], sizes: {}, garmentType: "tshirt", fabricColorHex: "#fff" }))
    throw new Error("o'tkazib yubordi");
});
t("noma'lum kiyim turi rad etiladi", () => {
  if (sahnaYaroqli({ ...sahna("tshirt", "#fff"), garmentType: "kiyim_emas" }))
    throw new Error("o'tkazib yubordi");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
