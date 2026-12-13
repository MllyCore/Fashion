# ATELIER.OS — Freeze, Crash va Regressiya Qo'llanmasi

> **Kim uchun:** har qanday muhandis yoki AI agent, bu loyihada ishlaydigan.
> **Maqsad:** ilova qotib qolishi (freeze), qulashi (crash) yoki jimgina
> buzilishining oldini olish — ayniqsa 3D qismida.
>
> Bu hujjat **haqiqiy production xatolaridan** yozilgan, nazariyadan emas.
> Har bir bo'limda: belgisi → sababi → tuzatish → profilaktika.

---

## 0. Tez jadval — nima qayerda qulaydi

| Belgisi | Joyi | Sababi | Tuzatish |
|---|---|---|---|
| `Cannot assign to read only property 'position'` | 3D Studio yuklanishida | `Object.assign(light, { position })` | `.position.set(x,y,z)` |
| `3D Studiya yuklanmadi` (oq ekran) | Butun Studio | Scene3D useEffect ichida xato | ErrorBoundary + guard |
| `Cannot read properties of null` | Render loop | `s.grp`/`s.cam` tayyor emas | null tekshiruvi |
| Freeze (tab qotadi) | 3D ko'rinish | Har kadrda `tex.needsUpdate` | Faqat o'zgarganda |
| Freeze | Studio (lekalo) | `requestAnimationFrame` tozalanmagan | `cancelAnimationFrame` |
| `NaN` geometriya | 3D mesh | `clientHeight = 0` ga bo'lish | `Math.max(h, 1)` |
| Baland xotira / OOM | Sahifa | `dispose()` chaqirilmagan | Traverse + dispose |
| WebGL kontekst yo'qolgan | 3D | Karta almashinuvi | `webglcontextlost` |
| Bundle 3.9 MB | Deploy | Optimallashtirilmagan rasm | `assetsInlineLimit` + siqish |

---

## 1. ASOSIY XATO — `Object.assign` THREE obyektlarida

### 1.1 Muammo

`three@0.187` da `Object3D.position`, `.rotation`, `.scale`, `.quaternion`
**faqat o'qish uchun** (data property, `writable: false`, `set: false`):

```js
Object.getOwnPropertyDescriptor(mesh, "position");
// → { writable: false, set: false, configurable: true }
```

Ya'ni bu **ishlamaydi** va `TypeError` tashlaydi:

```js
// ✗ XATO — sahna yuklanishida qulaydi
Object.assign(new THREE.PointLight(0x3b82f6, 3, 20), {
  position: new THREE.Vector3(-8, 6, -8),
});

// ✗ XATO — bu ham
light.position = new THREE.Vector3(-8, 6, -8);
```

### 1.2 Tuzatish

```js
// ✓ TO'G'RI
const light = new THREE.PointLight(0x3b82f6, 3, 20);
light.position.set(-8, 6, -8);
scene.add(light);

// castShadow esa oddiy xossa — Object.assign bilan ruxsat etiladi
const mesh = new THREE.Mesh(geo, mat);
mesh.castShadow = true; // ✓
```

### 1.3 Nega bu xato qayta-qayta qaytadi

Bu naqsh **juda mantiqiy ko'rinadi** — shuning uchun har safar kod qayta
yozilganda yana paydo bo'ladi. Ikki qatlamli himoya o'rnatilgan:

**a) Manba skaneri** — `scripts/3d-tuzat.py`:

```bash
git reset --hard origin/main && python3 scripts/3d-tuzat.py
```

Skript strukturaga bog'liq emas: THREE ishlatadigan fayllarni `src/**`
bo'ylab o'zi topadi, `index.html` orqali entry nuqtani aniqlaydi.
Idempotent — necha marta ishga tushirsa ham buzilmaydi.

**b) Runtime himoya** — `src/app/three-himoya.ts`:

`Object.assign` o'raladi. Agar THREE `Object3D` nishoniga read-only
vektor xossasi yozilmoqchi bo'lsa, `TypeError` o'rniga `.copy()` qo'llanadi.

```ts
// Ketma-ketlik (konservativ):
// 1) oddiy yozish sinaladi  → ko'pchilik xossa shu yo'l bilan ishlaydi
// 2) read-only vektor bo'lsa → .copy(qiymat)
// 3) bo'lmasa                → Object.defineProperty
// 4) hech biri ishlamasa     → jimgina o'tkazib yuborish (sahna qulamasin)
```

Oddiy obyektlarga (```Object.assign({}, x)```) **tegilmaydi**, ya'ni
0 overhead. `isObject3D` bayrog'i birinchi tekshiriladi.

**c) Izolyatsiya** — Scene3D alohida `<ErrorBoundary>` ichida.
3D qulasa ham lekalo, asboblar, eksport ishlayveradi.

### 1.4 Tekshirish usuli

Statik grep **yetarli emas** — minifikatsiya naqshni o'zgartiradi.
Har doim build chiqishini tekshiring:

```bash
npx vite build
node -e '
const h = require("fs").readFileSync("dist/index.html", "utf8");
const m = h.match(/Object\.assign\([^)]{0,300}\)/g) || [];
const xavfli = m.filter(s => /position:/.test(s));
console.log("Object.assign+position:", xavfli.length, xavfli.length === 0 ? "✓ TOZA" : "✗ XATO");
'
```

Va **real three.js bilan** reproduksiya qiling — Node yetarli:

```js
const THREE = require("three");
try {
  Object.assign(new THREE.PointLight(), { position: new THREE.Vector3(1,2,3) });
  console.log("✗ kutilmagan");
} catch (e) {
  console.log("✓ tasdiqlandi:", e.message);
}
```

---

## 2. 3D SAHNANI TO'G'RI QURISH SHARTI

### 2.1 Kamera — figura to'liq sig'ishi

Eng ko'p uchraydigan "ishlaydi, lekin ko'rinmaydi" xatosi. Formula:

```
ko'rinadigan_balandlik = 2 × tan(fov/2) × z
```

Bu loyihada: `fov = 30°`, eng baland kiyim `1.44 m` (puffer + bosh),
shuning uchun `z = 3.55` → ko'rinadigan `1.90 m` > `1.44 m` ✓.

```js
const cam = new THREE.PerspectiveCamera(
  30,
  el.clientWidth / Math.max(el.clientHeight, 1), // ⚠ 0 ga bo'lishdan himoya
  0.05,
  60
);
cam.position.set(0, 0.70, 3.55);
cam.lookAt(0, 0.70, 0); // ⚠ lookAt MAJBURIY, aks holda sahna pastda qoladi
```

**Tekshirish:** har bir kiyim uchun `Box3` burchaklarini
`Frustum.containsPoint()` bilan tekshiring. Bu Node'da ishlaydi.

### 2.2 Render loop — har kadrda og'ir ish qilmang

```js
// ✗ XATO — GPU har kadrda teksturani qayta yuklaydi → sekinlashuv, freeze
const loop = () => {
  requestAnimationFrame(loop);
  if (s.tex) s.tex.needsUpdate = true;  // ⚠ HAR KADRDA!
  r.render(sc, cam);
};

// ✓ TO'G'RI — tekstura faqat chizilganda yangilanadi
const loop = () => {
  requestAnimationFrame(loop);
  r.render(sc, cam);
};
// chizish funksiyasida: tex.needsUpdate = true;
```

### 2.3 Tozalash — memory leak oldini olish

```js
return () => {
  cancelAnimationFrame(s.raf);      // ⚠ MAJBURIY, aks holda loop davom etadi
  ro.disconnect();                   // ResizeObserver
  tex.dispose();                     // tekstura
  s.grp?.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
  s.r.dispose();                     // renderer
  s.r.domElement.remove();           // canvas
};
```

**Nelik:** `cancelAnimationFrame` chaqirilmasa React StrictMode'da
`useEffect` ikki marta ishga tushib, **ikki loop** qoladi → tab qotadi.

### 2.4 WebGL kontekst yo'qolishi

Ba'zi brauzerlar (ayniqsa mobil) WebGL kontekstini to'xtatadi.
Bu ushlanmasa sahna jimgina qorayib qoladi:

```js
const ctxYoqoldi = () => {
  cancelAnimationFrame(s.raf);
  setWebglXato("3D kontekst yo'qoldi. Sahifani yangilang.");
};
dom.addEventListener("webglcontextlost", ctxYoqoldi);
// cleanup:
dom.removeEventListener("webglcontextlost", ctxYoqildi);
```

### 2.5 WebGL umuman mavjud emas

`new THREE.WebGLRenderer()` **try/catch** ichida bo'lishi shart:

```js
let r;
try {
  r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch {
  setWebglXato("Brauzeringizda WebGL o'chirilgan.");
  return;
}
```

Usiz butun ilova qulaydi, nafaqat 3D.

---

## 3. REACT O'ZIGA XOS TUZOQLAR

### 3.1 `useEffect` cleanup — StrictMode ikki marta chaqiradi

Dev rejimida har bir `useEffect` **ikki marta** ishga tushadi.
Cleanup to'liq bo'lmasa: ikki renderer, ikki loop, ikki listener → freeze.

**Qoida:** har bir `addEventListener`, `requestAnimationFrame`,
`new ResizeObserver`, `setInterval` uchun cleanup yozing.

### 3.2 `useRef` bilan obyektlar — qayta yaratmang

```js
// ✓ Ref ichida saqlang, har renderda yangi obyekt yaratmang
const S = useRef({ r: null, sc: null, cam: null, raf: null }).current;
```

### 3.3 Bog'liqliklar massivi noto'g'ri

```js
// ✗ XATO — har renderda yangi massiv, cheksiz sikl
useEffect(() => { ... }, [store.pieces, []]);

// ✓ TO'G'RI — primitivlar
useEffect(() => { ... }, [store.garmentType, store.fabricColorHex]);
```

