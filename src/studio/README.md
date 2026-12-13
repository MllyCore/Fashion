# AI Studio moduli

Bu papka — **dizayn studiyasining butun kodi**. Loyihada asosiy ish shu yerda
olib boriladi. Studio'ga tegishli hech narsa tashqarida yozilmaydi.

## Papka tuzilishi

```
src/studio/
├── index.ts            # Modulning public API (barrel)
├── Studio.tsx          # Asosiy komponent — ish maydoni
├── config.ts           # Sahna o'lchami, asboblar, ranglar
├── store.ts            # Zustand holati (lekalo, razmer, hisob)
├── data/
│   ├── fabrics.ts      # 42 mato rangi, 6 guruh
│   └── pieces.ts       # Standart lekalo kutubxonasi
└── lib/
    ├── geometry.ts     # Shoelace, bbox, snap
    └── draw.ts         # Canvas render (Bezier, anchor, notch)
```

## Qoidalar

### ✅ Ruxsat etilgan
- Istalgan yangi komponentni `studio/components/` ga qo'shish
- Yangi asbobni `config.ts` + `Studio.tsx` ga qo'shish
- Geometriya funksiyalarini `lib/geometry.ts` ga qo'shish
- Render logikasini `lib/draw.ts` ga qo'shish
- Matolarni `data/fabrics.ts` ga qo'shish

### ❌ Taqiqlangan
- `shared/` ichidagi UI komponentlarini o'zgartirish (faqat qo'shish)
- `features/` dagi boshqa sahifalarga tegish
- Studio holatini boshqa sahifalarda ishlatish
- `app/App.tsx` ga studiyadan boshqa narsa qo'shish

## Tashqi bog'lanish

