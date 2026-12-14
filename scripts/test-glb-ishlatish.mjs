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

console.log("\n── C. To'rtta haqiqiy model (bir xil emas) ──");
t("reyestrda Drive'dagi 4 ta kiyim modeli", () => {
  const m = glb.match(/GLB_MODELLAR[\s\S]*?\};/);
  shart(m, "GLB_MODELLAR topilmadi");
  const n = (m[0].match(/\/models\/[a-z_]+\.glb/g) || []).length;
  /* t_shirt · denim_jacket · evening_dress · v_neck_sweater — barchasi
     foydalanuvchi Drive'dan yuklagan. puffer_jacket olib tashlangan
     (foydalanuvchi buyrug'i). */
  shart(n === 4, `model soni: ${n} (4 kerak)`);
});
t("modellar alohida fayl, eskilar olib tashlangan", () => {
  shart(glb.includes("/models/t_shirt.glb"), "futbolka yo'q");
  shart(glb.includes("/models/denim_jacket.glb"), "denim jaket yo'q");
  shart(glb.includes("/models/evening_dress.glb"), "kechki libos yo'q");
  shart(glb.includes("/models/v_neck_sweater.glb"), "sviter manzili yo'q");
  shart(!glb.includes("/models/puffer_jacket.glb"), "eski puffer qolgan");
});
t("model fayllari diskda to'liq", () => {
  const m = new URL("../public/models/", import.meta.url);
  /* Sviter endi bor — Drive'dan `men_chest_printed_raglan_sweatshirt`
     (1.67 MB ga optimallashtirilgan, 5.06 MB dan). */
  shart(existsSync(new URL("v_neck_sweater.glb", m)), "v_neck_sweater.glb yo'q");
  shart(!existsSync(new URL("puffer_jacket.glb", m)), "puffer_jacket.glb qolgan");
  shart(existsSync(new URL("mannequin.glb", m)), "mannequin.glb yo'q");
});

console.log("\n── C2. Maneken haqiqiy GLB ──");
t("procedural manequinQur olib tashlangan", () => {
  /* Ilgari maneken CapsuleGeometry + CylinderGeometry + SphereGeometry
     dan qurilardi — o'yinchoq ko'rinardi. Endi haqiqiy GLB. */
  const kiyim2d = readFileSync(resolve(ildiz, "src/studio/lib/kiyim2d.ts"), "utf8");
  const kodda = /export function manequinQur/.test(kiyim2d);
  shart(!kodda, "kiyim2d.ts da hali ham manequinQur bor");
});
t("maneken glb.ts da e'lon qilingan", () => {
  shart(/MANEKEN_URL\s*=\s*"\/models\/mannequin\.glb"/.test(glb), "MANEKEN_URL yo'q");
  shart(/export async function manekenYukla/.test(glb), "manekenYukla yo'q");
});
t("maneken fayli diskda", () => {
  const f = new URL("../public/models/mannequin.glb", import.meta.url);
  shart(existsSync(f), "mannequin.glb yo'q");
});
t("har kiyim manekenga moslashadi (yelka eni)", () => {
  shart(/export function manekenKiyimMos/.test(glb), "manekenKiyimMos yo'q");
  shart(/KIYIM_SOZLAMA/.test(glb), "har kiyim sozlamasi yo'q");
  /* A-pozadagi jaketka en masshtabi qo'llanmasligi kerak —
     aks holda kiyim kichrayib yo'qoladi (tekshirilgan xato).
     `kengMasshtab: 0` = en bo'yicha TEGILMAYDI (yangi belgi). */
  shart(/jacket:\s*\{\s*kengMasshtab:\s*0\s*\}/.test(glb),
    "jacket en masshtabidan himoyalanmagan");
});
t("2 ta model faqat kiyim, qolganlari manekenda", () => {
  shart(/export function manekendaChiqadi/.test(glb), "manekendaChiqadi yo'q");
  /* `kengMasshtab: 0` — en bo'yicha tegilmaydigan modellar.
     Hozir faqat jaket (A-pozada, qo'llari yozilgan). */
  const taqiq = (glb.match(/kengMasshtab:\s*0\b/g) || []).length;
  shart(taqiq >= 1, "A-pozadagi modellar himoyalanmagan");
});
t("Studio va ModelLab manekenni ulaydi", () => {
  for (const f of ["src/studio/Studio.tsx", "src/studio/components/ModelLab.tsx"]) {
    const kod = readFileSync(resolve(ildiz, f), "utf8");
    /* `manekenUla` — umumiy yordamchi: GLB, procedural va andoza
       tarmoqlarining BARCHASIDA chaqiriladi. */
    shart(/manekenUla\(/.test(kod), `${f} manekenUla chaqirmaydi`);
    const kodToza = kod.replace(/\/\*[\s\S]*?\*\//g, "");
    shart(!/manequinQur\(/.test(kodToza), `${f} hali ham manequinQur chaqiradi`);
    shart(!/CapsuleGeometry/.test(kodToza), `${f} da procedural kapsula qolgan`);
  }
});
t("har bir GLB manzili diskda mavjud", () => {
  /* Reyestrda yozilgan har bir fayl `public/` da bo'lishi SHART.
     Aks holda ilova 404 oladi va foydalanuvchi bo'sh sahnani ko'radi. */
  const m = glb.match(/GLB_MODELLAR[\s\S]*?\};/);
  const manzillar = [...new Set(m[0].match(/\/models\/[a-z_]+\.glb/g) || [])];
  for (const manzil of manzillar) {
    const fayl = new URL("../public" + manzil, import.meta.url);
    shart(existsSync(fayl), `${manzil} diskda yo'q`);
  }
  console.log(`     ${manzillar.length} fayl tekshirildi: ${manzillar.join(", ")}`);
});
t("GLTFLoader ishlatiladi", () => {
  shart(glb.includes("GLTFLoader"), "loader yo'q");
  shart(glb.includes("glbYukla"), "yuklash funksiyasi yo'q");
});

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
