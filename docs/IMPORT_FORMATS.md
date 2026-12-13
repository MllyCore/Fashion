# ATELIER.OS — Fayl import qo'llanmasi

CorelDRAW (`.cdr`) va Illustrator (`.ai`) fayllar bilan ishlash.

---

## Qisqa javob

| Format | To'g'ridan-to'g'ri? | Yechim |
|---|---|---|
| **.svg** | ✅ **Ha, to'liq** | Darhol yuklang |
| **.dxf** | ✅ **Ha, to'liq** | Darhol yuklang |
| **.json** | ✅ **Ha** | ATELIER loyihasi |
| **.cdr** | ❌ Yo'q | SVG ga eksport (30 s) |
| **.ai** | ❌ Yo'q | SVG ga eksport (30 s) |
| **.pdf** | ❌ Yo'q | SVG ga eksport |
| **.psd** | ❌ Yo'q | PNG (mato foni) |
| **PNG/JPG** | ⚠️ Fon sifatida | Vektor emas |

---

## Nega `.cdr` va `.ai` to'g'ridan-to'g'ri ochilmaydi?

### `.cdr` (CorelDRAW)
- **RIFF** konteyner asosidagi **yopiq format**
- Ochiq spetsifikatsiya yo'q
- Corel o'z SDK sini faqat litsenziyalangan dasturchilarga beradi
- Brauzerda ochish uchun **maxsus server + SDK** kerak

### `.ai` (Illustrator)
- Zamonaviy `.ai` — aslida **PDF** (magic byte `%PDF`)
- Vektor konturlari PDF **content stream** ichida, **zlib bilan siqilgan**
- Shriftlar, symbol'lar, layer'lar murakkab obyektlar
- To'liq parser — alohida loyiha hajmi

### Nega SVG — to'g'ri javob?

SVG — Illustrator va CorelDRAW ning **tabiiy eksport formati**:
- Barcha Bezier konturlar saqlanadi
- Notch, chok paylayi, qatlamlar saqlanadi
- Matn konturga aylanadi (agar sozlansa)
- Fayl hajmi kichik
- **100% ochiq standart** (W3C)

---

## CorelDRAW: `.cdr` → `.svg`

```
1. CorelDRAW'da faylni oching
2. File → Export  (Ctrl+E)
3. Format: SVG — Scalable Vector Graphics
4. Sozlamalar:
   ☑ Selection only      — faqat kerakli obyektlar
   ☑ Curves              — matnni konturga aylantirish
   ☐ Embed fonts         — shrift kerak emas
5. Export → fayl nomi.svg
6. ATELIER Studio → ⌘O → SVG ni yuklang
```

**Natija:** barcha konturlar, o'lchamlar va shakllar saqlanadi.

---

## Illustrator: `.ai` → `.svg`

```
1. Illustrator'da faylni oching
2. File → Export As…  (Ctrl+Shift+S)
3. Format: SVG (svg)
4. Sozlamalar:
   ☑ Outline Text        — matnni konturga
   ☑ Use Artboards       — barcha sahifalar
   Styling: Presentation
   Font: Convert to outline
5. Export → fayl nomi.svg
6. ATELIER Studio → ⌘O → SVG ni yuklang
```

**Muqobil:** `File → Save As → SVG` (xuddi shu natija).

---

## DXF — bevosita qo'llab-quvvatlanadi

DXF — CAD sanoatining ochiq matnli formati. Bevosita ishlaydi.

### Qo'llab-quvvatlanadigan obyektlar

| Obyekt | Holat |
|---|---|
| `LINE` | ✅ |
| `LWPOLYLINE` | ✅ (yopiq/ochiq) |
| `POLYLINE` + `VERTEX` | ✅ |
| `CIRCLE` | ✅ (Bezier bilan) |
| `SPLINE` | ⚠️ nuqtalari bilan |
| `ARC` | ❌ (LINE ga aylantiring) |
| `HATCH`, `TEXT`, `DIMENSION` | ❌ |