**Bu loyihada haqiqiy xato bo'lgan:** `profilRol` store'dan olinmagani
uchun `ROL_NOMLARI[undefined]` qulagan. Doim `useStore((s) => s.x)`
bilan aniq maydonni oling.

### 3.4 ErrorBoundary faqat sinf komponent bo'ladi

```js
// ✗ Hook bilan ErrorBoundary yozib bo'lmaydi
// ✓ class XatolikChegarasi extends Component
```

**Muhim:** ErrorBoundary **`useEffect` ichidagi xatolarni ushlamaydi**.
Shuning uchun 3D scene setup'ini ham try/catch ichiga oling — aks holda
fallback UI ko'rinmaydi va butun sahifa oq bo'ladi.

---

## 4. TEKSHIRISH MADANIYATI — statik emas, real

Bu loyihada bir marta **soxta "tuzatildi"** xulosasi berilgan:
Node'da geometriya testi o'tgan, lekin real ilova qulagan. Sababi —
test `Object.assign` naqshini takrorlamagan edi.

### 4.1 Uch darajali tekshiruv

```
1. BIRLIK        — Node'da real three.js bilan reproduksiya
2. BUILD         — dist/index.html da xato naqshini grep qilish
3. DEPLOY        — Vercel deployment SHA + build hajmini lokal bilan moslashtirish
```

**Faqat 3-daraja "haqiqatan deploy bo'ldi" ni isbotlaydi.** 1 va 2 — zarur,
lekin yetarli emas.

### 4.2 Xato naqshini aniqlash — matn bo'yicha, sinf nomi emas

Minifikatsiya class nomlarini o'zgartiradi:

```
Cannot assign to read only property 'position' of object '#<Sk>'   ← build A
Cannot assign to read only property 'position' of object '#<kkk>'  ← build B
```

`#<...>` ni moslashtirmang — **xabar matnini** qidiring.

### 4.3 Deploy'ni tasdiqlash

```bash
# Lokal build hajmi
ls -l dist/index.html

# Vercel build logida ham aynan shu hajm ko'rinishi kerak
# va commit SHA lokal HEAD bilan mos bo'lishi shart
```

Agar `main` force-push qilinadigan bo'lsa — **har safar** `origin/main`
SHA sini tekshiring. Push "succeeded" degani kod hali joyida degani emas.

---

## 5. ISHLASH (PERFORMANCE)

### 5.1 Har kadrda qilinmasligi kerak bo'lgan ishlar

| Ishlar | Sababi |
|---|---|
| `tex.needsUpdate = true` | GPU ga qayta yuklash |
| `new THREE.Something()` | GC bosimi |
| `geometry.computeVertexNormals()` | O(n) qayta hisoblash |
| `JSON.stringify(store)` | Katta obyekt serializatsiyasi |
| `arr.filter().map().sort()` zanjiri | 3 marta iteratsiya |

### 5.2 Geometriya byudjeti

