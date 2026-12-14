# Andoza standarti — ASTM D6673 va tekshiruv

> Bu hujjat tadqiqot (`TADQIQOT-TIKUV-SIMULYATSIYA.md`) asosida qurilgan
> amaliyotni tushuntiradi. Andoza qanday «haqiqiy» bo'ladi, qanday
> tekshiriladi va fabrikaga qanday yuboriladi.

---

## 0. Asosiy tushuncha

> **Andoza — bu shakllar to'plami emas, GRAF.**

Ilgari tizimda har bo'lak o'z burchagida yotardi, orasida aloqa yo'q edi.
Shuning uchun «yeng qo'ltiq teshigiga to'g'ri keladimi?» degan savolga
javob berib bo'lmasdi.

Endi andoza uch qismdan iborat:

```
1. Bo'laklar (PatternPiece)  — geometriya
2. Chok grafi (SeamGraph)    — qaysi chekka qaysi chekkaga tikiladi
3. Ishlab chiqarish          — razmer, kesish soni, mato turi
```

---

## 1. Chok grafi (`src/studio/lib/seam.ts`)

### Nima uchun kerak

Sanoatning asosiy sifat nazorati — **walking the seams**. Ikki bo'lakning
chok chizig'i bo'ylab yuriladi va solishtiriladi. Buning uchun chekka
e'tibor berish kerak: qaysi chekka qaysi chekkaga tikiladi.

### Chekka (SeamEdge)

```ts
{ id: "front:2", pieceId: "front", a: 2, b: 5 }
```

Bu — `front` bo'lagining 2-nuqtasidan 5-nuqtasigacha bo'lgan segmentlar.

### Juftlik (SeamPair)

```ts
{
  id: "seam_1",
  a: { pieceId: "front", a: 2, b: 5 },
  b: { pieceId: "back",  a: 3, b: 6 },
  ease: 0,          // atayin ortiqcha uzunlik, mm
  tolerance: 4,     // ruxsat etilgan farq, mm
  confidence: 0.92, // avtomatik juftlash ishonchi
}
```

### `ease` nima

**Ease** — chokning ataylab ortiqcha qismi. Masalan, yeng boshi qo'ltiq
teshigidan ~32 mm ortiq bo'lishi **normal** — aynan shu ortiqcha yengni
qulay qiladi. Agar `ease` e'lon qilinmasa, tizim buni xato deb hisoblaydi.

### Ishonch (confidence) — muhim

Avtomatik juftlash **taxmin qiladi**, hukm chiqarmaydi:

| Ishonch | Daraja | Ma'nosi |
|---|---|---|
| ≥ 0.7 | xato | Uzunlik mos emas — tuzatish kerak |
| 0.45–0.7 | ogoh | Shubha bor, lekin bloklamaydi |
| < 0.45 | info | Zaif taxmin, faqat eslatma |

Sanoatda ham avtomatik tekshiruv faqat **shubhani** ko'rsatadi — yakuniy
qarorni texnolog qabul qiladi. Bu tamoyil ataylab saqlangan: yolg'on
«xato» foydalanuvchini bo'lmagan muammoni tuzatishga majbur qiladi.

---

## 2. Tekshiruv (`src/studio/lib/validate.ts`)

### Xato kodlari

**Struktura (bloklaydi):**

| Kod | Nomi | Nima bo'ladi |
|---|---|---|
| E00 | Bo'lak yo'q | Tekshirib bo'lmaydi |
| E01 | Kontur yopiq emas | Kesish mashinasi ishlamaydi |
| E02 | Nuqta yetarli emas | Kontur qurilmaydi |
| E03 | Yuza nolga yaqin | Kesib bo'lmaydi |
| E05 | Kontur o'zini kesadi | Noto'g'ri yuza |
| E07 | Manfiy chok payi | Geometriya buziladi |

**Ogohlantirish:**

| Kod | Nomi |
|---|---|
| E04 | Ustma-ust nuqtalar |
| E06 | Bo'lak juda katta (birlik xatosi?) |
| E08 | Grainline bo'lakdan tashqarida |
| E09 | Notch bo'lakdan tashqarida |

**Chok:**

| Kod | Nomi |
|---|---|
| E10 | Chok uzunliklari mos emas (ishonchli) |
| E10? | Chok uzunliklari farq qiladi (taxmin) |
| E11 | Notch juftligi mos emas |
| E13 | Chok payi har xil |
| E16 | Chok juftliklari yo'q |

**Hujjat:**

| Kod | Nomi |
|---|---|
| E21 | Razmer belgilanmagan |
| E22 | Kesish soni belgilanmagan |
| E30 | Bo'lak nomi yo'q |
| E31 | Astar bo'lagi yo'q |

### Ball hisobi

