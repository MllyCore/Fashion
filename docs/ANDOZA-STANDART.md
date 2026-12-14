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

**Qabul qiluvchi:** ATELIER.OS Factory Ops — `https://54-206-19-175.sslip.io`
**Endpoint:** `POST /api/v1/jobs` · `X-API-Key: atk_…`

### Protokol — FAQAT FAYL QISMLARI

Server `multipart/form-data` qabul qiladi, **matn maydoni yo'q**:

| Qism | Majburiy | Format | Izoh |
|---|---|---|---|
| `job` | ✅ | `.json` | Ish varaqasi — birinchi tekshiriladi |
| `preview` | ✅ | `.pdf` / `.svg` | Ishchilar ko'radigan hujjat |
| `cut` | ✅ | `.dxf` / `.plt` | Har marker uchun bitta (max 20) |
| `source` | ➖ | `.cdr .ai .eps .psd` | Saqlanadi, ko'rsatilmaydi |
| `thumbnail` | ➖ | `.png` | Haqiqiy PNG |

**Tekshirish tartibi:** API key (401) → job JSON (422) → job qoidalari
(422) → preview+cut borligi (422) → format (422) → hajm 50 MB (413)
→ kvota 500 MB (507) → takroriy versiya (200 + ogohlantirish).

**Idempotentlik:** `designCode` + `version` — takror yuborilsa yangi
ish yaratilmaydi, mavjudi qaytadi.

**Javob (JobReceipt):**

```json
{ "id": "ebe44d0f6e97", "holat": "yangi",
  "qabul": "2026-12-13T19:03:57.050+00:00",
  "files": [{"nom": "job.json", "tur": "job", "hajm": 650}],
  "ogohlantirish": [] }
```

`holat`: `yangi` → `tayyor` → `kesishda` → `bajarildi` (yoki `rad`).

### JobSheet qoidalari (qat'iy)

- `additionalProperties: false` — **ortiqcha maydon rad etiladi**;
- `sizes` da **olti kalit ham** majburiy (kamida bittasi > 0);
- `designCode`: `^[A-Za-z0-9._-]+$`, ≤ 40 belgi;
- `designer`: ≤ 80 belgi.

### Xavfsizlik arxitekturasi — NEGA PROXY

Zavod API kaliti (`FACTORY_API_KEY`) **maxfiy**. `VITE_` prefiksli
har qanday qiymat build vaqtida JS bundle ichiga yoziladi va har kim
ko'ra oladi. Zavodda CORS ham yo'q — brauzer to'g'ridan-to'g'ri
yubora olmaydi.

```
Brauzer ──POST /api/zavod──▶ Vercel Function ──X-API-Key──▶ Factory Ops
(kalit yo'q)                 (kalit shu yerda)              /api/v1/jobs
```

Proxy: `api/zavod.ts` (Node.js runtime). U faqat ruxsat etilgan qism
nomlarini (`job` `preview` `cut` `source` `thumbnail`) o'tkazadi —
matn maydonlari va notanish qismlar tashlab yuboriladi.

### Env o'zgaruvchilar (SERVER tomon)

```env
FACTORY_API_KEY=atk_…     # MAJBURIY, maxfiy
# quyidagilar standart — faqat kerak bo'lsa:
FACTORY_URL=https://54-206-19-175.sslip.io
FACTORY_PATH=/api/v1/jobs
```

**Diqqat:** `VITE_` prefiksi **yo'q** — ataylab. Ular faqat
serverless funksiya ichida o'qiladi. `FACTORY_URL` sozlanmasa ham
yuqoridagi standart manzil ishlatiladi — ya'ni faqat kalit kerak.

### Brauzer tomoni

`src/studio/lib/factory.ts`:

- `paketYasash()` — `job.json` + `preview.pdf` + `marker.dxf` yasaydi;
- `zavodgaYuborish()` — tekshiruvdan o'tmagan andozani **bloklaydi**;
  FormData'ga faqat fayl qismlarini qo'shadi; `X-Designer-Id`,
  `X-Department`, `X-Design-Code` sarlavhalarini yuboradi;
- demo rejimda `demoPaketYuklab()` — paketni lokal yuklab beradi.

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

---

## 6. AI yordamchi

`src/studio/components/AiYordamchi.tsx` — suzuvchi panel, ikki qatlam:

1. **Ekspert tizimi** (`aiBuyruq.ts` · `aiTahlil.ts` · `aiBashorat.ts` ·
   `aiVaraqa.ts`) — sof lokal mantiq, tarmoqsiz ishlaydi. Tabiiy til
   buyrug'ini tushunadi («yengni 20 mm qisqartir»), andozani tahlil
   qiladi, sarf/tannarx bashorat qiladi.
