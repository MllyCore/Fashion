# ATELIER.OS — Eksport formatlari

Lekaloni turli formatlarda saqlash. `⇧⌘E` yoki toolbox'dagi ⬇️.

---

## Qisqa jadval

| Format | Holat | Tur | Yaratiladi? | Ochadi |
|---|---|---|---|---|
| **SVG** | ✅ to'liq | vektor | ha | Illustrator · CorelDRAW · Inkscape · Figma · brauzer |
| **PDF** | ✅ to'liq | vektor | ha | Acrobat · Illustrator · CorelDRAW · Chrome |
| **EPS** | ✅ to'liq | vektor | ha | Illustrator · CorelDRAW · InDesign · Ghostscript |
| **AI** | ⚠️ PDF-asos | vektor | ha | Illustrator CS6+ |
| **PSD** | ✅ to'liq | raster | ha | Photoshop · Affinity · GIMP · Krita |
| **PNG** | ✅ to'liq | raster | ha | barcha dasturlar |
| **JSON** | ✅ to'liq | loyiha | ha | ATELIER.OS |
| **CDR** | ❌ yopiq | vektor | **yo'q** | CorelDRAW (SVG/EPS orqali) |
| **DXF (cut)** | ✅ to'liq | kesish | ha | Plotter · AutoCAD · CorelDRAW · Lectra · Gerber |
| **HPGL / PLT** | ✅ to'liq | kesish | ha | Chizg'ich (plotter) dasturlari |
| **Ish varaqasi** | ✅ to'liq | loyiha | ha | ATELIER.OS · matn muharriri |
| **Ish paketi** | ✅ to'liq | paket | ha | API ga yuborish (ishchilar + plotter) |

---

## Ish paketi — tayyor dizayn topshiruvi

Har bir tayyor dizayn quyidagi to'plamda topshiriladi
(batafsil: [`DESIGN_SIDE_HANDOFF.md`](DESIGN_SIDE_HANDOFF.md)):

| # | Fayl | Majburiy | Format |
|---|---|---|---|
| 1 | **Preview** | ✅ | PDF (yoki SVG) — ishchilar tekshiradigan yakuniy ko'rinish |
| 2 | **Cut** | ✅ | DXF (R12) — aniq o'lcham, notch + chok; har marker uchun bitta |
| 3 | **Ish varaqasi** | ✅ | JSON — buyruq tafsilotlari (shartnoma tuzilmasi) |
| 4 | **Manba** | ➖ | .cdr / .ai / .eps / .psd — saqlanadi, ishchilarga ko'rsatilmaydi |
| ➖ | PNG miniatyura | ➖ | ixtiyoriy preview |
| ➖ | HPGL/PLT | ➖ | plotter PLT qabul qilsa |

Eksport oynasida **«Ish paketi»** tanlansa — barcha fayllar bir zumda
yaratiladi, nomlari ish varaqasidagi `files` bilan mos bo'ladi.

---

## Formatlar tafsiloti

### SVG — `image/svg+xml`

**Nima saqlanadi:**
- Barcha konturlar (line + kubik Bezier)
- Chok paylayi — dashed amber chiziq
- Notch nuqtalari — qizil xoch
- Obyekt nomlari (`data-label`)
- 20 mm setka (pattern)
- mm o'lchamli `viewBox`

**Qachon ishlatiladi:** veb, Figma, Illustrator'da tahrirlash, CorelDRAW'ga o'tkazish.

```xml
<svg width="1800mm" height="1100mm" viewBox="0 0 1800 1100">
  <path d="M100 80 C120 60 180 60 200 80 L..." stroke="#0f4c5c" />
</svg>
```

---

### PDF — `application/pdf`

**Nima saqlanadi:**
- Vektor konturlar (PDF operatorlari: `m`, `l`, `c`, `h`, `S`)
- Chok paylayi — `[3 2] 0 d` dash naqshi
- Sahifa o'lchami aniq mm (1 mm = 2.8346 pt)
- Meta: sarlavha, producer, creator, sana

**PDF 1.7** — o'zimiz yozamiz: katalog, pages, page, content stream, font (Helvetica), info. Xref jadvali to'liq hisoblanadi.

**CI validatsiyasi:** `pdf-lib` parser PDF ni ochadi va o'lchamini tekshiradi
(`npm run test:pdf` → `1800×1100 mm, 1 sahifa`).

**Qachon ishlatiladi:** bosma (print), mijozga yuborish, arxivlash.

> **Matbaa uchun tavsiya:** PDF yoki EPS. Ikkalasi ham vektor — 300 DPI kerak emas.

---

### EPS — `application/postscript`

**Nima saqlanadi:**
- PostScript Level 2 operatorlari: `moveto`, `lineto`, `curveto`, `closepath`
- Aniq `BoundingBox` (pointlarda)
- Chok paylayi — `setdash` bilan