```
ball = 100 − (xatolar × 12) − (ogohlar × 2)
```

Minimal 0. `yuborishMumkin` — faqat **xatolar = 0** bo'lganda `true`.
Ogohlantirishlar yuborishni **bloklamaydi** — ular «e'tibor bering».

### Nega E12 (yo'nalish) o'chirilgan

Avtomatik juftlashda yo'nalish ishonchsiz: chap va o'ng yeng kabi ko'zgu
bo'laklar tabiiy ravishda bir xil yo'nalishda bo'ladi, lekin ular
haqiqatan tikiladi. Yo'nalish tekshiruvi faqat **qo'lda e'lon qilingan**
juftliklarda ma'noga ega. Kod saqlangan — qo'lda juftlash UI bilan
qaytadi.

---

## 3. DXF eksport (`src/studio/lib/dxf.ts`)

### Format

**AutoCAD R12 ASCII DXF** (`AC1009`) — eng keng qo'llab-quvvatlanadi.
R12 da `LWPOLYLINE` yo'q, shuning uchun `POLYLINE` + `VERTEX` ishlatiladi.
Birlik — **mm** (`$INSUNITS = 4`).

### Qatlamlar (ASTM D6673)

| Qatlam | Nomi | Bizda |
|---|---|---|
| **1** | Piece boundary (kesish chizig'i) | ✅ chok payi bilan tashqi |
| 2 | Turn points | — |
| 3 | Curve points | — |
| **4** | V-notch | ✅ |
| 5 | Grade reference | — |
| 6 | Mirror line | — |
| **7** | Grainline | ✅ strelka bilan |
| 8 | Internal lines | — |
| 11 | Internal cutouts | — |
| 13 | Drill holes | — |
| **14** | Sew lines (tikuv chizig'i) | ✅ asl kontur |
| **15** | Annotation text | ✅ nom, razmer, kesish, mato |
| 80–83 | T / Castle / Check / U notch | ✅ |
| 84–87 | Validation curves | keyingi iteratsiya |

### Notch turlari

| Tur | Ma'nosi |
|---|---|
| `slit` | Oddiy belgi |
| `v` | Old/orqa farqi |
| `t` | Maxsus moslik |
| `castle` | Keng moslik |
| `check` | Chap/o'ng farqi |
| `u` | Yumshoq moslik |

Amalda: **bir notch = old**, **ikki notch = orqa**.

---

## 4. Planshet qalami (`src/studio/lib/stylus.ts`)

### Muammo

Sensorli ekran bo'lmasa, planshet qalami sichqoncha kabi ishlaydi —
afzalligi yo'qoladi.

### Yechim — uch qism

**1. Kiritma turini aniqlash**

```ts
qalamAniqlash(e) → { tur: "qalam" | "sichqoncha" | "sensor", bosim, ... }
```

`pointerType` + `pressure` birgalikda tekshiriladi (eski qurilmalar
qalamni «mouse» deb beradi).

**2. Xurmo rad etish (palm rejection)**

Qalamdan keyin **500 ms** ichida sensor tegishi e'tiborsiz qoldiriladi.
Planshetda qo'l tegsa — chiziq buzilmaydi.

**3. Snap (eng muhim)**

Prioritet tartibi (sanoat CAD kabi):

```
1. Mavjud nuqtaga yopishish   (14 mm)  ← eng katta afzallik
2. Segmentga yopishish        (8 mm)
3. Ortogonal / burchak        45° qadam
4. Aniq uzunlik               (parametrik)
5. Grid                       10 mm
```

Status bar'da **`qalam ON/OFF`** tugmasi va **STYLUS** indikatori bor.

---

## 5. Zavodga yuborish

### Xavfsizlik arxitekturasi — NEGA PROXY

Zavod API kaliti **maxfiy**. Uni brauzerga yuborib bo'lmaydi: `VITE_`
prefiksli har qanday qiymat build vaqtida JS bundle ichiga yoziladi va
har kim ko'ra oladi.

Shuning uchun:

```
Brauzer ──POST /api/zavod──▶ Vercel Function ──▶ Zavod API
(kalit yo'q)                 (kalit shu yerda)   (Bearer kalit)
```

Brauzer hech qachon kalitni ko'rmaydi. Proxy —
`api/zavod.ts` (Vercel Edge Function).

### Env o'zgaruvchilar (SERVER tomon)

```env
FACTORY_URL=https://factory.example.com   # bo'sh = demo
FACTORY_API_KEY=                          # maxfiy, brauzerga chiqmaydi
FACTORY_PATH=/patterns/submit
```

**Diqqat:** bu o'zgaruvchilarda `VITE_` prefiksi **yo'q** — ataylab.
Ular faqat serverless funksiya ichida o'qiladi.

Ixtiyoriy: boshqa proxy ishlatish uchun `VITE_FACTORY_PROXY` (bu
brauzerda ko'rinadi va faqat **manzil** — kalit emas).

### Sozlash

- **Vercel:** Settings → Environment Variables → qo'shing → Redeploy
- **Lokal:** `vercel dev` bilan ishlaydi (Vite dev server proxy'ni
  bilmaydi — bu normal, demo rejim ochiladi)

### So'rov

`POST /api/zavod` → `multipart/form-data`:

| Maydon | Mazmun |
|---|---|
| `dxf` | ASTM D6673 fayl |
| `meta` | JSON: razmer, bo'laklar, POM, chok uzunligi |
| `report` | Tekshiruv hisoboti |

**Proxy javobi:**

```json
{ "ok": true, "orderId": "ORD-123", "message": "Qabul qilindi", "httpStatus": 200 }
```

Xato bo'lsa: `{ ok: false, sabab, detail, httpStatus }`.
Demo bo'lsa: `{ ok: false, demo: true, sabab: "FACTORY_URL sozlanmagan" }`.

### Demo holati qanday aniqlanadi

Brauzer env ni **ko'rmaydi** — shuning uchun demo/ulangan holat
**javobdan** aniqlanadi:

1. Foydalanuvchi «Zavodga yuborish» ni bosadi;
2. Proxy `{ demo: true }` qaytarsa — UI demo rejimni ko'rsatadi va
   DXF ni avtomatik yuklab beradi;
3. `{ ok: true }` bo'lsa — `orderId` ko'rsatiladi.

Bu ataylab shunday: UI hech qachon «yuborildi» deb yolg'on aytmaydi.

## 6. Razmer va o'lchov

### Ikki narsa aralashtirilmasin

| Nima | Qayerda | Misol |
|---|---|---|
| **Ishlab chiqarish hajmi** | `store.sizes` | M: 80 dona |
| **Andoza razmeri** | `store.razmer` | M |
| **Tana o'lchovi** | `RAZMER_JADVALI["M"]` | ko'krak 88 sm |

`RAZMER_JADVALI` — standart ayollar jadvali (GOST 25295 / EN 13402
taxminiy). **Tana** o'lchovi — andoza o'lchovi emas; andoza = tana + ease.

### Hozircha cheklov

**Grading yo'q** — bitta andoza = bitta razmer. Sanoatda bitta bazadan
barcha razmerlar hosil qilinadi (grade rules) va har razmerda chok
qayta tekshiriladi. Bu keyingi bosqich.

---

## 7. Yo'l xaritasi

### Bajarildi (bu iteratsiya)

- ✅ Chok grafi modeli (chekka + juftlik + ease + confidence)
- ✅ Avtomatik juftlash (konservativ)
- ✅ Walking tekshiruvi (uzunlik, notch, yo'nalish)
- ✅ Struktura tekshiruvi (E01–E09)
- ✅ DXF eksport (ASTM D6673, 8 qatlam)
- ✅ Notch turlari (6 xil)
- ✅ Planshet qalami (bosim, xurmo, snap)
- ✅ Zavodga yuborish (env, demo rejim)
- ✅ Ishlab chiqarish maydonlari (razmer, kesish, mato)
- ✅ Tekshiruv paneli (ball, xatolar, hisobot)

### Keyingi

- ⏳ **Grading** — razmerlar to'plami va grade rules
- ⏳ **POM o'lchash** — aniq o'lchov nuqtalari va spetsifikatsiya
- ⏳ **Qo'lda chok juftlash** — chekka tanlash UI
- ⏳ **Truing** — chok tartibida tuzatish yordamchisi
- ⏳ **Marker/nesting** — matoni tejash
- ⏳ **84–87 qatlam** — validation curves

---

## 8. Fayllar

| Fayl | Vazifasi |
|---|---|
| `src/studio/lib/seam.ts` | Chok grafi, chekka uzunligi, walking, avto-juftlash |
| `src/studio/lib/validate.ts` | E01–E33 tekshiruvi, ball, hisobot |
| `src/studio/lib/dxf.ts` | ASTM D6673 DXF eksport |
| `src/studio/lib/stylus.ts` | Qalam aniqlash, palm rejection, snap, cheklovlar |
| `src/studio/lib/factory.ts` | Zavodga yuborish, env, meta |
| `src/studio/lib/geometry2d.ts` | Self-intersection, segment kesishuvi |
| `src/studio/components/TekshiruvPanel.tsx` | Tekshiruv UI |
| `src/studio/components/ZavodOynasi.tsx` | Zavod UI |
| `scripts/test-andoza-yadro.mjs` | 37 test |

`npm run test:andoza-yadro` — yadro testlari.
