/**
 * ATELIER.OS — API uchdan-uchiga sinov (E2E)
 * ==========================================
 *
 * To'liq demo ssenariy: kirish → topshiriq → qabul → partiya →
 * bosqichlar → sifat → ombor → jo'natish → hisobot → audit.
 *
 * Server: `npx vite-node scripts/api-server.mjs` (yoki `npm run api:dev`)
 * Manzil: `ATELIER_API` env yoki http://127.0.0.1:3999
 *
 * Bu sinov **haqiqiy HTTP** orqali ishlaydi — mock emas. Shu sababli
 * u autentifikatsiya, ruxsat, validatsiya va saqlashni birga tekshiradi.
 */

const BAZA = (process.env.ATELIER_API ?? "http://127.0.0.1:3999").replace(/\/$/, "");

let otdi = 0;
let yiqildi = 0;
function tekshir(nom, shart, izoh = "") {
  if (shart) { otdi++; console.log(`  ✅ ${nom}`); }
  else { yiqildi++; console.log(`  ❌ ${nom}${izoh ? ` — ${izoh}` : ""}`); }
}

let TOKEN = "";
let XODIM_ID = "";
/** Boshidagi holat — test deltalarni tekshiradi, mutlaq sonlarni emas.
    Sabab: server xotirasi qayta ishga tushmaydi, oldingi yugurish qoladi. */
let BAZA_HOLAT = { partiyalar: 0, reja: 0, haqiqiy: 0, tekshirilgan: 0, brak: 0, jonatilgan: 0, qolgan: 0 };