Studio **features/** ga bevosita bog'lanmaydi. Saqlash amali `loyihaSaqlash`
callback propi orqali `app/App.tsx` da ulanadi.

Studio faqat quyidagilardan foydalanadi:

| Modul | Nima uchun |
|---|---|
| `shared/ui.tsx` | Card, Btn, Icon, Badge... |
| `shared/types.ts` | GarmentType, PatternPiece, Vec2... |
| `shared/api.ts` | `calculate()` — ML hisob |
| `shared/uiStore.ts` | Toast xabarlar |
| `loyihaSaqlash` prop | Loyihani saqlash (callback — features ga bevosita bog'lanmaydi) |



## Rang tizimi

Studio **dark UI + light artboard** tamoyilida (Illustrator uslubi).
Barcha ranglar `app/styles.css` dagi tokenlardan olinadi:

| Token | Qiymat | Qo'llanish |
|---|---|---|
| `cad-bg` | `#14161b` | Canvas atrofi |
| `cad-panel` | `#191c22` | Menubar, status bar |
| `cad-surface` | `#1e2229` | Dockerlar, panel |
| `cad-raised` | `#242830` | Ko'tarilgan element |
| `cad-hover` | `#2c313a` | Hover holati |
| `cad-active` | `#353b46` | Faol holat |
| `cad-deep` | `#0f1116` | Eng chuqur fon |
| `cad-line` | `#2b3038` | Hoshiyalar |
| `cad-text` | `#d8dbe0` | Asosiy matn |
| `cad-mute` | `#8d95a1` | Ikkilamchi matn |
| `cad-faint` | `#666e7a` | Uchinchi matn |
| **`accent-bright`** | `#6ed0e0` | Faol asbob, tutqichlar, aksent |
| `gold-3` | `#f0b429` | Snap, ogohlantirish |

### Artboard

| Token | Qiymat |
|---|---|
| `board` | `#f8f7f4` (issiq oq) |
| Setka | `rgba(20,22,26,0.045)` mayda, `0.075` asosiy |
| Kontur | `rgba(20,22,26,0.42)` |
| Tanlangan | `#0f4c5c` |
| Tutqichlar | oq to'ldirish + `#0f4c5c` hoshiya |

> **Qoida:** Studio'da literal hex yozilmaydi — faqat tokenlar.
> Istisno: canvas render (`lib/draw.ts`) va 3D materiallar.


## Chizish qo'llanmasi

### 1. Yangi kontur chizish (Pen tool — `P`)

1. `P` tugmasini bosing
2. Artboard'da **bir marta bosing** — birinchi nuqta qo'yiladi
   - Bosib **torting** — Bezier egri chizig'i hosil bo'ladi
3. Keyingi nuqtalarga bosing
4. **Ikki marta bosing** yoki **`⌘Enter`** — kontur yopiladi
5. `Esc` — ochiq kontur bekor qilinadi

> Tanlangan bo'lak yopiq bo'lsa, yangi bosish **avtomatik yangi kontur** boshlaydi.

### 2. Mavjud konturni tahrirlash (`V`)

- Bo'lakni torting — ko'chirish
- **8 resize tutqichi** — o'lcham
- **Doira tutqichi** (tepasida) — aylantirish
- **Anchor nuqtani torting** — shaklni o'zgartirish
- **Ko'k doirachalar** — Bezier egri burchagini boshqarish
- Bo'sh joyda torting — marquee tanlash

### 3. Erkin eskiz (`D`)

1. `D` tugmasini bosing
2. Rang va qalinlikni control bar'da tanlang
3. Artboard'da chizing — **har segment darhol ko'rinadi**
4. Tugagach — 3D matoda avtomatik yangilanadi

### 4. Shakllar (`R` / `O`)

Bir marta bosish — 160×160 mm o'lchamda:
- `R` — to'rtburchak
- `O` — ellips (Bezier bilan)

### 5. Konturni yopish

| Usul | Amal |
|---|---|
| Ikki marta bosish | Nuqta qo'shishni tugatadi |
| `⌘Enter` | Menyu orqali |
| Asbob almashtirish | Avtomatik yopadi (3+ nuqta) |

> Kontur yopilgach — yuza (sm²) hisoblanadi va ML hisoblagichga uzatiladi.

### 6. O'lchov (`M`)

Ikki nuqtani bosing — masofa va burchak ko'rsatiladi.

## Interaktiv imkoniyatlar

### Tanlash va tahrirlash
- **8 resize tutqichi** — burchak va o'rta nuqtalar, proporsional masshtab
- **Aylantirish tutqichi** — bo'lak tepasidagi doira, jonli burchak
- **Anchor tahriri** — nuqta va Bezier nazoratchilarini tortish
- **Marquee tanlash** — bo'sh joyda tortib, ichidagi obyektlarni tanlash
- **Nudge** — strelkalar (1 mm), Shift + strelka (10 mm)

### Navigatsiya
- **Pan** — Space + tortish yoki o'rta tugma
- **Zoom** — g'ildirak, `⌘+` / `⌘−` / `⌘0`, control bar
- **Markazga qaytarish** — Ko'rinish menyusi

### Saqlash
- **Avtosaqlash** — har 1.5 s da `localStorage` (`atelier-os-sahna`)
- **Tiklash** — sahifa yangilanganda oxirgi holat qaytadi
- **Loyiha saqlash** — `loyihaSaqlash` callback orqali profil moduliga
- **Eksport:** PNG · SVG · JSON

### Klaviatura buyruqlari

`?` tugmasi — to'liq yorliqlar oynasi (qidiruv bilan).

**Fayl**

| Yorliq | Amal |
|---|---|
| `⌘S` / `Ctrl+S` | Loyihani saqlash |
| `⌘N` | Yangi loyiha |
| `⇧⌘E` | PNG eksport |
| `⌘E` | SVG eksport |
| `⌘J` | JSON loyiha |

**Tahrir**

| Yorliq | Amal |
|---|---|
| `⌘Z` | Orqaga qaytarish |
| `⇧⌘Z` yoki `⌘Y` | Qayta bajarish |
| `⌘D` | Nusxa olish |
| `⌘A` | Barchasini tanlash |
| `Delete` | O'chirish (nuqta yoki obyekt) |
| `Esc` | Tanlovni bekor qilish |

**Obyekt**

| Yorliq | Amal |
|---|---|
| `⌘Enter` | Konturni yopish |
| `⇧⌘H` | Gorizontal akslantirish |
| `⌘]` | Qatlamni oldinga |
| `⌘[` | Qatlamni orqaga |
| `⇧⌘N` | Notch almashtirish |

**Asboblar**

| Yorliq | Asbob |
|---|---|
| `V` | Tanlash |
| `P` | Qalam (Bezier) |
| `C` | Egri nuqta |
| `R` | To'rtburchak |
| `O` | Ellips |
| `D` | Erkin eskiz |
| `N` | Notch |
| `M` | O'lchov |
| `E` | O'chirg'ich |

**Ko'rinish va navigatsiya**

| Yorliq | Amal |
|---|---|
| `⇧⌘S` | Chok paylayi |
| `⇧⌘G` | Ip yo'nalishi |
| `⇧⌘K` | Setka |
| `+` / `−` | Zoom |
| `⌘0` yoki `0` | 100% |
| `⇧⌘0` | Markazga qaytarish |
| `Space` + tortish | Pan |
| `←↑→↓` | 1 mm surish |
| `Shift` + strelka | 10 mm surish |
| `?` | Yorliqlar oynasi |

> **Mac'da** `⌘` — Command, **Windows/Linux'da** `Ctrl`.
> Yorliqlar Mac/Windows ni avtomatik aniqlaydi.

## Public API

```ts
import { Studio, useStudioStore, MATO_PALITRASI } from "@/studio";
```

Studio ichidagi fayllarni tashqaridan to'g'ridan-to'g'ri import qilmang —
faqat `index.ts` orqali.
