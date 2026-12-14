/**
 * Mock Factory Ops server — integratsiya sinovi uchun
 * ==================================================
 *
 * HAQIQIY zavod (`54-206-19-175.sslip.io`) ga sandboxdan ulanish
 * mumkin emas (egress cheklangan). Lekin protokol aniq hujjatlashtirilgan,
 * shuning uchun uni **aynan takrorlaymiz** va integratsiyani to'liq
 * sinaymiz.
 *
 * Bu mock NIMA tekshiradi (haqiqiy server ham shuni qiladi):
 *   1. `X-API-Key` yo'q yoki noto'g'ri → 401
 *   2. `multipart/form-data` emas → 400
 *   3. `job` qismi yo'q → 422
 *   4. `job` JSON buzilgan → 422
 *   5. `preview` yoki `cut` yo'q → 422
 *   6. `preview` formati xato (.pdf/.svg emas) → 422
 *   7. `cut` formati xato (.dxf/.plt emas) → 422
 *   8. hajm > 50 MB → 413
 *   9. takroriy `Idempotency-Key` → 200 + ogohlantirish
 *  10. muvaffaqiyat → JobReceipt { id, holat, qabul, files }
 *
 * Ishga tushirish: `node scripts/mock-zavod.mjs`  (port 4001)
 * Sozlash: `FACTORY_URL=http://127.0.0.1:4001 FACTORY_API_KEY=atk_test`
 */

import http from "node:http";

const PORT = Number(process.env.PORT ?? 4001);
const KALIT = process.env.MOCK_KALIT ?? "atk_test_kalit_123";
const MAKS_HAJM = 50 * 1024 * 1024;

/** Takroriy yuborishni aniqlash uchun */
const korilganKalitlar = new Map();
/* Nechta ish yuborilgani — test uchun */
let ishSoni = 0;

/** multipart/form-data ni minimal parse qilish */
function formaOqi(baytlar, chegara) {
  const qismlar = [];
  const ajratgich = Buffer.from(`--${chegara}`);
  let boshlanish = 0;

  while (true) {
    const idx = baytlar.indexOf(ajratgich, boshlanish);
    if (idx < 0) break;
    if (boshlanish > 0) {
      qismlar.push(baytlar.subarray(boshlanish, idx));
    }
    boshlanish = idx + ajratgich.length + 2;
  }

  const natija = [];
  for (const qism of qismlar) {
    const tug = qism.indexOf("\r\n\r\n");
    if (tug < 0) continue;
    const sarlavha = qism.subarray(0, tug).toString("utf8");
    let data = qism.subarray(tug + 4);
    if (data.length >= 2 && data[data.length - 2] === 13 && data[data.length - 1] === 10) {
      data = data.subarray(0, data.length - 2);
    }
    const nomM = /name="([^"]*)"/i.exec(sarlavha);
    const faylM = /filename="([^"]*)"/i.exec(sarlavha);
    if (!nomM) continue;
    natija.push({
      nom: nomM[1],
      fayl: faylM ? faylM[1] : null,
      tur: (/Content-Type:\s*([^\r\n]+)/i.exec(sarlavha) ?? [])[1]?.trim() ?? null,
      data,
    });
  }
  return natija;
}