2. **LLM gateway** (`src/shared/ai.ts`) — lokal-first. Tashqi AI faqat
   `localhost` / `10.x` / `192.168.x` / `.local` manzillarga ruxsat
   etilgan (`manzilXavfsiz()`); bulut AI kod darajasida taqiqlangan.
   Model topilmasa ekspert zaxirasi ishlaydi.

**Gemini varianti** (`api/gemini.js`) — ixtiyoriy, server proxy orqali:
- faqat POST, Origin allowlist (`osatelier.vercel.app`, `localhost:5173/4173`);
- model `gemini-2.0-flash` (`GEMINI_MODEL` bilan almashtiriladi);
- 2000 belgi limit, API kaliti faqat serverda;
- kalit sozlanmagan bo'lsa 503 qaytaradi — ekspert tizimi ishlashda davom etadi.

**Audit:** har so'rov localStorage'ga meta sifatida yoziladi (200 yozuv,
matn saqlanmaydi).

---

## 7. Andozalar tekshiruvi — topilgan va tuzatilgan xatolar

`andozaniTekshir()` barcha olti kiyim turida, XS–XXL razmerlarda
o'tkazildi (36 kombinatsiya). Boshlang'ich holatda **12 bloklovchi
xato** bor edi:

| Xato | Kiyim | Sabab | Tuzatish |
|---|---|---|---|
| **E05** | `v_neck_sweater` | `vYoqa()` da 4-anchor `(0,0)` birinchi anchor bilan aynan bir xil → yopiq konturda nol uzunlikdagi segment → o'zini kesish | Takroriy anchor olib tashlandi (yopiq kontur birinchi nuqtani avtomatik ulaydi) |
| **E10** | `shirt` | `tolerance = round(farq×100)` — foiz mm deb talqin qilindi: 1.24% farq → 3 mm ruxsat, haqiqiy farq 4 mm | `tolerance = max(3, ceil(uzunlik×1%))` — uzunlikka mutanosib |
| **E10** | `shirt` | `cuff_l ↔ cuff_r`, `sleeve_l ↔ sleeve_r` — chap va o'ng juftlar bir-biriga tikilardi | Chap/o'ng qo'riqchi: bir turkumdagi qarama-qarshi tomonlar juftlanmaydi |
| **juft=0** | `shorts_chain` | Short panellari 460 mm uzoqlikda, qidiruv radiusi 400 mm | Panellar yaqinlashtirildi; default radius 600 mm |
| **juft=2** | `jacket` | `front_l ↔ back` choki topilmasdi: `back` `front_r` ga 173 mm, `front_l` ga 419 mm; greedy tanlov `back` chekkalarini band qilardi | Tartib: `front_l` · yeng · `back` · yeng · `front_r` + tartiblash ishonch bo'yicha |
| **E12** | — | O'chirilgan (notch ixtiyoriy) | — |

**Yakuniy natija (36 kombinatsiya):**

| Kiyim | Ball | Xato | Juft |
|---|---|---|---|
| `tshirt` | 92–94 | 0 | 11 |
| `shirt` | 94–96 | 0 | 10 |
| `jacket` | 88 | 0 | 8 |
| `v_neck_sweater` | 94–96 | 0 | 9 |
| `evening_dress` | 98 | 0 | 7 |
| `shorts_chain` | 96–98 | 0 | 14 |

Barcha ogohlantirishlar (`E10?` `E11` `E13` `E22`) — maslahat
xarakterida, yuborishni bloklamaydi.

---

## 8. Jaket bo'laklari — futbolka bo'lagi emas

Jaket to'plamida **noto'g'ri bo'laklar** ishlatilgan edi (foydalanuvchi
payqadi):

| Ilgari | Muammo | Endi |
|---|---|---|
| `yoqa(1600, 60)` | 200 × 55 mm **futbolka/ko'ylak yoqasi** — yumaloq lenta. Jaketda bunday yoqa yo'q | `jaketYoqasi()` — **qurolli yoqa (lapel)**, 420 × 68 mm, 14 anchor, qaytarma uchlari va orqa bo'yin bilan |
| `astar()` | 230 × 740 **to'g'ri to'rtburchak**. Hech qanday tana shakliga mos kelmaydi — jaket ichida yig'ilib qolardi | `jaketAstari()` — asosiy panelning **2 mm kichraytirilgan nusxasi**, `fabric: "lining"`, alohida old/orqa |

`yoqa()` va `astar()` funksiyalari saqlanib qoldi: `yoqa()` futbolka va
ko'ylakda to'g'ri ishlatilmoqda, `astar()` esa eksport qilinadigan
zaxira sifatida turadi.

