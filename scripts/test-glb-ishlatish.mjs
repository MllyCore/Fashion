#!/usr/bin/env node
/**
 * GLB HAQIQATAN ISHLATILYAPTIMI — integratsiya testi.
 *
 * NEGA KERAK: bu xato bir marta sodir bo'ldi va foydalanuvchi ko'rdi.
 * `pieces` har loyihada `defaultPieces()` shabloni bilan to'la bo'ladi,
 * shuning uchun shart `pieces.length > 0` HAR DOIM rost → GLB hech qachon
 * yuklanmasdi. Modeli bor kiyimlarda ham procedural ko'rinardi.
 *
 * Bu test MANBA KODINI o'qiydi va shartning to'g'ri ekanini tekshiradi.
 */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ildiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
let ot = 0, yiq = 0;
const t = (nom, fn) => {
  try { fn(); ot++; console.log("  ✓ " + nom); }
  catch (e) { yiq++; console.log("  ✗ " + nom + " → " + e.message); }
};
const shart = (x, m) => { if (!x) throw new Error(m); };

const studio = readFileSync(resolve(ildiz, "src/studio/Studio.tsx"), "utf8");
const lab = readFileSync(resolve(ildiz, "src/studio/components/ModelLab.tsx"), "utf8");
const store = readFileSync(resolve(ildiz, "src/studio/store.ts"), "utf8");
const glb = readFileSync(resolve(ildiz, "src/studio/lib/glb.ts"), "utf8");

console.log("\n── A. Shablon andoza GLB ni bloklamasin ──");

t("store: `ozChizgan` bayrog'i bor", () => {
  shart(/ozChizgan:\s*boolean/.test(store), "interfeysda yo'q");
  shart(/ozChizgan:\s*false/.test(store), "boshlang'ich qiymat yo'q");
});
t("store: yangi loyihada `ozChizgan: false`", () => {
  /* setGarmentType ichida qayta tiklanadi */
  shart(/pieces:\s*defaultPieces\(tur\),\s*ozChizgan:\s*false/.test(store.replace(/\n\s*/g, " ")),
    "loyiha almashganda bayroq tiklanmaydi");
});
t("store: chizishni belgilash metodi bor", () => {
  shart(store.includes("belgilaChizilgan"), "metod yo'q");
  shart(/belgilaChizilgan:\s*\(\)\s*=>/.test(store), "implementatsiya yo'q");
});
t("Studio: GLB sharti `pieces.length` emas", () => {
  /* REGRESSIYA: `pieces && pieces.length > 0 ? null : glbManzil(...)` */
  shart(!/pieces\s*&&\s*pieces\.length\s*>\s*0\s*\?\s*null\s*:\s*glbManzil/.test(studio),
    "eski noto'g'ri shart qaytgan — GLB bloklanadi");
  shart(/ozChizgan\s*\?\s*null\s*:\s*glbManzil/.test(studio),
    "GLB sharti ozChizgan ga bog'lanmagan");
});
t("Studio: andoza faqat o'z chizganida", () => {
  shart(/ozChizgan\s*&&\s*pieces\s*&&\s*pieces\.length\s*>\s*0\s*\?\s*andozadan3D/.test(studio),
    "shablon bilan 3D quriladi — 'bir xil shakl' muammosi");
});
t("ModelLab: GLB sharti `ozChizgan`", () => {
  shart(!/pieces\.length\s*===\s*0\s*\?\s*glbManzil/.test(lab),
    "ModelLab da eski shart qolgan");
  shart(/ozChizgan\s*\?\s*null\s*:\s*glbManzil/.test(lab), "ModelLab GLB ni ko'rsatmaydi");
});
t("ModelLab: andoza faqat o'z chizganida", () => {
  shart(/ozChizgan\s*&&\s*pieces\.length\s*>\s*0\s*\?\s*andozadan3D/.test(lab),
    "shablon bilan 3D quriladi");
});
t("Props uzatilgan (Scene3D va ModelLab)", () => {
  const n = (studio.match(/ozChizgan=\{store\.ozChizgan\}/g) || []).length;
  shart(n >= 2, `faqat ${n} ta joyda uzatilgan (2 kerak)`);
});

console.log("\n── B. Chizish bayroqni yoqadi ──");
t("Studio: har chizish joyida `belgilaChizilgan`", () => {
  const qoshishlar = (studio.match(/setPieces\(\[\.\.\.store\.pieces/g) || []).length;
  const belgilar = (studio.match(/belgilaChizilgan\(\)/g) || []).length;
  shart(qoshishlar >= 3, `qo'shish joyi: ${qoshishlar}`);
  shart(belgilar >= 1, "hech qayerda belgilanmagan");
  console.log(`     ${qoshishlar} ta qo'shish · ${belgilar} ta belgilash`);
});

console.log("\n── C. Ikki xil model (bir xil emas) ──");
t("reyestrda 4 ta model", () => {
  const m = glb.match(/GLB_MODELLAR[\s\S]*?\};/);
  shart(m, "GLB_MODELLAR topilmadi");
  const n = (m[0].match(/\/models\/[a-z_]+\.glb/g) || []).length;
  shart(n === 4, `model soni: ${n}`);
});
t("4 model alohida fayl, puffer YO'Q", () => {
  for (const f of ["/models/t_shirt.glb", "/models/denim_jacket.glb",
                   "/models/evening_dress.glb", "/models/v_neck_sweater.glb"]) {
    shart(glb.includes(f), f + " yo'q");
  }
  shart(!glb.includes("puffer"), "puffer havolasi qolgan");
});
t("GLTFLoader ishlatiladi", () => {
  shart(glb.includes("GLTFLoader"), "loader yo'q");
  shart(glb.includes("glbYukla"), "yuklash funksiyasi yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
