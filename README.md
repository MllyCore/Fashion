# ATELIER.OS — Kiyim dizayni platformasi

> **Issiq neytral UI** · chuqur dengiz teali aksent · amber (AI/XP) · 42 mato rangi

**6 sahifa:** AI Studio · Boshqaruv · Akademiya · Profil · Dizayn tizimi · Modullar

**Klaviatura:** `1`–`6`


> **Phase 1** — 3D Studio + Academy (Frontend)
> **Phase 2** — Sex · QC · Ombor (keyinroq)

Professional lekalo CAD va real-time 3D manequin — brauzerda.

---

## Jamoa taqsimoti

Platforma 5 ta mustaqil moduldan iborat. Har bir sektor o'z papkasiga,
store'iga va API kontraktiga ega.

| # | Sektor | Papka | Mas'ul jamoa | Holat |
|---|---|---|---|---|
| 01 | 3D Studio | `src/sectors/studio/` | Core UI | ✅ Bizning |
| 02 | Academy | `src/sectors/edtech/` | Core UI | ✅ Bizning |
| 03 | Sex (QR) | `src/sectors/workshop/` | Production | ⏳ Tashqi |
| 04 | QC | `src/sectors/qc/` | Mobile Ops | ⏳ Tashqi |
| 05 | Ombor | `src/sectors/warehouse/` | Analytics | ⏳ Tashqi |

**Bizning fokus:** 01 va 02 — CAD aniqlik, 3D render sifati va UX.
**Tashqi jamoalar:** faqat o'z papkalarida ishlaydi, konflikt bo'lmaydi.

Yangi sektor qo'shish: [`CONTRIBUTING.md`](CONTRIBUTING.md)

---

## Texnologiyalar

| Texnologiya | Vazifasi |
|---|---|
| React 19 + TypeScript | UI qatlami |
| Vite | Build tizimi |
| Tailwind CSS 4 | Dizayn tizimi |
| Three.js | 3D kiyim va manequin |
| Zustand | Holat boshqaruvi |
| HTML5 Canvas | 2D CAD ish maydoni |

---

## Jamoa taqsimoti

**Bizning modul:** AI Studio. Qolgan to'rttasi boshqa jamoalarda.

| Modul | Papka | Egasi | Holat |
|---|---|---|---|
| **AI Studio** | `src/studio/` | Core Studio | ✅ Faol |
| Academy | `src/modules/academy/` | Ta'lim jamoasi | ✅ |
| Profile | `src/modules/profile/` | Backend | ✅ |
| Dashboard | `src/modules/dashboard/` | Analytics | ✅ |
| Design System | `src/modules/design-system/` | Design Systems | ✅ |

Ilovada **6 sahifa**: `AI Studio` · `Boshqaruv` · `Akademiya` · `Profil` · `Tizim` · `Modullar`.

---

## Papkalar tuzilishi

```
src/
├── studio/          ← ASOSIY ISH (faqat shu yerda ishlanadi)
│   ├── index.ts     # public API
│   ├── Studio.tsx   # ish maydoni
│   ├── config.ts    # sahna, asboblar
│   ├── store.ts     # Zustand holati
│   ├── data/        # 42 mato, lekalo kutubxonasi
│   └── lib/         # geometriya, canvas render
│
├── modules/         ← boshqa jamoalar (faol, ishlaydi)
│   ├── registry.ts  # egalik reestri
│   ├── Modullar.tsx # handoff sahifasi
│   ├── academy/ · profile/ · dashboard/ · design-system/
│
├── app/             # qobiq: App, main, styles.css
├── shared/          # UI kit, types, api, tokens, stores
└── assets/
```

