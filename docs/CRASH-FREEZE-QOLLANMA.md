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
- Har bir kiyim 4–21 mesh, 23–43k tri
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

*Oxirgi yangilanish: 2026-12-13 · ATELIER.OS Core Studio jamoasi*