**Sarlavha:**
```
%!PS-Adobe-3.0 EPSF-3.0
%%BoundingBox: 0 0 5102 3118
%%LanguageLevel: 2
```

**Qachon ishlatiladi:** matbaa, vektor dasturlar bilan almashish, CorelDRAW'ga o'tkazish.

---

### AI — `.ai` (PDF asosida)

**Nima yaratiladi:** PDF 1.7 fayli, kengaytmasi `.ai`.

**Nega PDF asosida?** Zamonaviy `.ai` fayllar aslida PDF konteynerida. Adobe Illustrator
PDF-asosidagi `.ai` ni **bevosita ochadi** va barcha vektor konturlarni ko'rsatadi.

**Cheklov:** bu native `.ai` emas — Illustrator'ning ichki obyektlari (symbols,
layer'lar, appearance) yo'q. Lekin geometriya to'liq.

**Tavsiya:** agar Illustrator'da davom etish kerak bo'lsa — **SVG** afzal
(Illustrator svg ni native ochadi va layer'lar saqlanadi).

| Xususiyat | AI (PDF-asos) | SVG |
|---|---|---|
| Konturlar | ✅ | ✅ |
| Qatlamlar | ❌ | ⚠️ |
| Illustrator'da ochish | ✅ | ✅ |
| Tahrirlash qulayligi | o'rta | yuqori |

---

### PSD — `image/vnd.adobe.photoshop`

**Nima yaratiladi:** yassilangan (flattened) PSD — **1 qatlam**, RGB 8-bit.

**Struktura (o'zimiz yozamiz):**
```
8BPS · version 1 · channels 3 · depth 8 · color mode RGB
color mode data: 0
image resources: 0
layer & mask info: 0     ← yassilangan
image data: raw, R/G/B planar
```

**Nima saqlanmaydi:** qatlamlar, layer mask, smart object, text.
PSD raster — vektor emas.

**Qachon ishlatiladi:** Photoshop'da mato printи, retush, prezentatsiya.

> Agar qatlamlar kerak bo'lsa — har bir bo'lakni alohida PNG sifatida eksport qiling
> (hozircha: qatlamlarni yashirib, PNG yuklab olish).

---

### PNG — `image/png`

**Miqyos:** 1× / 2× / 3× / 4×
**Fon:** oq yoki shaffof
**Nima saqlanadi:** artboard'ning aynan ko'rinishi (konturlar, matn, notch)

---

### JSON — `application/json`

ATELIER.OS loyihasi — qayta import qilish uchun.

```json
{
  "versiya": 1,
  "platforma": "ATELIER.OS AI Studio",
  "kod": "TF-ABC123",
  "kiyimTuri": "shirt",
  "mato": { "nom": "Ecru", "hex": "#e8e0d2" },
  "razmerlar": { "S": 40, "M": 80, "L": 90, "XL": 50, "XXL": 20 },
  "olcham": { "w": 1800, "h": 1100, "birlik": "mm" },
  "bo_laklar": [
    { "id": "front", "nom": "OLD PANEL", "yopiq": true,
      "x": 100, "y": 80, "aylantirish": 0, "chokPaylayi": 10,
      "nuqtalar": [{ "x": 0, "y": 0, "cpIn": null, "cpOut": {"x":20,"y":-20} }] }
  ]
}
```

Import: `⌘O` → JSON faylni tashlang.

---

### CDR — nima uchun yo'q?

| Sabab | Izoh |
|---|---|
| Yopiq format | CorelDRAW ichki RIFF konteyner, ochiq spetsifikatsiya yo'q |
| Litsenziya | SDK faqat Corel hamkorlariga beriladi |
| Brauzer | Server tomonida ham SDK kerak |

**To'g'ri yo'l (30 soniya):**

```
1. ATELIER.OS → Eksport → SVG (yoki EPS)
2. CorelDRAW'da: File → Open → SVG faylni tanlang
3. File → Save As → CDR
```

CorelDRAW SVG va EPS ni **to'liq** ochadi — konturlar, Bezier, chiziq qalinligi saqlanadi.

Eksport oynasida CDR tanlansa — shu yo'riqnoma va **«SVG yuklab olish»** tugmasi chiqadi.

---

### DXF (cut) — `application/dxf`

**Nima yaratiladi:** AutoCAD **R12 (AC1009)** ASCII DXF — barcha CAD/plotter
dasturlari ochadi. O'lcham **aniq mm** da, Y koordinatasi ko'tarilgan (DXF Y-up).

**Qatlamlar:**

| Qatlam | Rang | Nima |
|---|---|---|
| `CUT` | sariq | Kesish konturi (Bezier → zich POLYLINE) |
| `SEAM` | yashil, DASHED | Chok paylayi konturi |
| `NOTCH` | qizil | Tikuv nishonlari (±3 mm xoch) |
| `TEXT` | — | Bo'lak yorliqlari |

**Texnik:** egri chiziqlar kubik Bezier'dan 16 segmentlik POLYLINE sifatida
tekislanadi (R12 da SPLINE yo'q). Header: `$ACADVER=AC1009`, `$INSUNITS=4` (mm).

**Qachon ishlatiladi:** kesish (plotter/lazer), marker, AAMA/CAD oqimi.

---

### HPGL / PLT — `application/vnd.hp-HPGL`

Plotter uchun. Birligi 0.025 mm (40 birlik = 1 mm). `IN; SP1;` bilan boshlanadi,
`PU/PD` bilan cut konturlari va notchlar chiziladi, chok paylayi `LT2` (dashed).
Ixtiyoriy fayl — faqat plotter HPGL qabul qilsa yuboriladi.

---

### Ish varaqasi (job sheet) — `application/json`

Buyruq tafsilotlari — aynan shartnoma tuzilmasi
(`designCode · name · version · designer · garmentType · sizes · fabric ·
consumption · marker · notes · files`). Misol va tushuntirish:
[`DESIGN_SIDE_HANDOFF.md`](DESIGN_SIDE_HANDOFF.md).

---

### Ish paketi

Barcha majburiy fayllarni bir zumda yaratadi:
`{kod}-preview.pdf` · `{kod}-marker.dxf` · `{kod}-job.json`
+ ixtiyoriy `{kod}-preview.png` · `{kod}-marker.plt` · `{kod}-source.ai|eps|psd`.

---

## Qaysi formatni tanlash?

| Maqsad | Format |
|---|---|
| Illustrator / CorelDRAW'da tahrirlash | **SVG** |
| Matbaa (print) | **PDF** yoki **EPS** |
| Mijozga yuborish | **PDF** |
| Photoshop'da raster | **PSD** yoki **PNG** (4×) |
| ATELIER.OS ga qaytish | **JSON** |
| CorelDRAW uchun | **SVG** → CDR (Corel'da) |
| Veb / prezentatsiya | **PNG** yoki **SVG** |

---

## Sozlamalar

| Sozlama | Formatlar | Izoh |
|---|---|---|
| **Fayl nomi** | barchasi | Sanitizatsiya qilinadi |
| **Miqyos** (1–4×) | PNG, PSD | 4× = 7200×4400 px |
| **Oq fon** | PNG, PSD | O'chirilsa shaffof |
| **Chok paylayi** | SVG, PDF, EPS, AI | Dashed amber chiziq |

---

## Nima saqlanadi — jadval

| Element | SVG | PDF | EPS | AI | PSD | PNG |
|---|---|---|---|---|---|---|
| Konturlar | ✅ | ✅ | ✅ | ✅ | ✅ raster | ✅ raster |
| Bezier egri | ✅ | ✅ | ✅ | ✅ | ✅ raster | ✅ raster |
| Chok paylayi | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Notch | ✅ | ⚠️ | ⚠️ | ⚠️ | ✅ raster | ✅ |
| Obyekt nomi | ✅ | ⚠️ | ❌ | ⚠️ | ❌ | ❌ |
| Qatlamlar | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Tahrirlanadi | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |

---

## Klaviatura

| Yorliq | Amal |
|---|---|
| `⇧⌘E` | Eksport oynasi |
| `⌘E` | Tez SVG |
| `⌘J` | JSON |
| `⌘O` | Import |

---

## Texnik ma'lumot

| Format | Encode | Kod |
|---|---|---|
| SVG | XML (UTF-8) | `svgYasash()` |
| PDF | O'zimiz: objects + xref | `pdfYasash()` |
| EPS | PostScript matn | `epsYasash()` |
| AI | `pdfYasash()` + `.ai` kengaytma | `pdfYasash()` |
| PSD | Binary: 8BPS header + planar RGB | `psdYasash()` |
| PNG | `canvas.toBlob()` | `rasterYasash()` |
| JSON | `JSON.stringify` | `loyiha()` |
| DXF | ASCII R12 (AC1009) | `dxfYasash()` (`cut.ts`) |
| HPGL | PU/PD (0.025 mm) | `hpglYasash()` (`cut.ts`) |
| Ish varaqasi | JSON (shartnoma) | `jobSheetYasash()` (`jobSheet.ts`) |
| Ish paketi | yuqoridagilar | `paketYasash()` (`jobSheet.ts`) |

Manba: `src/studio/lib/export.ts` · `src/studio/lib/cut.ts` · `src/studio/lib/jobSheet.ts`

**Barchasi brauzerda yaratiladi** — server kerak emas. Server (API) faqat
tayyor ishni qabul qiladi va Workspace'da ko'rsatadi
(`api/` · `docs/DESIGN_SIDE_HANDOFF.md`).

---

## Testlar

```bash
npm run test:export   # SVG, PDF, EPS, PSD, format reestri
npm run test:cut      # DXF, HPGL, ish varaqasi, ish paketi
npm run test:pdf      # haqiqiy pdf-lib parser
```

CI da har push da ishlaydi.
