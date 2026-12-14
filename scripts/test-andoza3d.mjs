#!/usr/bin/env node
/**
 * 2D andoza → 3D kiyim — regressiya testi.
 *
 * NEGA KERAK: 3D manequin avval faqat kiyim turi va rangdan qurilardi.
 * Foydalanuvchi 2D da nima chizsa ham, 3D da bir xil «zavod» modeli
 * ko'rinardi — chizilgan loyiha bilan 3D o'rtasida aloqa yo'q edi.
 *
 * Endi 3D `andozadan3D()` orqali **chizilgan konturdan** quriladi.
 * Bu test uch narsani ushlab turadi:
 *   1. kontur to'g'ri olinadi (Bezier → nuqtalar);
 *   2. har kiyim o'z o'lchamiga ega (tor andoza — tor kiyim);
 *   3. 3D geometriya haqiqiy nuqtalardan iborat.
 */
import { defaultPieces } from "../src/studio/data/pieces.ts";
import {
  yolKonturi, konturBbox, siluetOlchamlari, andozadan3D, panelTuri,
} from "../src/studio/lib/kiyim2d.ts";

let ot = 0, yiq = 0;
const t = (nom, fn) => {
  try { fn(); ot++; console.log("  ✓ " + nom); }
  catch (e) { yiq++; console.log("  ✗ " + nom + " → " + e.message); }
};
const shart = (x, m) => { if (!x) throw new Error(m); };

const TURLAR = ["tshirt", "shirt", "jacket", "shorts_chain", "v_neck_sweater", "evening_dress"];

console.log("\n── A. Kontur olish ──");
for (const tur of TURLAR) {
  t(`${tur} — ${defaultPieces(tur).length} panel konturi to'g'ri`, () => {
    for (const p of defaultPieces(tur)) {
      const k = yolKonturi(p, 8);
      shart(k.length > 0, p.id + " bo'sh");
      shart(k.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)), p.id + " NaN");
    }
  });
}

console.log("\n── B. Egri chiziq (Bezier) ──");
t("cpIn/cpOut bilan nuqtalar ko'payadi", () => {
  const asos = [
    { id: "1", x: 0, y: 0 }, { id: "2", x: 100, y: 0 },
    { id: "3", x: 100, y: 100 }, { id: "4", x: 0, y: 100 },
  ];
  const tekis = { id: "x", anchors: asos, closed: true };
  const egri = {
    id: "x", closed: true,
    anchors: [
      { ...asos[0], cpOut: { x: 30, y: -40 } },
      { ...asos[1], cpIn: { x: 70, y: -40 } },
      asos[2], asos[3],
    ],
  };
  const a = yolKonturi(tekis, 8).length;
  const b = yolKonturi(egri, 8).length;
  shart(b > a, `egri=${b} tekis=${a} — egri ko'p bo'lishi kerak`);
});

console.log("\n── C. Har kiyim o'z o'lchamiga ega ──");
const olcham = {};
for (const tur of TURLAR) {
  olcham[tur] = siluetOlchamlari(defaultPieces(tur));
}
t("kamida 4 xil qamrov", () => {
  /* 6 tur bor, lekin ko'ylak va jaket ko'krak eni bir xil (ikkalasi
     ham standart tana o'lchamidan) — shuning uchun 4 xil yetarli. */
  const q = new Set(Object.values(olcham).map((o) => o.kokrak.toFixed(3)));
  shart(q.size >= 4, "faqat " + q.size + " xil");
});
t("kechki libos futbolkadan uzun", () => {
  /* Puffer o'chirildi (foydalanuvchi buyrug'i). O'rniga kechki libos:
     u uzun va yubka qismi bor — futbolkadan balandroq. */
  shart(olcham.evening_dress.uzunlik > olcham.tshirt.uzunlik,
    `${olcham.evening_dress.uzunlik} <= ${olcham.tshirt.uzunlik}`);
});
t("old va orqa aniqlanadi", () => {
  for (const tur of TURLAR) {
    shart(olcham[tur].oldBormi, tur + " old yo'q");
    shart(olcham[tur].orqaBormi, tur + " orqa yo'q");
  }
});
t("shortda yeng yo'q", () => {
  shart(olcham.shorts_chain.yeng === 0, "yeng=" + olcham.shorts_chain.yeng);
});

console.log("\n── D. 3D geometriya ──");
t("har kiyim uchun haqiqiy 3D quriladi", () => {
  for (const tur of TURLAR) {
    const n = andozadan3D(defaultPieces(tur), "#2c2c2c");
    shart(n !== null, tur + " null");
    shart(n.panellar > 0, tur + " 0 panel");
    let nuqta = 0;
    n.group.traverse((o) => {
      if (o.isMesh && o.geometry?.getAttribute) {
        nuqta += o.geometry.getAttribute("position")?.count ?? 0;
      }
    });
    shart(nuqta > 50, tur + " juda kam nuqta: " + nuqta);
  }
});
t("3D da UV bor (mato teksturasi uchun)", () => {
  const n = andozadan3D(defaultPieces("tshirt"), "#fff");
  let uvBormi = false;
  n.group.traverse((o) => {
    if (o.isMesh && o.geometry?.getAttribute?.("uv")) uvBormi = true;
  });
  shart(uvBormi, "UV yo'q");
});

console.log("\n── E. Chizilgan shakl natijaga ta'sir qiladi ──");
t("tor andoza tor, keng andoza keng", () => {
  const yasa = (kenglik) => [{
    id: "front", closed: true,
    anchors: [
      { id: "1", x: 0, y: 0 }, { id: "2", x: kenglik, y: 0 },
      { id: "3", x: kenglik, y: 400 }, { id: "4", x: 0, y: 400 },
    ],
  }];
  const tor = siluetOlchamlari(yasa(100)).kokrak;
  const keng = siluetOlchamlari(yasa(400)).kokrak;
  shart(Math.abs(tor - keng) > 0.05, `tor=${tor} keng=${keng}`);
});

console.log("\n── F. Panel turi ──");
t("id → old/orqa/yeng", () => {
  shart(panelTuri("front") === "old", "front");
  shart(panelTuri("front_l") === "old", "front_l");
  shart(panelTuri("back") === "orqa", "back");
  shart(panelTuri("sleeve_r") === "yeng", "sleeve_r");
  shart(panelTuri("collar") === "boshqa", "collar");
});

console.log("\n── G. Yaroqsiz kirish ──");
t("bo'sh massiv → null", () => {
  shart(andozadan3D([], "#fff") === null, "null emas");
});
t("buzuq anchor → null", () => {
  shart(andozadan3D([{ id: "x", anchors: [{ id: "1", x: 0, y: 0 }], closed: true }], "#fff") === null, "null emas");
});
t("yashirilgan panel hisobga olinmaydi", () => {
  const yashirilgan = defaultPieces("tshirt").map((p) => ({ ...p, hidden: true }));
  shart(andozadan3D(yashirilgan, "#fff") === null, "yashirilganlar hisoblangan");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