### Eksport qilish

**AutoCAD / nanoCAD:**
```
Save As → DXF (*.dxf) → 2000 yoki 2018 versiya
```

**Gerber AccuMark / Optitex / Gemini:**
```
File → Export → DXF (AAMA yoki ASTM)
```

**Lectra Modaris:**
```
File → Export → DXF
```

### Birliklar
DXF birliklari **mm** sifatida o'qiladi. Import qilinganda avtomatik
artboardga moslashtiriladi (700 × 800 mm chegara, proporsional).

---

## SVG — batafsil

### Qo'llab-quvvatlanadigan elementlar

| Element | Holat | Izoh |
|---|---|---|
| `<path d="...">` | ✅ | M, L, H, V, C, S, Q, T, A, Z |
| `<polygon>` | ✅ | Yopiq |
| `<polyline>` | ✅ | Ochiq |
| `<rect>` | ✅ | Radius'siz |
| `<circle>` / `<ellipse>` | ✅ | 4 Bezier anchor |
| `<line>` | ✅ | 2 nuqta |
| `<g transform>` | ✅ | translate, scale, matrix |
| `<text>` | ❌ | Avval Create Outlines |
| `<image>` | ❌ | Rasm vektor emas |
| `<use>` | ❌ | Avval Expand |

### Bezier egri chiziqlari
SVG `C` (kubik) va `Q` (kvadratik) buyruqlari to'liq qo'llab-quvvatlanadi.
Har bir anchor `cpIn` / `cpOut` nazorat nuqtalariga aylanadi.

---

## Import natijasi

```
SVG: 12 ta kontur topildi
O'lcham: 700 × 420 mm (artboardga moslashtirildi)
Mavjud obyektlar: 5 → yangi jami 17
```

- Har bir subpath alohida bo'lakka aylanadi
- Avtomatik masshtab: eng katta tomon 700 mm ga mos
- Artboardga markazlashtiriladi
- `seamAllowance: 10 mm` standart qiymat bilan

---

## Rasm (PNG/JPG/PSD) → vektor

Rasm vektor emas — avtomatik kontur ajratish (`Image Trace`) kerak.

**Illustrator:**
```
1. Rasmni oching
2. Window → Image Trace
3. Preset: "Silhouettes" yoki "Technical Drawing"
4. Expand
5. File → Export As → SVG
```

**CorelDRAW:**
```
1. Bitmaps → Outline Trace → Line Art
2. Finish
3. File → Export → SVG
```

**Inkscape (bepul):**
```
1. Path → Trace Bitmap
2. Update → OK
3. Save As → SVG
```

---

## Muammolar va yechimlar

| Muammo | Sabab | Yechim |
|---|---|---|
| `Vektor konturlar topilmadi` | SVG da faqat `<text>` yoki `<image>` | Matnni Create Outlines qiling |
| Konturlar juda katta | Birliklar noto'g'ri (px vs mm) | Import avtomatik masshtablaydi |
| Konturlar juda kichik | viewBox anomaliyasi | SVG ni Illustrator'da qayta saqlang |
| `Fayl formati aniqlanmadi` | Kengaytma noto'g'ri | To'g'ri kengaytma bilan saqlang |
| DXF bo'sh | Faqat `ARC`/`HATCH` | `LINE` ga aylantiring |
| Chok paylayi yo'q | SVG da bu tushuncha yo'q | Studio'da qo'lda belgilang |

---

## Xavfsizlik

Fayl **brauzerda** qayta ishlanadi:

- Serverga yuborilmaydi
- `DOMParser` sandbox ichida ishlaydi
- Faqat geometriya o'qiladi — skriptlar bajarilmaydi
- 50 MB gacha fayl tavsiya etiladi

---

## Klaviatura

| Yorliq | Amal |
|---|---|
| `⌘O` | Import oynasi |
| Fayl menyusi | "Fayl import qilish…" |
| Toolbox | ⬆️ tugmasi |
| Drag & Drop | Faylni oynaga tashlash |
