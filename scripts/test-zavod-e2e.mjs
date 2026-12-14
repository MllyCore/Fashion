/**
 * ATELIER.OS — Zavod integratsiyasi sinovi (E2E)
 * ==============================================
 *
 * To'liq zanjir: fayl yuklash → topshiriq → qabul → zavodga yuborish
 * → JobReceipt → audit → takroriy himoya.
 *
 * MUHIM: bu sinov **haqiqiy HTTP** orqali, mock Factory Ops'ga qarshi
 * ishlaydi. Mock `54-206-19-175.sslip.io` protokolini aynan takrorlaydi
 * (401/422/413 holatlari, Idempotency-Key, JobReceipt shakli).
 *
 * Haqiqiy zavodga sinov yuborib bo'lmaydi — sandboxdan o'sha domenga
 * chiqish yo'q (egress cheklangan). Shu sababli protokol mock bilan
 * tasdiqlanadi, haqiqiy serverga ulanish **deploydan keyin** tekshiriladi.
 *
 * Ishga tushirish:
 *   node scripts/mock-zavod.mjs &
 *   FACTORY_URL=http://127.0.0.1:4001 FACTORY_API_KEY=atk_test_kalit_123 \
 *     npx vite-node scripts/api-server.mjs &
 *   npx vite-node scripts/test-zavod-e2e.mjs
 */

const BAZA = (process.env.ATELIER_API ?? "http://127.0.0.1:3999").replace(/\/$/, "");
const MOCK = (process.env.MOCK_ZAVOD ?? "http://127.0.0.1:4001").replace(/\/$/, "");

let otdi = 0;
let yiqildi = 0;
function tekshir(nom, shart, izoh = "") {
  if (shart) { otdi++; console.log(`  ✅ ${nom}`); }
  else { yiqildi++; console.log(`  ❌ ${nom}${izoh ? ` — ${izoh}` : ""}`); }
}

let TOKEN = "";