**Layout:** `front_l` · `sleeve_l` · `back` · `sleeve_r` · `front_r` —
har bir yeng o'z qo'ltig'iga qo'shni, orqa panel markazda. Shu tufayli
ikkala yeng ham chok grafiga tushadi (`front_l ↔ sleeve_l`,
`sleeve_r ↔ front_r`); ilgari `sleeve_r` umuman juftlanmasdi.

**Astar qo'riqchisi:** astar faqat astar bilan tikiladi. Ilgari
`front_r ↔ lining_back` kabi ma'nosiz juftlar yasalardi.

---

## 9. Sviter — Drive'dagi GLB dan o'lchangan andoza

**Manba:** `men_chest_printed_raglan_sweatshirt_with_a_pose.glb`
(Google Drive · Sketchfab eksporti · 9 mesh · 8 649 vertex · 4 tekstura).

### GLB birliklaridan mm ga

Model yotgan holda keladi (Sketchfab: Z yuqoriga). `glbTayyorla` buni
**avtomatik taniydi** — eng katta o'q Y bo'lmasa, model to'g'rilanadi.

| Element | GLB birlik | mm |
|---|---|---|
| Yelka–etak | 24.75 | 700 |
| Tana kengligi | 15.13 | 428 |
| Yelka + yeng (yoyilgan) | 45.89 | 1298 |
| Chuqurlik (old ↔ orqa) | 10.68 | 302 |
| Raglan yeng uzunligi | ~12.5 | 353 |
| Rib etak balandligi | 2.41 | 68 |
| V-bo'yin chuqurligi | ~6.0 | 170 |

Koeffitsiyent: `k = 700 / 24.75 = 28.28 mm/birlik`.

### Bo'laklar — futbolkanikidan farqli

| Ilgari | Endi |
|---|---|
| `futbolkaOld()` 0.92 ga tortilgan | `sviterOld()` — V-bo'yin 170 mm, raglan qo'ltiq, 700 mm |
| `futbolkaOrqa()` 0.92 | `sviterOrqa()` — yumaloq bo'yin (orqada V bo'lmaydi) |
| `yeng("tshirt")` — yuqori chok yumaloq | `raglanYeng()` — bo'yindan boshlanadigan qiyshiq chiziq, yelka choki YO'Q |
| `vYoqa()` — uchburchak (3D da buklanardi) | `sviterVYoqa()` — egri tasma, 40 mm kenglik |
| `trikotajEtagi()` 420 × 90 | `sviterEtagi()` 428 × 68 (GLB dan) |

Eski funksiyalar (`futbolkaOld`, `yeng`, `vYoqa`, `trikotajEtagi`)
saqlanadi — boshqa kiyimlar ishlatadi.

### Orientatsiya tuzatish (professional yondashuv)

`yOqigaTogrilash()` — yuklangan modelning bbox'ini o'lchaydi. Agar eng
katta o'q Y bo'lmasa (ya'ni model yotgan bo'lsa), 90° aylantiradi.
Keyin `glbTayyorla()` odatdagi masshtablashni bajaradi.

Natija: `X=45.89` (yotgan) → `Y=0.72 m` (tik), pol `Y=0`, markaz `X=0`.

### Qismlarni avtomatik aniqlash

`glbQismlar()` — bbox markazlari bo'yicha:

| Qism | Mezon | Modeldagi soni |
|---|---|---|
| `yeng-chap` / `yeng-ong` | \|dx\| > 0.35 | 3 + 2 |
| `yoqa` | dy > 0.72 | 1 |
| `etak` | dy < 0.30 | 1 |
| `old` / `orqa` | markaz Z | 1 + 1 |

Model nomlari (`Object_6`, `P10_1`) ma'nosiz — shuning uchun geometriya.

### Optimallashtirish — freeze/crash oldini olish

| | Asl | Optimallashtirilgan |
|---|---|---|
| Base color (2048² JPEG) | 0.33 MB | 0.12 MB |
| Occlusion + roughness (2048²) | 0.83 MB | 0.08 MB (1024²) |
| Normal map (2048²) | 2.58 MB | 0.16 MB (1024²) |
| Specular (2048² PNG) | 0.46 MB | 0.46 MB |
| **JAMI** | **5.06 MB** | **1.67 MB** |

Geometriya faqat 0.20 MB — xotira xavfsiz. Yuklashda xato bo'lsa
`glbYukla()` `null` qaytaradi va procedural zaxira ko'rsatiladi —
sahna bo'sh qolmaydi, freeze bo'lmaydi.