| Kiyim | Mesh | Tri | Baho |
|---|---|---|---|
| Futbolka | 4 | ~23k | ✓ yengil |
| Ko'ylak | 10 | ~23k | ✓ |
| Jaket | 5 | ~23k | ✓ |
| Puffer jaket | 18 | ~43k | ✓ maqbul |
| V-bo'yin sviter | 21 | ~33k | ✓ |
| Short + zanjir | 29 | ~19k | ✓ (ko'p mesh, kam tri) |

**Umumiy chegara:** bitta sahna < 150k tri. Undan oshsa mobil qurilmalar
sekinlashadi. `LatheGeometry` segmentlari (96–110) shu chegaraga mos.

### 5.3 Bundle hajmi

Bu loyiha **`vite-plugin-singlefile`** ishlatadi — hamma narsa bitta
`index.html` ga inline bo'ladi. `assetsInlineLimit` **e'tiborsiz qoldiriladi**.

Rasm hajmini kamaytirishning yagona yo'li — **faylni oldindan siqish**:

```bash
# JPEG 85% sifatda, 1600px maksimal
python3 -c "
from PIL import Image
im = Image.open('src/assets/fabric-weave.jpg')
im.thumbnail((1600, 1600), Image.LANCZOS)
im.save('src/assets/fabric-weave.jpg', 'JPEG', quality=85, optimize=True)
"
```

Natija: 3,887 kB → 2,394 kB (−38%).

### 5.4 Tashqi 3D modellar — NEGA ISHLATILMAYDI

Drive'da tayyor modellar bor edi (Sketchfab eksporti):

| Fayl | Hajm | Muammo |
|---|---|---|
| `v_neck_sweater_gltf.zip` | 18 MB | 9 ta ortiqcha TEXCOORD to'plami (72 MB!), 16 MB tekstura |
| `puffer_jacket.zip` | 92 MB | FBX, geometriya uchun foydalanilmagan teksturalar 88 MB |
| `shorts-with-chains...zip` | 195 MB | Ish maydoni chegarasidan katta |

**Xulosa:** statik model SPA bundle'ga sig'maydi. Shuning uchun
`src/studio/lib/kiyimlar.ts` — **procedural geometriya**:

- ~2 kB kod, 0 kB asset
- Rang/mato darhol o'zgaradi
- Har bir kiyim 4–29 mesh, 19–43k tri
- Balandligi kafolatlangan (kamera sig'adi)

Agar kelajakda GLB kerak bo'lsa, optimallashtirish shart:

```bash
# faqat kerakli attributlar: POSITION, NORMAL, TEXCOORD_0
# normal map tashlanadi, tekstura 512px JPEG
# indekslar uint32 → uint16
```

Natija: 18 MB → **709 kB** (25× kichik). Lekin procedural hali ham yengilroq.

---

## 6. KODNI O'ZGARTIRISHDAN OLDIN — CHEK-LIST

- [ ] `git fetch origin main` — main o'zgarganmi?
- [ ] `git reset --hard origin/main` — toza holatdan boshlash
- [ ] `python3 scripts/3d-tuzat.py` — 3D tuzatishni qayta qo'llash
- [ ] `npx tsc --noEmit` — 0 xato
- [ ] `npx vite build` — o'tdi
- [ ] `dist/index.html` da `Object.assign+position` = 0
- [ ] Node'da real three.js bilan sahna simulyatsiyasi
- [ ] Kamera frustumida barcha kiyimlar to'liq ko'rinadi
- [ ] Push **force'siz** (`git merge-base --is-ancestor` tekshiruvi)
- [ ] Vercel deployment SHA lokal HEAD bilan mos
- [ ] Vercel build hajmi lokal bilan mos

---

## 7. TEZ YORDAM — nima qilish kerak

**"3D Studiya yuklanmadi" / "Cannot assign to read only property"**
```bash
python3 scripts/3d-tuzat.py && npx tsc --noEmit && npx vite build
```

**"Sahifa qotib qoldi"**
1. DevTools → Performance → Record → 5 s
2. `requestAnimationFrame` callback'larini qidiring — bittadan ko'p bo'lsa, cleanup yetishmayapti
3. `tex.needsUpdate` har kadrda bo'lsa — olib tashlang

**"3D qora / bo'sh"**
1. Konsol: WebGL xatosi bormi?
2. Kamera `lookAt` qilinganmi?
3. `Box3` bilan figura hajmini tekshiring — kamera ichidami?
4. `Frustum.containsPoint()` bilan 8 burchakni sinang

**"Hamasi ishlaydi, lekin deploy'da yo'q"**
```bash
git log --oneline -1 origin/main   # main nima deydi
git log --oneline -1 HEAD          # lokal nima deydi
```
Mos emas → `main` force-push qilingan. Qayta qo'llang.

---

## 8. ARXITEKTURA QOIDALARI

1. **`src/studio/lib/kiyimlar.ts`** — yagona 3D kiyim manbai.
   Yangi kiyim qo'shish: funksiya yozing + `KIYIMLAR` ga qo'shing.

2. **THREE obyektlariga hech qachon `Object.assign` bilan vektor
   xossa yozmang.** `.set()` yoki `.copy()` ishlatilsin.

3. **Har bir 3D sahna o'z ErrorBoundary ichida** bo'lsin.

4. **Kamera formulasi hujjatlashtirilsin** — `2*tan(fov/2)*z > figura_balandligi`.

5. **Freeze = cleanup xatosi.** `cancelAnimationFrame` birinchi shubha.

6. **Deploy'ni artefakt bo'yicha tasdiqlang**, push "succeeded" bo'yicha emas.

---

---

## 9. DRIVE MODELLARI — nima bo'ldi

Drive'da uchta tayyor to'plam bor edi:

| To'plam | Hajm | Natija |
|---|---|---|
| `v_neck_sweater_gltf.zip` | 18 MB | GLB 18 MB → optimallashtirildi 709 kB, lekin **procedural** tanlandi |
| `puffer_jacket.zip` | 92 MB | FBX geometriyasi **buzilgan** (int16 saturatsiya), teksturadan faqat rang olindi |
| `shorts-with-chains-and-wool-pullover.zip` | 195 MB | Ish maydoni chegarasidan katta — yuklab bo'lmadi, **procedural** yasaldi |

**Puffer FBX buzilishi tafsiloti** (kelajakda qayta urinmaslik uchun):
barcha 3 geometriya vertikalari barcha o'qlarda ±32767/32768 ga teng —
bu int16 saturatsiya. Fayl `Encoding=1` deb e'lon qiladi, lekin haqiqiy
ma'lumot float32 (12 B/vertex) talab qiladi. float32 dekod esa −3.68e19
kabi axlat beradi. **Bu fayl tuzatib bo'lmaydi.**

Shuning uchun uchta kiyim ham `kiyimlar.ts` da procedural yasaldi:

* **Puffer jaket** — 7 pufak profili, 5 gorizontal chok halqasi, yon choklar,
  qiyshiq yenglar + manjetlar, tik yoqa, zamok + metall yugurdak,
  slash cho'ntaklar, etak bog'ichi.
* **V-bo'yin sviter** — yumshoq profil, V-lentalar, torus yoqa,
  uzun ingichka yenglar, ribbed etak, 12 to'qima chizig'i.
* **Short + zanjir** — belbog' + tugma, 2×8 halqali metall zanjirlar
  (zigzag burilish), slant cho'ntaklar, yon/crotch choklar, etak qaytimasi.

---

## 10. KAMERA MATEMATIKASI — nusxa ko'chirish uchun

```js
// Eng baland kiyim (puffer + bosh) = 1.44 m
// fov 30°, z = 3.55
const KORINADIGAN = 2 * Math.tan((30 / 2) * Math.PI / 180) * 3.55; // = 1.90 m
// 1.90 > 1.44 ✓ — 0.46 m zaxira

cam.position.set(0, 0.70, 3.55);   // markaz: kiyim + bosh o'rtasi
cam.lookAt(0, 0.70, 0);            // ⚠ MAJBURIY
```

Zoom chegaralari: `Math.max(2.0, Math.min(7.0, ...))`.
`2.0` dan yaqin — figura kesiladi. `7.0` dan uzoq — figura yo'qoladi.

**Tekshirish kodi** (Node'da ishlaydi, brauzer kerak emas):

```js
const nuqtalar = [];
for (const x of [box.min.x, box.max.x])
  for (const y of [box.min.y, box.max.y])
    for (const z of [box.min.z, box.max.z])
      nuqtalar.push(new THREE.Vector3(x, y, z));
const korinadi = nuqtalar.every(n => frustum.containsPoint(n));
```

Bu 8 burchakni tekshiradi — `intersectsBox` dan qat'iyroq.

---

---

## 11. LOYIHALAR ARXITEKTURASI — nusxa (clone) qoidasi

### 11.1 Muammo (tuzatilgunga qadar)

Uchta jiddiy xato bor edi:

1. **Loyiha "ommaviy" emas edi.** `loyihalar` faqat `localStorage` da va
   faqat metadata (`nom`, `jami`, `matoRangHex`) — sahna saqlanmasdi.
   Boshqa odam loyihani ko'ra olmasdi, ochib ham bo'lmasdi.
2. **Bitta global sahna.** Butun ilova uchun bitta `atelier-os-sahna` kaliti.
   Ikkinchi loyihani ochish birinchisini yo'q qilardi.
3. **Profil kartasi o'lik.** Bosilganda hech narsa ochilmasdi — ma'lumot
   bor, sahna yo'q.

### 11.2 Yechim — loyiha = to'liq sahna nusxasi

```
src/modules/loyihalar/store.ts    ← ombor (loyihalar ro'yxati + to'liq sahna)
src/modules/loyihalar/Loyihalar.tsx ← galereya UI
src/studio/lib/sahna.ts            ← adaptyor (ikkinchi store'lar orasida)
```

**Yo'nalish bir tomonlama** — import sikli yo'q:

```
loyihalar (ombor)  →  sahna (Studio)     ochish / tahrirlash
sahna (Studio)     →  loyihalar (ombor)  saqlash / yangilash
```

### 11.3 NUSXA QOIDASI — eng muhim qism

Boshqa foydalanuvchining loyihasini **tahrirlab bo'lmaydi**. «Tahrirlash»
bosilsa:

```ts
// 1. Chuqur nusxa yaratiladi
const nusxa = loyihaNusxalash(aslId, `${nom} (nusxa)`, joriyMuallif, avatar);

// 2. Sahna nusxalanadi — JSON orqali, umumiy obyekt qolmasin
sahna: sahnaNusxasi(asl.sahna)  // JSON.parse(JSON.stringify(...))

// 3. Nusxa Studio'ga yuklanadi
sahnaYuklash(nusxa.sahna);

// 4. ASL loyiha hech qachon o'zgarmaydi
```

**Tekshiruv:** asl sahna JSON snapshot'i nusxalashdan oldin va keyin
**bayt-baytga teng** bo'lishi shart. Bu test `sys.mjs` da bor.

### 11.4 Rejimlar — foydalanuvchi doim biladi

| Rejim | Saqlash | Nima qiladi |
|---|---|---|
| `yangi` | ✓ yangi loyiha | Bo'sh sahna |
| `korish` | ✗ **bloklangan** | Boshqaning loyihasi, faqat o'qish |
| `tahrirlash` | ✓ mavjudni yangilaydi | O'z nusxasi |

Studio yuqorisida rangli banner ko'rsatiladi. `korish` da saqlashga urinish
ogohlantirish beradi va nusxa yaratishni taklif qiladi.

### 11.5 IKKI XIL XATO — takrorlanmasin

**Xato 1: `setSizes` birlashtiradi, almashtirmaydi.**

```ts
// ✗ XATO — eski razmerlar qolib ketadi
store.setSizes(sahna.sizes);
// Natija: { S: 500, XXL: 999, ...sahna } → «Jami dona» 190 (30 emas)

// ✓ TO'G'RI — to'liq almashtirish
useStudioStore.setState({ sizes: sahna.sizes });
```

`setSizes` UI uchun birlashtiruvchi — foydalanuvchi bitta razmerni
o'zgartiradi. Sahna yuklashda esa **almashtirish** kerak.

**Xato 2: `selectedPieceId` eski ID ni saqlaydi.**

Sahna almashganda eski bo'lak ID si qolsa, keyingi render `undefined`
xususiyatini o'qiydi va qulaydi. `sahnaYuklash` uni `null` ga tushiradi.

### 11.6 Sahna validatsiyasi

Ombordan kelgan ma'lumot **hech qachon ishonchli emas** — localStorage
qo'lda tahrirlanishi, eski versiyadan qolishi yoki kvota sababli kesilishi
mumkin. `sahnaYaroqli()` qat'iy tekshiradi:

```ts
- pieces: massiv, har birida id string + anchors >= 2, hammasi finite
- strokes: massiv, har birida points >= 1, hammasi finite
- sizes: obyekt
- garmentType: GARMENTS da mavjud
- fabricColorHex: /^#[0-9a-fA-F]{6}$/
```

Bittasi buzilgan bo'lsa — loyiha ochilmaydi, foydalanuvchiga xabar beriladi.
**Ilova qulamaydi.**

### 11.7 Modul chegarasi

`src/modules/loyihalar/store.ts` **Studio'ni bilmaydi**. Studio ham
`loyihalar` ni bilmaydi. Ular faqat `src/studio/lib/sahna.ts` orqali
gaplashadi. Shu sababli:

* import sikli yo'q
* loyihalar modulini alohida test qilish mumkin
* backend chiqsa — faqat ombor `store.ts` o'zgaradi

---

### 11.8 HAR LOYIHADA «BITTA MODEL» MUAMMOSI — ildiz sababi

Foydalanuvchi shikoyati: *«ichida hammasi ichida bitta 3d model bo'lib
qolgan»*. Bu **uchta** mustaqil xatoning birgalikdagi natijasi edi.
Uchtasi ham tuzatildi — hammasi bir xil simptomni berardi.

**Xato 3 (asosiy): bitta global autosave kaliti.**

```ts
// ✗ XATO — Studio.tsx (eski)
localStorage.setItem("atelier-os-sahna", JSON.stringify(data));
// Barcha loyihalar BITTA qoralamani bo'lishardi.
// A ni ochasan ham, B ni ochasan ham — oxirgi tahrir ko'rinardi.
```

Bundan yomoni — **tiklash effekti** har safar `[]` deps bilan ishlab,
ochilgan loyihaning ustidan shu eski qoralamani yozardi. Ya'ni loyiha
to'g'ri yuklanardi-yu, bir kadr o'tib eskisi bosib ketardi.

```ts
// ✓ TO'G'RI — kalit loyihaga bog'langan
const sahnaKaliti = loyihaId
  ? `atelier-os-sahna:${loyihaId}`
  : "atelier-os-sahna";
```

Tiklashda yana **egalik** tekshiriladi — qoralama ichidagi `loyihaId`
joriy loyihaga mos kelmasa, umuman o'qilmaydi:

```ts
const egasi = data.loyihaId ?? null;
if (egasi !== (loyihaId ?? null)) return;   // boshqa loyihaniki — tegmaymiz
```

`«ko'rish»` rejimida esa na yozish, na tiklash ishlaydi.

**Xato 4: uchta kiyim futbolka andixasini ishlatgan.**

`defaultPieces()` da faqat ikki xil konstruksiya bor edi:

```ts
// ✗ XATO — eski pieces.ts
case "puffer_jacket":  return [futbolkaOld(), futbolkaOrqa(), ...];
case "shorts_chain":   return [futbolkaOld(), futbolkaOrqa(), yoqa(...)];  // shortga YOQA
case "v_neck_sweater": return [futbolkaOld(), futbolkaOrqa(), ...];
```

Puffer futbolka panelida kesilgan, short esa yoqa bilan chiqqan —
shuning uchun qaysi loyihani ochsang ham bir xil andixa.

**Xato 5: namunalar bo'sh `pieces: []` bilan saqlangan.**

`namunaSahna()` bo'sh massiv qaytarardi, ya'ni karta uchun ko'rsatadigan
hech narsa yo'q edi va ochilganda `standartBolaklar` bilan to'ldirilardi
— saqlangandan **boshqa** holat chiqardi.

### 11.9 PARAMETRIK BLOK KUTUBXONASI — `src/studio/data/pieces.ts`

Qayta yozilgan fayl. Endi **har bir kiyim o'z konstruksiyasiga ega**.

```
tana()        to'liq old/orqa panel (bo'yin yumaloq yoki V)
tanaYarim()   yarim panel — markaziy chok bilan (jaket, astar)
yeng()        yeng boshi + konus
tasma()       yoqa / manjet / belbog' / plashka / zamok / zanjir
shim()        short paneli — krotka egri chizig'i bilan
```

| Kiyim | Bo'lak | Konstruksiya |
|---|---|---|
| Futbolka | 5 | qisqa yeng, rezinka yoqa |
| Ko'ylak | 10 | koketka, stoyka + qaytarma yoqa, plashka, 2 manjet, uzun yeng |
| Jaket | 7 | 2 yarim old (ko'zgu), orqa, 2 yeng, astar, yoqa |
| Puffer | 9 | keng/qisqa tana, kvolt chiziqlari, stoyka, etak bog'ichi, zamok |
| Short | 9 | 4 krotka panelli, belbog', 2 cho'ntak, 2 zanjir |
| V-sviter | 6 | V kesim, toraygan uzun yeng, V-rezinka, etak rezinkasi |

**Nega `yasa()` konstruktori bor.** `draw.ts` dagi `tracePath` Bezier'ni
faqat oldingi nuqtada `cpOut` **va** keyingisida `cpIn` bo'lsa chizadi.
Qo'lda yozganda bittasi unutilsa — bo'yinning bir yarmi egri, bir yarmi
to'g'ri chiqadi (aynan shunday bo'lgan). Shuning uchun egri chiziq
**segment darajasida** beriladi, juftlikni kod o'zi ta'minlaydi:

```ts
yasa(tugunlar, { 3: [chiqishNuqtasi, kirishNuqtasi] })
```

Yarim egri chiziq endi strukturaviy jihatdan **imkonsiz**.

`yasa()` yana o'ralish yo'nalishini normallashtiradi (`togriYo`) —
ko'zgu qilingan panellar teskari chiqmaydi.

### 11.10 MIGRATSIYA — eski loyihalar ham tuzatiladi

Foydalanuvchining **allaqachon saqlangan** loyihalari eski (xato)
andixani saqlab qolgan. `atelier-os-loyihalar` ombori `version: 3` ga
ko'tarildi:

| Holat | Natija |
|---|---|
| Namuna, `pieces: []` | O'sha kiyimning haqiqiy bloklari |
| Eski standart andixa **aynan** mos keladi | Yangi bloklar |
| Qo'lda tahrirlangan | **TEGILMAYDI** |
| Buzilgan yozuv | Tashlab yuboriladi |

«Aynan mos keladi» — bo'lak **id'lari tartibi** bo'yicha solishtiriladi
(`ESKI_ANDIXA`). Foydalanuvchi bitta bo'lak qo'shsa yoki o'chirsa —
mos kelmaydi va loyiha tegilmaydi. Bu ataylab shunday: **ishni yo'qotish
hech qachon** andixani yangilashdan muhimroq emas.

Migratsiya alohida eksport qilingan (`migratsiyaV3`) — testda bevosita
chaqiriladi, chunki zustand'ning `migrate` i faqat haqiqiy `localStorage`
bilan ishlaydi.

### 11.11 SILUETLAR — `src/shared/KiyimSilueti.tsx`

Loyiha kartalari va kiyim galereyasida ham bitta futbolka SVG turardi.
Endi har bir kiyim turi o'z chizmasiga ega (`viewBox="0 0 120 100"`):

```tsx
<KiyimSilueti tur={loyiha.kiyimTuriKodi} rang="#fff" opasiti={0.55}
               toldirish="rgba(255,255,255,0.13)" />
```

Siluet **to'ldirilgan** holda chiziladi — muqova rangida o'qiladi.
Detallar ham farq qiladi: zamok, kvolt chiziqlari, zanjir halqalari,
V-rezinka, manjet.

⚠ SVG da har bir `<path>` **`M` bilan boshlanishi shart**. Oldingi
versiyada bo'yin chizig'i `Q` bilan boshlangan edi — SVG uni butunlay
tashlab yubordi va kiyimlarning bo'yni ko'rinmadi.

### 11.12 «JOYIDA TAHRIRLASH» — o'z loyihangizni yangilash

Ilgari «Tahrirlash» **doim** nusxa yaratardi — o'z loyihangizni
yangilashning yo'li yo'q edi. Endi:

| Loyiha | Tugma | Natija |
|---|---|---|
| Meniki | **Tahrirlash** | Joyida ochiladi, «Saqlash» o'sha loyihani yangilaydi |
| Boshqaniki | **Tahrirlash (nusxa)** | Profilga nusxa, asl loyiha o'zgarmaydi |

Nusxa olish har doim alohida tugmada qoladi («Nusxalash») — foydalanuvchi
nima bo'layotganini doim biladi.


## 12. KIYIMLAR — 3 ta asosiy model

Drive'dan kelgan 3 ta to'plam procedural modelga aylantirildi.
`KIYIMLAR` massivida `manba` maydoni bor — galereyada "asosiy" deb
belgilanadi.

| Kiyim | `manba` | Mesh | Tri | Ranglar |
|---|---|---|---|---|
| Puffer jaket | `puffer_jacket.zip` | 18 | 42,576 | grafit / moviy / krem |
| V-bo'yin sviter | `shorts-with-chains-and-wool-pullover.zip` | 21 | 32,688 | krem / och ko'k / binafsha |
| Short + zanjir | `shorts-with-chains-and-wool-pullover.zip` | 29 | 18,960 | grafit / kulrang / to'q ko'k |

Galereya: Studio → pastki panel → «Galereya» tugmasi.
Har bir karta 3 ta rang nuqtasi bilan — bosilganda 3D darhol yangilanadi.

**3D model ≠ andixa.** Bular ikki mustaqil narsa:

* **3D model** (`src/studio/lib/kiyimlar.ts`) — manequindagi hajm,
  `kiyimYasa()` procedural geometriya, 18–43 ming uchburchak.
* **Andixa** (`src/studio/data/pieces.ts`) — 2D lekalо bo'laklari,
  `defaultPieces()` parametrik bloklar, sahna 1800×1100 mm.

Shu sabab bitta muammo ikkala joyda ham ko'rinishi mumkin: 3D bir xil
bo'lsa — `KIYIMLAR`/`kiyimYasa` ga qarang; andixa bir xil bo'lsa —
`defaultPieces()` ga qarang.

## 13. GIT TARIXI — `main` uzilib qolsa nima qilish kerak

Bu repo da `main` bir necha marta **kutilmaganda** o'zgargan. Eng
chalkash holat — `30969c5`: u **ildiz commit** (ota-onasi yo'q), ya'ni
git uchun butunlay alohida tarix. `git merge` shunday holatda:

```
fatal: refusing to merge unrelated histories
```

**Nima bo'lgan.** `30969c5` mazmunan `22f3d6c` (bizning chiziqdagi
commit) + eksport/import edi. Kimdir tarixni `git checkout --orphan`
yoki shunga o'xshash usulda qayta yozgan. Natijada:

* `git merge-base` **bo'sh** qaytaradi — umumiy ajdod yo'q;
* oddiy merge 18 ta **soxta** konflikt beradi (har fayl "add/add");
* `git diff main...HEAD` mantiqsiz natija beradi.

**To'g'ri yo'l** (takrorlamang — tekshirilgan):

```bash
# 1) main ning daraxti aslida nimadan iborat — tekshiring
git diff --stat 22f3d6c origin/main     # faqat kutilgan fayllar chiqishi kerak

# 2) yangi ishni ODDIY yo'l bilan ko'chiring (merge emas!)
#    — modullar, komponentlar, testlar, hujjatlar

# 3) tarixni bog'lang, daraxtni TEGMASDAN
git merge -s ours --allow-unrelated-histories origin/main -m "..."

# 4) daraxt o'zgarmaganini tasdiqlang
git rev-parse HEAD^{tree}    # merge oldingi bilan AYNAN bir xil bo'lishi shart

# 5) fast-forward push
git fetch origin main
git merge-base --is-ancestor origin/main HEAD && git push origin HEAD:main
```

`-s ours` — "tarixni birlashtir, daraxtni menikidan ol". Bu yerda to'g'ri,
chunki kerakli yangi ish **allaqachon qo'lda ko'chirilgan** (2-qadam).
Aks holda `-s ours` yangi ishni yo'qotardi.

**⚠ `git merge --abort` dan keyin dev-server.** Agar konflikt paytida
Vite ishlab turgan bo'lsa, u `<<<<<<< HEAD` bilan to'la `package.json`
ni o'qib qoladi va `server restart failed` beradi. Merge bekor
qilingandan keyin log eski xatoni ko'rsatishda davom etadi — bu
**yangi xato emas**. Tekshirish:

```bash
grep -rn "^<<<<<<<" --include=*.ts --include=*.json . | grep -v node_modules
```

Bo'sh chiqsa — hammasi joyida, serverni qayta ishga tushiring.

### 13.1 Har push dan oldin — majburiy tekshiruv

```bash
git fetch origin main
git merge-base --is-ancestor origin/main HEAD && echo "FF mumkin" || echo "DIVERGED"
```

`DIVERGED` bo'lsa **hech qachon** `--force` ishlatmang. Avval 13-bo'lim
tartibini bajaring.


---

*Oxirgi yangilanish: 2026-12-13 · ATELIER.OS Core Studio jamoasi*
*Deploy tasdiqlangan: `18e2f7f` → `dpl_JaTDvvytdcfK6WNYG8qgUsppArZJ` (READY/PROMOTED)*