> **Qoida:** Studio'ga tegishli har qanday ish faqat `src/studio/` ichida.
> Batafsil: [`src/studio/README.md`](src/studio/README.md) ·
> [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

### Jamoa bilan ishlash

Bir nechta jamoa bir vaqtda push qiladi. Konfliktsiz ishlash qoidalari:

| Hujjat | Mazmun |
|---|---|
| [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md) | Branch, commit, rebase, konflikt |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Hissa qo'shish, modul ulash |
| [`src/modules/README.md`](src/modules/README.md) | Modul yaratish shabloni |
| [`.github/CODEOWNERS`](.github/CODEOWNERS) | Review egalari |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Har push da tsc + three-check + build |

**Asosiy qoida:** har kim faqat o'z papkasida. `shared/` — faqat qo'shish.


---

## Ishga tushirish

```bash
npm install
npm run dev      # dev server
npm run build    # production build
```

---

## AI Studio — vektor muharrir

Illustrator / CorelDRAW / Photoshop ish maydoni uslubida:

| Qism | Mazmun |
|---|---|
| **Menubar** | Fayl · Tahrir · Obyekt · Ko'rinish · Oyna · Yordam — 6 ochiladigan menyu |
| **Control bar** | Tanlangan obyekt: X, Y, W, H, aylantirish; zoom; chizish sozlamalari |
| **Toolbox** | 10 asbob, 4 guruh: tanlash/Bezier · shakllar · chizish/o'lchov · o'chirish |
| **Chizg'ichlar** | Yuqori va chap, mm belgilari |
| **Artboard** | Nom, o'lcham, tanlangan obyekt belgisi |
| **Dockers** | 5 tab: Qatlamlar · Xususiyatlar · Rang · Hisob · Tarix |
| **3D panel** | 4 ko'rinish presetlari (Old / Yon / Orqa / Aylanish) |
| **Status bar** | Obyekt va nuqta soni, koordinatalar, snap, zoom, tool |

### Menyu amallari

- **Fayl** — yangi, saqlash, **PNG eksport**, **SVG eksport**
- **Tahrir** — undo/redo, nusxa, o'chirish
- **Obyekt** — konturni yopish, gorizontal akslantirish, qatlam tartibi
- **Ko'rinish** — zoom, chok/ip/setka
- **Oyna** — docker almashtirish
- **Yordam** — klaviatura yorliqlari

### Qatlamlar (Photoshop uslubi)

Ko'z ikonkasi bilan yashirish, o'lcham ko'rsatkichi, tartib raqami,
pastda 4 ta amal: oldinga/orqaga surish, nusxa, o'chirish.

### Xususiyatlar (Illustrator uslubi)

Nuqtalar soni, yuza, eni/bo'yi, chok paylayi, ip yo'nalishi,
aylantirish slayderi, konturni yopish.

### Rang tizimi (Studio)

**Dark UI + light artboard** — Illustrator uslubi:

- UI: `cad-bg` #14161b → `cad-panel` #191c22 → `cad-surface` #1e2229
- Aksent: **`accent-bright`** #6ed0e0 (faol asbob, tutqichlar)
- Artboard: **#f8f7f4** issiq oq, setka `rgba(20,22,26,.045)`
- Chizish ranglari: to'q siyoh #14161a, teal #0f4c5c, amber #b45309

### Eksport (`⇧⌘E`)

| Format | Holat |
|---|---|
| `.svg` · `.pdf` · `.eps` | ✅ vektor, to'liq |
| `.ai` | ⚠️ PDF-asos (Illustrator ochadi) |
| `.psd` | ✅ yassilangan raster |
| `.png` · `.json` | ✅ |
| `.cdr` | ❌ yopiq format — SVG/EPS orqali |

Batafsil: [`docs/EXPORT_FORMATS.md`](docs/EXPORT_FORMATS.md)

### Fayl import (yangi)

`⌘O` yoki toolbox'dagi ⬆️ — import oynasi.

| Format | Holat |
|---|---|
| `.svg` (Illustrator, CorelDRAW) | ✅ **to'liq** |
| `.dxf` (AutoCAD, Gerber, Lectra) | ✅ **to'liq** |
| `.json` (ATELIER loyihasi) | ✅ |
| `.cdr` / `.ai` / `.pdf` / `.psd` | ⚠️ SVG/PNG ga eksport kerak |

Batafsil: [`docs/IMPORT_FORMATS.md`](docs/IMPORT_FORMATS.md)

### Interaktiv imkoniyatlar

- **8 resize tutqichi** + **aylantirish** — canvas ustida to'g'ridan-to'g'ri
- **Marquee** — bo'sh joyda tortib, bir nechta obyektni tanlash
- **Pan** — `Space` + tortish · **Zoom** `⌘+/−/0`
- **Nudge** — strelkalar (1 mm / Shift bilan 10 mm)
- **Avtosaqlash** — har 1.5 s da localStorage · sahifa yangilanganda tiklanadi
- **Eksport** — PNG · SVG · **JSON loyiha**

### Asboblar

`V` tanlash · `P` qalam · `C` egri · `R` to'rtburchak · `O` ellips
`D` eskiz · `N` notch · `M` o'lchov · `E` o'chirish

### Klaviatura

To'liq yorliqlar: Studio'da **`?`** tugmasini bosing (qidiruv bilan oyna).

| | |
|---|---|
| `⌘Z` / `⇧⌘Z` / `⌘Y` | Undo / Redo |
| `⌘S` · `⌘N` · `⌘E` · `⌘J` | Saqlash · Yangi · SVG · JSON |
| `V P C R O D N M E` | Asboblar |
| `⌘D` · `Delete` · `⌘A` | Nusxa · O'chirish · Hammasi |
| `⌘]` / `⌘[` | Qatlam tartibi |
| `+` `−` `0` | Zoom |
| `Space` + tortish | Pan |
| `←↑→↓` · `Shift`+strelka | 1 mm · 10 mm nudge |
| `?` | Yorliqlar oynasi |

---

## 1-Sektor — 3D Studio

### CAD asboblari

| Asbob | Tugma | Vazifasi |
|---|---|---|
| Tanlash | `V` | Bo'lak va nuqtalarni siljitish |
| Qalam | `P` | Bezier anchor nuqta qo'yish |
| Egri | `C` | Avtomatik egri nuqta |
| Eskiz | `D` | Erkin chizish (print uchun) |
| Notch | `N` | Tikuv nishoni |
| O'chirish | `E` | Chiziqlarni o'chirish |

### Hisob-kitob (90% aniqlik)

- **Shoelace formulasi** — har bir yopiq bo'lakning aniq yuzasi (sm²)
- Mato sarfi = yuza × razmer koeffitsienti × kiyim turi
- Chiqindi = marker samaradorligi + razmer tarqalishi + murakkablik
- **Norma: < 8%**

### 2D → 3D oqimi

```
Canvas chizish
   ↓
sharedCanvas 2048² (offscreen)
   ↓
THREE.CanvasTexture.needsUpdate = true
   ↓
3D manequin yuzasi
```

---

## Dizayn tizimi

**Tizim** sahifasi — Figma'ning variables va components paneli kabi.

| Bo'lim | Mazmun |
|---|---|
| Ranglar | Asosiy shkala (9 token) + holat ranglari |
| Mato palitrasi | 24 rang · 5 guruh (neytral, tuproq, sovuq, issiq, chuqur) |
| Tipografiya | 8 daraja — Display XL → Mono |
| Masofa | 4pt grid shkalasi |
| Radius | 5 token |
| Soyalar | 4 daraja |
| Harakat | Vaqt va easing |
| Komponentlar | 12 komponent + inventar jadvali |

Barcha tokenlar `src/data/tokens.ts` da. Nusxa olish — kartani bosing.

**Uslub:** Apple — sokin fon (`#fbfbfd`), nozik hoshiya, yumshoq soya,
katta radius, tor tracking (`-0.03em`) va pill tugmalar.
Yagona rang manbai — matolar; interfeys monoxrom.

---

## UI yaxshilanishlari

### 3D Studio

- **Ko'rinish presetlari** — Old / Yon / Orqa / Sekin (3D manequin burchagi)
- **Akkordeon panel** — Kiyim, Mato, Lekalo, Razmer, Hisob (kam scroll)
- **Undo / Redo** — 60 qadamlik tarix, `Ctrl+Z` / `Ctrl+Shift+Z`
- **Zoom** — 40%–300%, `+` / `-` / `0`
- **Yopishqoq harakat paneli** — jami dona + saqlash doim ko'rinadi
- **Klaviatura yordami** — pastda ixcham satr
- Bo'laklar ro'yxati — o'lcham, yopiq/ochiq holat
- Faol asbob tooltip, WebGL fallback

### Akademiya

- Faol modul — oltin chap chiziq bilan belgilangan
- Modul kartasi — davomiylik, XP, tugallangan holat
- Sertifikat medali va progress
- AI simulyator — norma indikatori (0 / 8 / 12%)

### Profil

- Breadcrumb va "brauzerda saqlanadi" ko'rsatkichi
- 3 bo'lim: Umumiy, Loyihalar, Sozlamalar

---

## Profil bo'limi

Header'dagi avatar orqali ochiladi. 3 ta bo'lim:

| Bo'lim | Mazmun |
|---|---|
| **Umumiy** | Shaxsiy ma'lumotlar, statistika, sertifikat holati |
| **Loyihalar** | Studio'da saqlangan loyihalar ro'yxati |
| **Sozlamalar** | O'lchov birligi, grid snap, til, mavzu, avto-aylanish |

Profil ma'lumotlari `localStorage` da saqlanadi (`atelier-os-profil`).
Backend tayyor bo'lgach, `services/api.ts` orqali serverga ko'chadi.

---

## 2-Sektor — Academy

| Modul | Mavzu | XP |
|---|---|---|
| 01 | Mato normasi va marker | +50 |
| 02 | 3D lekalo va fitting | +60 |
| 03 | Bosma texnologiyasi va sifat | +40 |

**AI simulyator:** rulon eni, lekalo zichligi va toleransni sozlang.
Chiqindi 8% dan past bo'lsa **+60 XP**.

**Sertifikat:** 300 XP da avtomatik faollashadi.

---

## Backend integratsiyasi

```env
# .env
VITE_API_URL=http://localhost:8000
```

Bo'sh bo'lsa — mock ishlaydi (backend shart emas).

### Endpointlar

```
POST /api/v1/ml/calculate       → CalcResult
POST /api/v1/academy/evaluate   → SimResult
```

Batafsil:
[`docs/INTEGRATION_REPORT.md`](docs/INTEGRATION_REPORT.md) — **integratsiya hisoboti**
[`docs/openapi.yaml`](docs/openapi.yaml) — OpenAPI 3.1 shartnomasi
[`docs/BACKEND_HANDOFF.md`](docs/BACKEND_HANDOFF.md) — FastAPI qo'llanmasi
[`docs/`](docs/README.md) — barcha hujjatlar indeksi

---

## Dizayn tokenlari

| Token | Qiymat | Qo'llanishi |
|---|---|---|
| Ink | `#14161a` | Asosiy matn, sarlavha |
| **Accent** | `#0f4c5c` | Faol holat, tugma, aksent |
| Accent bright | `#6ed0e0` | Qorong'i paneldagi aksent |
| **Gold** | `#b45309` | AI, XP, premium |
| Paper | `#faf9f7` | Issiq fon |
| Surface | `#f5f3ef` | Panellar |
| Line | `#e9e6e0` | 1px hoshiya |
| Shrift | Inter 14–24px | UI matni |
| Mono | IBM Plex Mono | Raqamlar (`tabular-nums`) |
| Touch | min 48×48px | Planshet uchun |

---

## Xavfsizlik

GitHub tokenlari chat orqali ulashilgan bo'lsa —
**GitHub → Settings → Developer settings → Tokens → Delete**.