function javob(res, kod, data) {
  res.statusCode = kod;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/salomatlik") {
    return javob(res, 200, { ok: true, ishSoni, kalitBor: Boolean(KALIT) });
  }

  if (req.method !== "POST" || !req.url.startsWith("/api/v1/jobs")) {
    return javob(res, 404, { error: "Faqat POST /api/v1/jobs" });
  }

  /* ── 1. API kalit ── */
  const kalit = req.headers["x-api-key"];
  if (!kalit || kalit !== KALIT) {
    return javob(res, 401, { error: "API kalit noto'g'ri yoki yo'q" });
  }

  /* ── 2. Content-Type ── */
  const ct = req.headers["content-type"] ?? "";
  const chegM = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(ct);
  if (!chegM) {
    return javob(res, 400, { error: "multipart/form-data kutilgan" });
  }
  const chegara = (chegM[1] ?? chegM[2]).trim();

  /* ── Baytlarni o'qish ── */
  const bolaklar = [];
  let jami = 0;
  for await (const b of req) {
    jami += b.length;
    if (jami > MAKS_HAJM) {
      return javob(res, 413, { error: "Hajm 50 MB dan oshdi" });
    }
    bolaklar.push(b);
  }

  const qismlar = formaOqi(Buffer.concat(bolaklar), chegara);
  const nomlar = qismlar.map((q) => q.nom);

  /* ── 3. job majburiy ── */
  const job = qismlar.find((q) => q.nom === "job");
  if (!job) {
    return javob(res, 422, { error: "job qismi yo'q — ish varaqasi majburiy" });
  }

  /* ── 4. job JSON parse ── */
  let jobJson;
  try {
    jobJson = JSON.parse(job.data.toString("utf8"));
  } catch (e) {
    return javob(res, 422, { error: `job JSON buzilgan: ${e.message}` });
  }

  /* JobSheet qoidalari */
  if (jobJson.additionalProperties !== undefined) {
    return javob(res, 422, { error: "additionalProperties:false — ortiqcha maydon" });
  }
  if (!jobJson.designCode || !/^[A-Za-z0-9._-]{1,40}$/.test(jobJson.designCode)) {
    return javob(res, 422, { error: "designCode noto'g'ri (≤40, [A-Za-z0-9._-])" });
  }
  const sizes = jobJson.sizes ?? {};
  const oltita = ["XS", "S", "M", "L", "XL", "XXL"];
  const yetish = oltita.filter((k) => !(k in sizes));
  if (yetish.length) {
    return javob(res, 422, { error: `sizes da olti kalit ham kerak (yetishmaydi: ${yetish.join(",")})` });
  }
  if (oltita.every((k) => !(Number(sizes[k]) > 0))) {
    return javob(res, 422, { error: "sizes da kamida bittasi > 0 bo'lsin" });
  }

  /* ── 5. preview + cut ── */
  const preview = qismlar.find((q) => q.nom === "preview");
  const cutlar = qismlar.filter((q) => q.nom === "cut");
  if (!preview) return javob(res, 422, { error: "preview qismi yo'q (PDF/SVG)" });
  if (!cutlar.length) return javob(res, 422, { error: "cut qismi yo'q (DXF/PLT)" });

  /* ── 6-7. Formatlar ── */
  const pNom = (preview.fayl ?? "").toLowerCase();
  if (!pNom.endsWith(".pdf") && !pNom.endsWith(".svg")) {
    return javob(res, 422, { error: `preview formati xato: ${preview.fayl} (.pdf yoki .svg kerak)` });
  }
  for (const c of cutlar) {
    const cNom = (c.fayl ?? "").toLowerCase();
    if (!cNom.endsWith(".dxf") && !cNom.endsWith(".plt")) {
      return javob(res, 422, { error: `cut formati xato: ${c.fayl} (.dxf yoki .plt kerak)` });
    }
  }
  if (cutlar.length > 20) {
    return javob(res, 422, { error: "cut 20 tadan oshmasin" });
  }

  /* ── 9. Idempotentlik ── */
  const idem = req.headers["idempotency-key"];
  if (idem && korilganKalitlar.has(idem)) {
    const bor = korilganKalitlar.get(idem);
    return javob(res, 200, {
      ...bor,
      ogohlantirish: ["Bu paket allaqachon qabul qilingan — takroriy yuborish"],
    });
  }

  /* ── 10. Muvaffaqiyat — JobReceipt ── */
  ishSoni++;
  const receipt = {
    id: `JOB-${new Date().getFullYear()}-${String(ishSoni).padStart(5, "0")}`,
    holat: "yangi",
    qabul: new Date().toISOString(),
    designCode: jobJson.designCode,
    files: nomlar,
    sizes: jobJson.sizes,
  };
  if (idem) korilganKalitlar.set(idem, receipt);

  console.log(`[mock] ish qabul qilindi: ${receipt.id} · ${nomlar.join(",")} · ${(jami / 1024).toFixed(1)} KB`);
  return javob(res, 200, receipt);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Mock Factory Ops: http://0.0.0.0:${PORT}/api/v1/jobs`);
  console.log(`Kalit: ${KALIT}`);
});