async function api(yol, { usul = "GET", body, token, id, amal, mohiyat } = {}) {
  const u = new URL(`${BAZA}/api/ish`);
  u.searchParams.set("yol", yol);
  if (id) u.searchParams.set("id", id);
  if (amal) u.searchParams.set("amal", amal);
  const t = token ?? TOKEN;

  const r = await fetch(u, {
    method: usul,
    headers: {
      "Content-Type": "application/json",
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null;
  try { j = await r.json(); } catch { /* bo'sh javob */ }
  return { status: r.status, ...(j ?? {}), mohiyat };
}

const sonlar = (n) => Number(n).toLocaleString();

/* ═════════════ 0. SALOMATLIK ═════════════ */

console.log("\n════════ 0. SERVER HOLATI ════════\n");
const sal = await api("salomatlik", { token: "" });
tekshir("Server javob beradi", sal.ok === true, `status ${sal.status}`);
tekshir("Saqlash turi ko'rsatilgan", ["xotira", "postgres"].includes(sal.data?.saqlash), sal.data?.saqlash);
if (sal.data?.saqlash === "xotira") {
  console.log(`  ℹ️  ${sal.data.ogoh}`);
}

/* ═════════════ 1. AUTH ═════════════ */

console.log("\n════════ 1. AUTENTIFIKATSIYA ════════\n");

const kirmasdan = await api("topshiriq", { token: "" });
tekshir("Tokensiz → 401", kirmasdan.status === 401, `status ${kirmasdan.status}`);

const soxta = await api("topshiriq", { token: "soxta.token" });
tekshir("Soxta token → 401", soxta.status === 401, `status ${soxta.status}`);

const qisqa = await api("auth/kirish", { usul: "POST", body: { nom: "A" }, token: "" });
tekshir("1 belgili ism → 400", qisqa.status === 400, `status ${qisqa.status}`);

const kir = await api("auth/kirish", { usul: "POST", body: { nom: "Jasur Texnolog" }, token: "" });
tekshir("Kirish muvaffaqiyatli", kir.ok === true && typeof kir.data?.token === "string", `status ${kir.status}`);
TOKEN = kir.data?.token ?? "";
XODIM_ID = kir.data?.xodim?.id ?? "";
tekshir("Birinchi foydalanuvchi — admin", kir.data?.xodim?.rol === "admin", kir.data?.xodim?.rol);

const men = await api("auth/men");
tekshir("Sessiya tiklandi", men.ok === true && men.data?.ism === "Jasur Texnolog", men.data?.ism);

/* ═════════════ 1b. BAZAVIY HOLAT ═════════════ */

console.log("\n════════ 1b. BAZAVIY HOLAT (delta uchun) ════════\n");
const bazaH = await api("hisobot");
const bazaO = await api("ombor");
BAZA_HOLAT = {
  partiyalar: bazaH.data?.faolPartiyalar ?? 0,
  faolPartiyalar: bazaH.data?.faolPartiyalar ?? 0,
  reja: bazaH.data?.rejaJami ?? 0,
  rejaJami: bazaH.data?.rejaJami ?? 0,
  haqiqiy: bazaH.data?.haqiqiyJami ?? 0,
  haqiqiyJami: bazaH.data?.haqiqiyJami ?? 0,
  tekshirilgan: bazaH.data?.tekshirilganJami ?? 0,
  tekshirilganJami: bazaH.data?.tekshirilganJami ?? 0,
  brak: bazaH.data?.brakJami ?? 0,
  brakJami: bazaH.data?.brakJami ?? 0,
  jonatilgan: bazaH.data?.jonatilganJami ?? 0,
  jonatilganJami: bazaH.data?.jonatilganJami ?? 0,
  qolgan: bazaH.data?.qolganJami ?? 0,
  qolganJami: bazaH.data?.qolganJami ?? 0,
  paxta: bazaO.data?.qoldiqlar?.find((q) => q.nom === "Paxta trikotaj")?.miqdor ?? 0,
};
console.log(`  ℹ️  Baza: ${BAZA_HOLAT.faolPartiyalar} partiya · ${BAZA_HOLAT.rejaJami} dona reja · paxta ${BAZA_HOLAT.paxta} m`);

/* ═════════════ 2. TOPSHIRIQ ═════════════ */

console.log("\n════════ 2. TOPSHIRIQ — YARATISH VA QABUL ════════\n");

const faylsiz = await api("topshiriq", {
  usul: "POST",
  body: { modelNomi: "Test", miqdor: 0 },
});
tekshir("Miqdor 0 → 400", faylsiz.status === 400, `status ${faylsiz.status}`);
tekshir("Maydon xatosi ko'rsatilgan", Boolean(faylsiz.xatolar?.miqdor), JSON.stringify(faylsiz.xatolar));

const modelsiz = await api("topshiriq", { usul: "POST", body: { miqdor: 50 } });
tekshir("Modelsiz → 400", modelsiz.status === 400, `status ${modelsiz.status}`);

/* Fayllar yetishmayapti — yaratiladi, lekin ogoh */
const T1 = await api("topshiriq", {
  usul: "POST",
  body: {
    modelNomi: "Raglan sviter",
    modelKodi: "SW-001",
    miqdor: 120,
    razmerlar: { S: 20, M: 40, L: 40, XL: 20 },
    fayllar: [
      { id: "f1", nom: "andoza.dxf", tur: "dxf", hajmBayt: 48000, yuklanganVaqt: new Date().toISOString(), tekshirilgan: true },
    ],
  },
});
tekshir("Topshiriq yaratildi", T1.ok === true && T1.status === 201, `status ${T1.status}`);
tekshir("Raqam berildi", /^ATL-\d{4}-\d{4}$/.test(T1.data?.raqam ?? ""), T1.data?.raqam);
tekshir("Holat «yangi»", T1.data?.holat === "yangi", T1.data?.holat);
tekshir("PDF yetishmasligi ogohlantirildi", Boolean(T1.ogoh?.includes(".pdf")), T1.ogoh);

const TID = T1.data?.id;

const T1b = await api("topshiriq", {
  usul: "PATCH", id: TID,
  body: {
    fayllar: [
      { id: "f1", nom: "andoza.dxf", tur: "dxf", hajmBayt: 48000, yuklanganVaqt: new Date().toISOString(), tekshirilgan: true },
      { id: "f2", nom: "ish-varaqasi.pdf", tur: "pdf", hajmBayt: 120000, yuklanganVaqt: new Date().toISOString(), tekshirilgan: true },
    ],
  },
});
tekshir("Fayllar to'ldirildi", T1b.ok === true && (T1b.data?.fayllar?.length ?? 0) === 2, `${T1b.status} · ${T1b.data?.fayllar?.length} fayl · ${T1b.xato ?? ""}`);

/* Holat: yangi → qabulQilindi — ruxsat etilmagan o'tish */
const sakrab = await api("topshiriq", {
  usul: "POST", id: TID, amal: "holat",
  body: { holat: "qabulQilindi", sabab: "Test" },
});
tekshir("Sakrab o'tish rad etildi", sakrab.status === 409, `status ${sakrab.status}`);

/* Sababsiz rad */
const sababsiz = await api("topshiriq", {
  usul: "POST", id: TID, amal: "holat",
  body: { holat: "koribChiqildi" },
});
tekshir("Ko'rib chiqildi — sabab shart emas", sababsiz.status === 200, `status ${sababsiz.status}`);

const qabul = await api("topshiriq", {
  usul: "POST", id: TID, amal: "holat",
  body: { holat: "qabulQilindi", sabab: "Barcha fayllar joyida, texnik paket to'g'ri" },
});
tekshir("Qabul qilindi", qabul.ok === true && qabul.data?.holat === "qabulQilindi", `${qabul.status} ${qabul.data?.holat}`);
tekshir("Qaror kim qildi — saqlandi", qabul.data?.qarorKimNomi === "Jasur Texnolog", qabul.data?.qarorKimNomi);
tekshir("Qaror vaqti — saqlandi", Boolean(qabul.data?.qarorVaqt));
tekshir("Qaror sababi — saqlandi", qabul.data?.qarorSabab?.includes("texnik paket"), qabul.data?.qarorSabab);

/* Qabul qilingandan keyin tahrirlash mumkin emas */
const qabuldanKeyin = await api("topshiriq", {
  usul: "PATCH", id: TID, body: { miqdor: 999 },
});
tekshir("Qabul qilinganni tahrirlab bo'lmaydi", qabuldanKeyin.status === 409, `status ${qabuldanKeyin.status}`);

/* Rad etish oqimi — alohida topshiriq */
const T2 = await api("topshiriq", {
  usul: "POST",
  body: {
    modelNomi: "Buzuq andoza", miqdor: 30,
    fayllar: [
      { id: "x1", nom: "andoza.dxf", tur: "dxf", hajmBayt: 1000, yuklanganVaqt: new Date().toISOString(), tekshirilgan: true },
      { id: "x2", nom: "varaqa.pdf", tur: "pdf", hajmBayt: 2000, yuklanganVaqt: new Date().toISOString(), tekshirilgan: true },
    ],
  },
});
const radEt = await api("topshiriq", {
  usul: "POST", id: T2.data?.id, amal: "holat",
  body: { holat: "radEtildi", sabab: "Chok paylari 2 mm — sanoat uchun juda kam (min 6 mm)" },
});
tekshir("Rad etildi", radEt.ok === true && radEt.data?.holat === "radEtildi", radEt.data?.holat);
tekshir("Rad sababi saqlandi", radEt.data?.qarorSabab?.includes("6 mm"), radEt.data?.qarorSabab);

/* Noto'g'ri katta fayl */
const katta = await api("topshiriq", {
  usul: "POST",
  body: {
    modelNomi: "Katta fayl", miqdor: 10,
    fayllar: [{ id: "k1", nom: "ulkan.dxf", tur: "dxf", hajmBayt: 80 * 1024 * 1024, yuklanganVaqt: new Date().toISOString(), tekshirilgan: false }],
  },
});
tekshir("Katta fayl ogohlantirildi", Boolean(katta.ogoh?.includes("muammo")), katta.ogoh);

/* ═════════════ 3. PARTIYA ═════════════ */

console.log("\n════════ 3. PARTIYA — YARATISH VA BOSQICHLAR ════════\n");

const P1 = await api("partiya", {
  usul: "POST",
  body: {
    modelNomi: "Raglan sviter", modelKodi: "SW-001", mijoz: "Toshkent Tekstil MChJ",
    rejaMiqdor: 120, ustuvorlik: "yuqori",
    muddat: new Date(Date.now() + 7 * 864e5).toISOString(),
    topshiriqId: TID,
  },
});
tekshir("Partiya yaratildi", P1.ok === true && P1.status === 201, `status ${P1.status}`);
tekshir("Partiya raqami", /^P-\d{4}-\d{4}$/.test(P1.data?.raqam ?? ""), P1.data?.raqam);
tekshir("QR token berildi", (P1.data?.qrToken ?? "").length === 20, String(P1.data?.qrToken?.length));
tekshir("Boshlang'ich bosqich — yangi", P1.data?.joriyBosqichId === "yangi", P1.data?.joriyBosqichId);
tekshir("Bosqich yozuvi ochildi", P1.data?.bosqichlar?.length === 1);

const PID = P1.data?.id;
const QR = P1.data?.qrToken;

/* Miqdorsiz partiya */
const miqdorsiz = await api("partiya", { usul: "POST", body: { modelNomi: "X" } });
tekshir("Miqdorsiz partiya → 400", miqdorsiz.status === 400, String(miqdorsiz.status));

/* Bosqich: sakrash rad etiladi */
const sakrash = await api("partiya", {
  usul: "POST", id: PID, amal: "bosqich", body: { bosqichId: "tikish" },
});
tekshir("Bosqich sakrashi rad etildi", sakrash.status === 409, `${sakrash.status} ${sakrash.xato}`);

/* To'g'ri ketma-ket o'tish */
const ketma = ["andoza", "bichish", "tikish"];
for (const b of ketma) {
  const r = await api("partiya", { usul: "POST", id: PID, amal: "bosqich", body: { bosqichId: b } });
  tekshir(`Bosqich → ${b}`, r.ok === true && r.data?.joriyBosqichId === b, `${r.status} ${r.xato ?? ""}`);
}

/* Oldingi bosqich yopilganmi */
const Pdet = await api("partiya", { id: PID });
const yopiq = Pdet.data?.partiya?.bosqichlar?.filter((b) => b.tugadiVaqt).length ?? 0;
tekshir("Oldingi bosqichlar yopildi", yopiq >= 3, `${yopiq} ta yopilgan`);
tekshir("Mas'ul qayd etildi", Pdet.data?.partiya?.bosqichlar?.some((b) => b.masulNomi), "masul bor");

/* Orqaga qaytish */
const orqaga = await api("partiya", { usul: "POST", id: PID, amal: "bosqich", body: { bosqichId: "bichish" } });
tekshir("Orqaga qaytish mumkin", orqaga.ok === true, String(orqaga.status));
await api("partiya", { usul: "POST", id: PID, amal: "bosqich", body: { bosqichId: "tikish" } });

/* Haqiqiy miqdorni yangilash */
const haqiqiy = await api("partiya", { usul: "PATCH", id: PID, body: { haqiqiyMiqdor: 118 } });
tekshir("Haqiqiy miqdor yangilandi", haqiqiy.data?.haqiqiyMiqdor === 118, String(haqiqiy.data?.haqiqiyMiqdor));

/* ═════════════ 4. SIFAT ═════════════ */

console.log("\n════════ 4. SIFAT NAZORATI ════════\n");

const notogri = await api("sifat", {
  usul: "POST",
  body: { partiyaId: PID, tekshirildi: 100, yaroqli: 90, brak: 4, qaytaIshlash: 2 },
});
tekshir("Yig'indi mos emas → 400", notogri.status === 400, `${notogri.status} ${notogri.xato}`);

const sababsizBrak = await api("sifat", {
  usul: "POST",
  body: { partiyaId: PID, tekshirildi: 100, yaroqli: 94, brak: 4, qaytaIshlash: 2 },
});
tekshir("Brak sababsiz → 400", sababsizBrak.status === 400, `${sababsizBrak.status}`);
tekshir("Brak sababi so'raldi", Boolean(sababsizBrak.xatolar?.brakSababi), JSON.stringify(sababsizBrak.xatolar));

const S1 = await api("sifat", {
  usul: "POST",
  body: {
    partiyaId: PID, tekshirildi: 100, yaroqli: 94, brak: 4, qaytaIshlash: 2,
    brakSababi: "Yon chokda tikuv uzilishi", brakTuri: "tikuv",
  },
});
tekshir("Sifat yozildi", S1.ok === true && S1.status === 201, `${S1.status}`);
tekshir("Tekshirgan xodim qayd etildi", S1.data?.tekshirganNomi === "Jasur Texnolog", S1.data?.tekshirganNomi);

/* Brak chegaradan oshsa — ogoh */
const S2 = await api("sifat", {
  usul: "POST",
  body: {
    partiyaId: PID, tekshirildi: 50, yaroqli: 40, brak: 10, qaytaIshlash: 0,
    brakSababi: "Mato nuqsoni", brakTuri: "mato",
  },
});
tekshir("Brak 20% → ogohlantirish", Boolean(S2.ogoh?.includes("chegaradan")), S2.ogoh);

const Slist = await api("sifat", { usul: "GET" });
tekshir("Sifat ro'yxati", (Slist.data?.length ?? 0) >= 2, String(Slist.data?.length));

/* ═════════════ 5. OMBOR ═════════════ */

console.log("\n════════ 5. OMBOR ════════\n");

const kirim = await api("ombor", {
  usul: "POST",
  body: { harakat: "kirim", tur: "material", nom: "Paxta trikotaj", birlik: "m", miqdor: 240, ombor: "Asosiy" },
});
tekshir("Kirim yozildi", kirim.ok === true && kirim.status === 201, String(kirim.status));

const chiqim = await api("ombor", {
  usul: "POST",
  body: { harakat: "chiqim", tur: "material", nom: "Paxta trikotaj", birlik: "m", miqdor: 86, ombor: "Asosiy", sabab: "Partiya P uchun" },
});
tekshir("Chiqim yozildi", chiqim.ok === true, String(chiqim.status));

const omb = await api("ombor");
const qoldiq = omb.data?.qoldiqlar?.find((q) => q.nom === "Paxta trikotaj");
tekshir("Qoldiq hisoblandi (kirim − chiqim)", qoldiq !== undefined && Number.isFinite(qoldiq.miqdor), String(qoldiq?.miqdor));
/* Aniq formula: oldingi qoldiq + 240 − 86 */
tekshir("Qoldiq formulasi to'g'ri", qoldiq?.miqdor === (BAZA_HOLAT.paxta ?? 0) + 154, `${qoldiq?.miqdor} (baza ${BAZA_HOLAT.paxta ?? 0})`);

/* Manfiy qoldiq */
const kopChiqim = await api("ombor", {
  usul: "POST",
  body: { harakat: "chiqim", tur: "material", nom: "Paxta trikotaj", birlik: "m", miqdor: 500, ombor: "Asosiy" },
});
tekshir("Manfiy qoldiq ogohlantirildi", Boolean(kopChiqim.ogoh?.includes("manfiy")), kopChiqim.ogoh);

/* ═════════════ 6. JO'NATISH ═════════════ */

console.log("\n════════ 6. JO'NATISH — QISMAN ════════\n");

const J1 = await api("jonatish", {
  usul: "POST",
  body: { partiyaId: PID, miqdor: 50, manzil: "Toshkent, Chilonzor 5", transport: "Yuk mashinasi" },
});
tekshir("Jo'natish 1 — 50 dona", J1.ok === true && J1.status === 201, `${J1.status} ${J1.xato ?? ""}`);

const J2 = await api("jonatish", {
  usul: "POST",
  body: { partiyaId: PID, miqdor: 40, manzil: "Toshkent, Chilonzor 5" },
});
tekshir("Jo'natish 2 — 40 dona (qisman)", J2.ok === true, `${J2.status} ${J2.xato ?? ""}`);
tekshir("Qolgan miqdor qaytarildi", typeof J2.qolgan === "number" && J2.qolgan >= 0, String(J2.qolgan));

const ortiq = await api("jonatish", {
  usul: "POST",
  body: { partiyaId: PID, miqdor: 999, manzil: "X" },
});
tekshir("Ortiq jo'natish rad etildi", ortiq.status === 409, `${ortiq.status}`);
tekshir("Qolgan miqdor xabarda ko'rsatildi", /faqat \d+ dona/i.test(ortiq.xato ?? ""), ortiq.xato);

/* ═════════════ 7. QR (OMMAVIY) ═════════════ */

console.log("\n════════ 7. QR — OMMAVIY SAHIFA ════════\n");

const qr = await api("qr", { token: "", body: undefined, usul: "GET", id: undefined }).catch(() => null);
void qr;

const qrU = new URL(`${BAZA}/api/ish`);
qrU.searchParams.set("yol", "qr");
qrU.searchParams.set("token", QR);
const qrR = await fetch(qrU);
const qrJ = await qrR.json();
tekshir("QR ochildi (auth yo'q)", qrR.status === 200 && qrJ.ok === true, String(qrR.status));
tekshir("Partiya raqami ko'rsatildi", qrJ.data?.partiyaRaqam?.startsWith("P-"), qrJ.data?.partiyaRaqam);
tekshir("Joriy bosqich ko'rsatildi", Boolean(qrJ.data?.joriyBosqich), qrJ.data?.joriyBosqich);
tekshir("Bosqichlar ro'yxati", (qrJ.data?.bosqichlar?.length ?? 0) >= 5, String(qrJ.data?.bosqichlar?.length));

/* Maxfiy ma'lumot chiqmasligi */
const qrMatn = JSON.stringify(qrJ);
tekshir("QR da mijoz nomi YO'Q", !qrMatn.includes("Toshkent Tekstil"), "mijoz chiqib ketdi!");
tekshir("QR da mas'ul xodim YO'Q", !qrMatn.includes("Jasur Texnolog"), "xodim chiqib ketdi!");
tekshir("QR da izoh YO'Q", !qrMatn.includes("izoh"), "izoh chiqib ketdi!");

const yomonQr = new URL(`${BAZA}/api/ish`);
yomonQr.searchParams.set("yol", "qr");
yomonQr.searchParams.set("token", "yoq-bunday-token");
const yomonR = await fetch(yomonQr);
const yomonJ = await yomonR.json();
tekshir("Yaroqsiz QR → 404", yomonR.status === 404, String(yomonR.status));
tekshir("Tushunarli xabar", Boolean(yomonJ.xato?.includes("yaroqsiz")), yomonJ.xato);

/* ═════════════ 8. HISOBOT ═════════════ */

console.log("\n════════ 8. RAHBAR HISOBOTI ════════\n");

const H = await api("hisobot");
const d = (k) => (H.data?.[k] ?? 0) - (BAZA_HOLAT[k] ?? 0);
tekshir("Hisobot olindi", H.ok === true, String(H.status));
tekshir("Faol partiyalar +1", d("faolPartiyalar") === 1, `${BAZA_HOLAT.faolPartiyalar} → ${H.data?.faolPartiyalar}`);
tekshir("Reja jami +120", d("rejaJami") === 120, `${BAZA_HOLAT.rejaJami} → ${H.data?.rejaJami}`);
tekshir("Haqiqiy +118", d("haqiqiyJami") === 118, `${BAZA_HOLAT.haqiqiyJami} → ${H.data?.haqiqiyJami}`);
tekshir("Tekshirilgan +150", d("tekshirilganJami") === 150, String(H.data?.tekshirilganJami));
tekshir("Brak +14", d("brakJami") === 14, String(H.data?.brakJami));
tekshir("Jo'natilgan +90", d("jonatilganJami") === 90, String(H.data?.jonatilganJami));
tekshir("Qolgan +28", d("qolganJami") === 28, String(H.data?.qolganJami));
tekshir("Brak foizi 0..100 oralig'ida", typeof H.data?.brakFoiz === "number" && H.data.brakFoiz >= 0 && H.data.brakFoiz <= 100, String(H.data?.brakFoiz));
tekshir("Bosqichlar taqsimoti", (H.data?.bosqichlar?.length ?? 0) >= 5, String(H.data?.bosqichlar?.length));

/* Raqamlar HAQIQIY saqlangan ma'lumotdan — formuladan qayta hisoblash */
const qayta = H.data ? Math.round((H.data.brakJami / Math.max(1, H.data.tekshirilganJami)) * 1000) / 10 : -1;
tekshir("Brak foizi qayta hisoblash bilan mos", qayta === H.data?.brakFoiz, `${qayta} vs ${H.data?.brakFoiz}`);

/* ═════════════ 9. AUDIT ═════════════ */

console.log("\n════════ 9. AUDIT JURNALI ════════\n");

const A = await api("audit", { id: undefined });
tekshir("Audit yozuvlari bor", (A.data?.length ?? 0) > 0, String(A.data?.length));

const holatAudit = (A.data ?? []).find((a) => a.obyekt === "topshiriq" && a.harakat === "holat");
tekshir("Holat o'zgarishi qayd etildi", Boolean(holatAudit), "topilmadi");
tekshir("Kim qilgani yozildi", holatAudit?.kimNomi === "Jasur Texnolog", holatAudit?.kimNomi);
tekshir("Eski va yangi qiymat", Array.isArray(holatAudit?.ozgarishlar) && holatAudit.ozgarishlar.length >= 2, String(holatAudit?.ozgarishlar?.length));

const bosqichAudit = (A.data ?? []).find((a) => a.obyekt === "partiya" && a.harakat === "bosqich");
tekshir("Bosqich o'zgarishi qayd etildi", Boolean(bosqichAudit));

const sifatAudit = (A.data ?? []).find((a) => a.obyekt === "sifat");
tekshir("Sifat yozuvi qayd etildi", Boolean(sifatAudit));

const omborAudit = (A.data ?? []).find((a) => a.obyekt === "ombor");
tekshir("Ombor harakati qayd etildi", Boolean(omborAudit));

/* ═════════════ 10. RUXSATLAR (ROLLAR) ═════════════ */

console.log("\n════════ 10. ROLLAR VA RUXSAT ════════\n");

/* Admin yangi xodim qo'shadi — omborchi */
const omborchiKir = await api("auth/kirish", {
  usul: "POST", body: { nom: "Dilnoza Omborchi", rol: "ombor" }, token: TOKEN,
});
tekshir("Omborchi qo'shildi", omborchiKir.ok === true && omborchiKir.data?.xodim?.rol === "ombor", omborchiKir.data?.xodim?.rol);
const OMBOR_TOKEN = omborchiKir.data?.token;

/* Omborchi partiya yarata olmaydi */
const omborPartiya = await api("partiya", {
  usul: "POST", token: OMBOR_TOKEN,
  body: { modelNomi: "Ruxsat testi", rejaMiqdor: 10 },
});
tekshir("Omborchi partiya yarata olmaydi → 403", omborPartiya.status === 403, String(omborPartiya.status));

/* Omborchi omborga yozadi — mumkin */
const omborYoz = await api("ombor", {
  usul: "POST", token: OMBOR_TOKEN,
  body: { harakat: "kirim", tur: "material", nom: "Ip", birlik: "kg", miqdor: 20, ombor: "Asosiy" },
});
tekshir("Omborchi kirim qila oladi", omborYoz.ok === true, String(omborYoz.status));

/* Omborchi sifat yozolmaydi */
const omborSifat = await api("sifat", {
  usul: "POST", token: OMBOR_TOKEN,
  body: { partiyaId: PID, tekshirildi: 10, yaroqli: 10, brak: 0, qaytaIshlash: 0 },
});
tekshir("Omborchi sifat yozolmaydi → 403", omborSifat.status === 403, String(omborSifat.status));

/* Ko'ruvchi hech narsa yozmaydi */
const koruvchiKir = await api("auth/kirish", {
  usul: "POST", body: { nom: "Aliyev Kuzatuvchi", rol: "koruvchi" }, token: TOKEN,
});
const KOR_TOKEN = koruvchiKir.data?.token;
const korPartiya = await api("partiya", {
  usul: "POST", token: KOR_TOKEN, body: { modelNomi: "X", rejaMiqdor: 5 },
});
tekshir("Ko'ruvchi partiya yarata olmaydi → 403", korPartiya.status === 403, String(korPartiya.status));

const korKorish = await api("partiya", { token: KOR_TOKEN });
tekshir("Ko'ruvchi ko'ra oladi", korKorish.ok === true && Array.isArray(korKorish.data), String(korKorish.status));

/* Rolni o'zgartirish — faqat admin */
const rolOzgar = await api("xodimlar", {
  usul: "PATCH", body: { id: koruvchiKir.data?.xodim?.id, rol: "sifat" },
});
tekshir("Admin rolni o'zgartirdi", rolOzgar.ok === true && rolOzgar.data?.rol === "sifat", rolOzgar.data?.rol);

const xodimlar = await api("xodimlar");
tekshir("Xodimlar ro'yxati", (xodimlar.data?.length ?? 0) >= 3, String(xodimlar.data?.length));

/* ═════════════ 11. DEMO SSENARIY ═════════════ */

console.log("\n════════ 11. DEMO SSENARIY ════════\n");

const demo = await api("demo/yukla", { usul: "POST" });
tekshir("Demo yuklandi", demo.ok === true && demo.status === 201, `${demo.status} ${demo.xato ?? ""}`);
tekshir("2 partiya yaratildi", demo.data?.partiyalar?.length === 2, String(demo.data?.partiyalar?.length));

/* Demo'dan keyin hisobot yangilandi */
const H2 = await api("hisobot");
tekshir("Hisobot yangilandi", (H2.data?.faolPartiyalar ?? 0) >= 3, String(H2.data?.faolPartiyalar));
tekshir("Kechikkan partiya aniqlandi", (H2.data?.kechikkan ?? 0) >= 1, String(H2.data?.kechikkan));

/* Demo partiya QR bilan ochiladi */
const demoPartiyalar = await api("partiya");
const demoTok = demoPartiyalar.data?.find((p) => p.modelNomi === "Raglan sviter" && p.rejaMiqdor === 120 && p.id !== PID);
if (demoTok) {
  const dqr = new URL(`${BAZA}/api/ish`);
  dqr.searchParams.set("yol", "qr");
  dqr.searchParams.set("token", demoTok.qrToken);
  const dqrR = await fetch(dqr);
  const dqrJ = await dqrR.json();
  tekshir("Demo partiya QR bilan ochiladi", dqrR.status === 200, String(dqrR.status));
  tekshir("Demo partiya bosqichi to'g'ri", dqrJ.data?.joriyBosqich === "Tikish", dqrJ.data?.joriyBosqich);
}

/* ═════════════ YAKUN ═════════════ */

console.log("\n════════════════════════════════════════");
console.log(`${otdi} o'tdi · ${yiqildi} yiqildi`);
console.log(`Sinov: ${sonlar(otdi + yiqildi)} tekshiruv, haqiqiy HTTP orqali`);
if (yiqildi > 0) process.exit(1);