async function api(yol, { usul = "GET", body, id, amal, token } = {}) {
  const u = new URL(`${BAZA}/api/ish`);
  u.searchParams.set("yol", yol);
  if (id) u.searchParams.set("id", id);
  if (amal) u.searchParams.set("amal", amal);
  const r = await fetch(u, {
    method: usul,
    headers: {
      "Content-Type": "application/json",
      ...(token !== undefined ? (token ? { Authorization: `Bearer ${token}` } : {}) : (TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {})),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => null);
  return { status: r.status, ...(j ?? {}) };
}

/* ═══════════════════════ YORDAMCHI: FAYL YASASH ═══════════════════════ */

/** Minimal haqiqiy DXF (ASCII) — mock ham, haqiqiy zavod ham qabul qiladi */
function dxfYasa(nom) {
  const qatorlar = [
    "0", "SECTION", "2", "ENTITIES",
    "0", "LINE", "8", "0",
    "10", "0", "20", "0", "11", "100", "21", "0",
    "0", "LINE", "8", "0",
    "10", "100", "20", "0", "11", "100", "21", "150",
    "0", "ENDSEC", "0", "EOF",
  ];
  return new Blob([qatorlar.join("\n")], { type: "application/dxf" });
}

/** Minimal PDF — to'g'ri PDF sarlavhasi bilan */
function pdfYasa(matn) {
  const mazmun = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n% ${matn}`;
  return new Blob([mazmun], { type: "application/pdf" });
}

/** JobSheet JSON — oltita razmer kaliti bilan */
function jobYasa(designCode, sizes) {
  const oltita = { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 };
  for (const k of Object.keys(sizes ?? {})) {
    if (k in oltita) oltita[k] = sizes[k];
  }
  if (Object.values(oltita).every((v) => !(v > 0))) oltita.M = 1;
  return JSON.stringify({
    designCode,
    nom: "Test andoza",
    versiya: 1,
    sizes: oltita,
    izoh: "ATELIER.OS sinov paketi",
  });
}

/** multipart/form-data yuklash */
async function yukla(fayllar) {
  const forma = new FormData();
  for (const [nom, blob, faylNom] of fayllar) {
    forma.append(nom, blob, faylNom);
  }
  const u = new URL(`${BAZA}/api/ish`);
  u.searchParams.set("yol", "fayl/yukla");
  const r = await fetch(u, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: forma,
  });
  const j = await r.json().catch(() => null);
  return { status: r.status, ...(j ?? {}) };
}

/* ═══════════════════════ 0. TAYYORGARLIK ═══════════════════════ */

console.log("\n════════ 0. TAYYORGARLIK ════════\n");

const mSal = await fetch(`${MOCK}/salomatlik`).then((r) => r.json()).catch(() => null);
tekshir("Mock zavod ishlayapti", mSal?.ok === true, mSal ? "ok" : "ulanmadi");
/* Delta — mock xotirasi yugurishlar orasida saqlanadi */
const ISH_BAZA = mSal?.ishSoni ?? 0;

const kir = await api("auth/kirish", { usul: "POST", body: { nom: "Zavod Sinovchi" }, token: "" });
tekshir("Tizimga kirildi", kir.ok === true && Boolean(kir.data?.token), `status ${kir.status}`);
TOKEN = kir.data?.token ?? "";

const zHolat = await api("zavod/holat");
tekshir("Zavod holati olindi", zHolat.ok === true, String(zHolat.status));
tekshir("Kalit sozlangan deb ko'rsatildi", zHolat.data?.sozlangan === true, String(zHolat.data?.sozlangan));
tekshir("Kalit qiymati OSHKOR QILINMADI", !JSON.stringify(zHolat).includes("atk_"), "kalit chiqib ketdi!");

/* ═══════════════════════ 1. FAYL YUKLASH ═══════════════════════ */

console.log("\n════════ 1. FAYL YUKLASH ════════\n");

const f1 = await yukla([
  ["job", new Blob([jobYasa("SW-100", { M: 40, L: 40, XL: 20 })], { type: "application/json" }), "SW-100-job.json"],
  ["preview", pdfYasa("ish varaqasi"), "SW-100-preview.pdf"],
  ["cut", dxfYasa("marker"), "SW-100-cut.dxf"],
]);
tekshir("Uch fayl yuklandi", f1.ok === true && f1.data?.length === 3, `${f1.status} · ${f1.data?.length} fayl`);
tekshir("Har faylda id bor", (f1.data ?? []).every((f) => f.id?.length > 0), "id yo'q");
tekshir("Hajmlar qayd etildi", (f1.data ?? []).every((f) => f.hajmBayt > 0), "hajm 0");

const JOB = f1.data?.[0];
const PREVIEW = f1.data?.[1];
const CUT = f1.data?.[2];

/* Yuklangan faylni qaytarib olish */
const u0 = new URL(`${BAZA}/api/ish`);
u0.searchParams.set("yol", "fayl/ol");
u0.searchParams.set("fayl", JOB?.id ?? "");
const olR = await fetch(u0, { headers: { Authorization: `Bearer ${TOKEN}` } });
const olMatn = await olR.text();
tekshir("Fayl qaytarib olindi", olR.status === 200, String(olR.status));
tekshir("Fayl mazmuni aynan saqlandi", olMatn.includes("SW-100"), olMatn.slice(0, 60));
tekshir("Content-Type to'g'ri", (olR.headers.get("content-type") ?? "").includes("json"), olR.headers.get("content-type"));

/* Tokensiz yuklash rad etiladi */
const tokensiz = await fetch(new URL(`${BAZA}/api/ish?yol=fayl/yukla`), {
  method: "POST",
  body: (() => { const f = new FormData(); f.append("x", new Blob(["a"]), "a.txt"); return f; })(),
});
tekshir("Tokensiz yuklash → 401", tokensiz.status === 401, String(tokensiz.status));

/* ═══════════════════════ 2. TOPSHIRIQ + ZAVODGA ═══════════════════════ */

console.log("\n════════ 2. TOPSHIRIQ → ZAVODGA YUBORISH ════════\n");

const T = await api("topshiriq", {
  usul: "POST",
  body: {
    modelNomi: "Raglan sviter", modelKodi: "SW-100", miqdor: 100,
    razmerlar: { M: 40, L: 40, XL: 20 },
    fayllar: [JOB, PREVIEW, CUT],
  },
});
tekshir("Topshiriq yaratildi", T.ok === true && Boolean(T.data?.id), `status ${T.status}`);
tekshir("Mandatory fayllar to'liq — ogoh yo'q", !T.ogoh, T.ogoh);
const TID = T.data?.id;

/* Qabul qilinmagan topshiriqni yuborish rad etiladi */
const erta = await api("topshiriq", { usul: "POST", id: TID, amal: "zavodga" });
tekshir("Qabul qilinmasdan yuborish → 409", erta.status === 409, `${erta.status} ${erta.xato}`);

/* Qabul qilish */
await api("topshiriq", { usul: "POST", id: TID, amal: "holat", body: { holat: "koribChiqildi" } });
const qabul = await api("topshiriq", {
  usul: "POST", id: TID, amal: "holat",
  body: { holat: "qabulQilindi", sabab: "Texnik paket to'liq va to'g'ri" },
});
tekshir("Topshiriq qabul qilindi", qabul.data?.holat === "qabulQilindi", qabul.data?.holat);

/* ── ZAVODGA YUBORISH ── */
const yubor = await api("topshiriq", { usul: "POST", id: TID, amal: "zavodga" });
tekshir("Zavodga yuborildi", yubor.ok === true && yubor.status === 200, `${yubor.status} ${yubor.xato ?? ""}`);
tekshir("Zavod qabul qildi", yubor.natija?.holat === "qabulQilindi", yubor.natija?.holat);
tekshir("JobReceipt raqami olindi", /^JOB-\d{4}-\d{5}$/.test(yubor.natija?.orderId ?? ""), yubor.natija?.orderId);
tekshir("Topshiriqda zavodOrderId saqlandi", Boolean(yubor.data?.zavodOrderId), String(yubor.data?.zavodOrderId));
tekshir("Zavod holati saqlandi", yubor.data?.zavodHolati === "qabulQilindi", yubor.data?.zavodHolati);
tekshir("Yuborilgan qismlar qayd etildi", (yubor.natija?.yuborilganlar ?? []).join(",").includes("job"), JSON.stringify(yubor.natija?.yuborilganlar));
tekshir("Idempotentlik kaliti berildi", (yubor.natija?.idempotentlikKaliti ?? "").length === 32, String(yubor.natija?.idempotentlikKaliti?.length));

/* ── TAKRORIY HIMOYA ── */
const takror = await api("topshiriq", { usul: "POST", id: TID, amal: "zavodga" });
tekshir("Takroriy yuborish bloklandi", takror.ok === true && takror.takroriy === true, JSON.stringify(takror.takroriy));
tekshir("Takroriy xabar aniq", Boolean(takror.xabar?.includes("allaqachon")), takror.xabar);
const mockHolat = await fetch(`${MOCK}/salomatlik`).then((r) => r.json());
const yangiIsh = mockHolat.ishSoni - ISH_BAZA;
tekshir("Zavodda faqat 1 ta YANGI ish yaratildi", yangiIsh === 1, `yangi=${yangiIsh} (baza=${ISH_BAZA}, hozir=${mockHolat.ishSoni})`);

/* ═══════════════════════ 3. AUDIT ═══════════════════════ */

console.log("\n════════ 3. AUDIT — ZAVOD YOZUVLARI ════════\n");

const audit = await api("audit", { id: TID });
const zavodAudit = (audit.data ?? []).find((a) => a.harakat === "zavod.yuborildi");
tekshir("Zavod yuborilishi auditda", Boolean(zavodAudit), "topilmadi");
tekshir("Kim yubordi", zavodAudit?.kimNomi === "Zavod Sinovchi", zavodAudit?.kimNomi);
tekshir("JobReceipt auditda", (zavodAudit?.ozgarishlar ?? []).some((o) => o.maydon === "zavodOrderId"), "orderId yo'q");
tekshir("Idempotentlik kaliti auditda", (zavodAudit?.ozgarishlar ?? []).some((o) => o.maydon === "idempotentlikKaliti"), "kalit yo'q");

/* ═══════════════════════ 4. XATO HOLATLARI ═══════════════════════ */

console.log("\n════════ 4. ZAVOD XATO HOLATLARI ════════\n");

/* Fayl qismi yetishmaydi — faqat DXF yuklab, preview'siz topshiriq */
const f2 = await yukla([["cut", dxfYasa("faqat-dxf"), "faqat-cut.dxf"]]);
const T2 = await api("topshiriq", {
  usul: "POST",
  body: { modelNomi: "Preview'siz", miqdor: 10, fayllar: f2.data },
});
tekshir("Preview'siz topshiriq — ogoh", Boolean(T2.ogoh), T2.ogoh);

await api("topshiriq", { usul: "POST", id: T2.data?.id, amal: "holat", body: { holat: "koribChiqildi" } });
await api("topshiriq", { usul: "POST", id: T2.data?.id, amal: "holat", body: { holat: "qabulQilindi", sabab: "Sinov" } });
const yubor2 = await api("topshiriq", { usul: "POST", id: T2.data?.id, amal: "zavodga" });
tekshir("Qism yetishmasa xato", yubor2.ok === false || yubor2.natija?.holat === "xato", `${yubor2.status} ${yubor2.natija?.holat}`);
tekshir("Tushunarli xabar", Boolean(yubor2.natija?.xabar?.includes("yetishmayapti")), yubor2.natija?.xabar);

/* ═══════════════════════ 5. PROTOKOL MOCK'DA ═══════════════════════ */

console.log("\n════════ 5. ZAVOD PROTOKOLI (to'g'ridan-to'g'ri mock) ════════\n");

/* 401 — kalitsiz */
const kalitsiz = await fetch(`${MOCK}/api/v1/jobs`, { method: "POST", body: new FormData() });
tekshir("Kalitsiz → 401", kalitsiz.status === 401, String(kalitsiz.status));

/* 422 — job'siz */
const jobSiz = new FormData();
jobSiz.append("preview", pdfYasa("x"), "p.pdf");
jobSiz.append("cut", dxfYasa("x"), "c.dxf");
const r422 = await fetch(`${MOCK}/api/v1/jobs`, {
  method: "POST", headers: { "X-API-Key": "atk_test_kalit_123" }, body: jobSiz,
});
const j422 = await r422.json();
tekshir("job'siz → 422", r422.status === 422, String(r422.status));
tekshir("Xabar job haqida", j422.error?.includes("job"), j422.error);

/* 422 — preview formati xato */
const xatoFormat = new FormData();
xatoFormat.append("job", new Blob([jobYasa("X-1", { M: 1 })], { type: "application/json" }), "j.json");
xatoFormat.append("preview", new Blob(["xlsx"], { type: "application/vnd.ms-excel" }), "p.xlsx");
xatoFormat.append("cut", dxfYasa("x"), "c.dxf");
const rF = await fetch(`${MOCK}/api/v1/jobs`, {
  method: "POST", headers: { "X-API-Key": "atk_test_kalit_123" }, body: xatoFormat,
});
const jF = await rF.json();
tekshir("preview .xlsx → 422", rF.status === 422, String(rF.status));
tekshir("Format xatosi aniq", jF.error?.includes("preview formati"), jF.error);

/* 422 — sizes da kalit yetishmaydi */
const kamSizes = new FormData();
kamSizes.append("job", new Blob([JSON.stringify({ designCode: "X-2", sizes: { M: 10 } })], { type: "application/json" }), "j.json");
kamSizes.append("preview", pdfYasa("x"), "p.pdf");
kamSizes.append("cut", dxfYasa("x"), "c.dxf");
const rS = await fetch(`${MOCK}/api/v1/jobs`, {
  method: "POST", headers: { "X-API-Key": "atk_test_kalit_123" }, body: kamSizes,
});
const jS = await rS.json();
tekshir("sizes to'liq emas → 422", rS.status === 422, String(rS.status));
tekshir("Yetishmagan kalitlar sanaldi", jS.error?.includes("XS") || jS.error?.includes("S"), jS.error);

/* Idempotentlik — bir xil kalit bilan ikki marta */
const idemForma = () => {
  const f = new FormData();
  f.append("job", new Blob([jobYasa("IDEM-1", { M: 5 })], { type: "application/json" }), "j.json");
  f.append("preview", pdfYasa("x"), "p.pdf");
  f.append("cut", dxfYasa("x"), "c.dxf");
  return f;
};
const i1 = await fetch(`${MOCK}/api/v1/jobs`, {
  method: "POST",
  headers: { "X-API-Key": "atk_test_kalit_123", "Idempotency-Key": "sinov-idem-1" },
  body: idemForma(),
});
const i1j = await i1.json();
const i2 = await fetch(`${MOCK}/api/v1/jobs`, {
  method: "POST",
  headers: { "X-API-Key": "atk_test_kalit_123", "Idempotency-Key": "sinov-idem-1" },
  body: idemForma(),
});
const i2j = await i2.json();
tekshir("Birinchi yuborish 200", i1.status === 200, String(i1.status));
tekshir("Takroriy 200 + ogohlantirish", i2.status === 200 && (i2j.ogohlantirish?.length ?? 0) > 0, JSON.stringify(i2j.ogohlantirish));
tekshir("Aynan o'sha JobReceipt", i1j.id === i2j.id, `${i1j.id} vs ${i2j.id}`);

/* ═══════════════════════ YAKUN ═══════════════════════ */

console.log("\n════════════════════════════════════════");
console.log(`${otdi} o'tdi · ${yiqildi} yiqildi`);
if (yiqildi > 0) process.exit(1);
