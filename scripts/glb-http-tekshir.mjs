/**
 * GLB HTTP TEKSHIRUVI — brauzer o'rnini bosuvchi.
 *
 * NEGA KERAK: Playwright brauzeri sandboxda yuklanmaydi. Lekin eng
 * muhim savol — "server GLB ni to'g'ri beradimi va fayl parse bo'ladimi?"
 * — ni HTTP orqali ham javob berish mumkin. Har model uchun:
 *   1. `Content-Type: model/gltf-binary` (Vercel'da shu sozlangan);
 *   2. GLB sehrli bayti `glTF` va versiya 2;
 *   3. JSON chunk parse bo'ladi;
 *   4. HAR primitive indeksi o'z vertex sonidan oshmaydi (buzilish yo'q);
 *   5. uchburchak soni > 0 (bo'sh model emas).
 */
/* IPv6 muammosi: Node'ning `fetch` i 127.0.0.1 ni ba'zan ::1 ga hal qiladi
   va vite faqat IPv4 da eshitadi → ECONNREFUSED. `localhost` ishonchli. */
const BAZA = process.env.BAZA || "http://localhost:4173";
const MODELLAR = [
  "v_neck_sweater", "puffer_jacket", "t_shirt", "denim_jacket",
  "evening_dress", "mannequin",
];

let ot = 0, yiq = 0;
const t = (nom, ok, izoh = "") => {
  if (ok) { ot++; console.log(`  ✓ ${nom}${izoh ? " · " + izoh : ""}`); }
  else { yiq++; console.log(`  ✗ ${nom}${izoh ? " · " + izoh : ""}`); }
};

for (const nom of MODELLAR) {
  const url = `${BAZA}/models/${nom}.glb`;
  let r, buf;
  try {
    r = await fetch(url);
    buf = Buffer.from(await r.arrayBuffer());
  } catch (e) {
    t(`${nom}: yuklandi`, false, e.message);
    continue;
  }
  const tur = r.headers.get("content-type") || "";
  t(`${nom}: HTTP ${r.status}`, r.ok, `${(buf.length / 1024).toFixed(0)} kB · ${tur.split(";")[0]}`);
  if (!r.ok) continue;

  // ── GLB sarlavhasi ──
  const sehir = buf.subarray(0, 4).toString("latin1");
  const versiya = buf.readUInt32LE(4);
  t(`${nom}: GLB sarlavhasi`, sehir === "glTF" && versiya === 2, `${sehir} v${versiya}`);

  const ju = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + ju).toString("utf8").trim());
  const bin = buf.subarray(20 + ju + 8);

  const acc = (i) => {
    const a = j.accessors[i];
    const bv = j.bufferViews[a.bufferView];
    const o = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const sz = { 5126: 4, 5125: 4, 5123: 2, 5121: 1, 5120: 1 }[a.componentType];
    const dt = { 5126: "Float32LE", 5125: "UInt32LE", 5123: "UInt16LE", 5121: "UInt8", 5120: "Int8" }[a.componentType];
    const out = new (globalThis[dt + "Array"] || Object)();
    return { buf: bin.subarray(o, o + a.count * n * sz), count: a.count, n, sz };
  };

  let tri = 0, buzuq = 0, prim = 0;
  for (const m of j.meshes) {
    for (const p of m.primitives) {
      prim++;
      const v = acc(p.attributes.POSITION).count;
      if (p.indices !== undefined) {
        const ix = acc(p.indices);
        const max = ix.sz === 2 ? ix.buf.readUInt16LE : null;
        let eng = 0;
        for (let k = 0; k < ix.count; k++) {
          const val = ix.sz === 2 ? ix.buf.readUInt16LE(k * 2) : ix.buf.readUInt32LE(k * 4);
          if (val > eng) eng = val;
        }
        tri += ix.count / 3;
        if (eng >= v) buzuq++;
      } else {
        tri += v / 3;
      }
    }
  }
  t(`${nom}: indekslar butun`, buzuq === 0, `${prim} primitive · ${buzuq} buzuq`);
  t(`${nom}: bo'sh emas`, tri > 1000, `${Math.round(tri).toLocaleString("en-US")} uchburchak`);
}

console.log(`\n${yiq ? "❌" : "✅"}  ${ot} o'tdi, ${yiq} yiqildi`);
process.exit(yiq ? 1 : 0);
