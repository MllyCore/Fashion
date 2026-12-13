# ATELIER.OS — Integratsiya hisoboti

**Hujjat versiyasi:** 1.0
**Sana:** 2026
**Kim uchun:** tashqi backend / integratsiya jamoasi
**Holat:** frontend tayyor, backend mock rejimda ishlaydi

---

## 1. Qisqa mazmun

ATELIER.OS — kiyim dizayni va ishlab chiqarishga mo'ljallangan web platforma.
Hozirgi bosqichda **5 ta mustaqil modul** mavjud: AI Studio (asosiy), Akademiya,
Profil, Boshqaruv va Dizayn tizimi.

Ushbu hujjat tashqi jamoa quyidagilarni qilishi uchun yozilgan:

1. Backend API ni yozish (Python / FastAPI)
2. Frontend bilan xavfsiz bog'lash
3. Modullarni o'z papkalarida rivojlantirish
4. Dizayn tokenlarini saqlab qolish

**Muhim:** frontend hozir ham to'liq ishlaydi. `VITE_API_URL` bo'sh bo'lsa,
barcha API chaqiruvlar **mock** javob bilan qaytadi. Backend tayyor bo'lgach,
faqat bitta environment o'zgaruvchisi qo'shiladi — kod o'zgarmaydi.

---

## 2. Tizim arxitekturasi

```
┌──────────────────────────────┐        HTTPS        ┌──────────────────────────────┐
│  FRONTEND                    │ ──────────────────► │  BACKEND                     │
│  React 19 + TypeScript       │                     │  Python / FastAPI            │
│  Vite 7 · Tailwind 4         │ ◄────────────────── │  PostgreSQL (tavsiya)        │
│  Three.js · Zustand          │      JSON           │  ML model (matn hisobi)      │
│                              │                     │                              │
│  Vercel                      │                     │  Railway                     │
│  atelier-os.vercel.app       │                     │  atelier-os-api.up.railway.app│
└──────────────────────────────┘                     └──────────────────────────────┘
```

### Ma'lumot oqimi

```
Foydalanuvchi harakati
        ↓
Sahifa komponenti (masalan, Studio.tsx)
        ↓
Zustand store (studio/store.ts)   ←── yagona haqiqat manbai
        ↓                    ↘
Canvas render (lib/draw.ts)      shared/api.ts ──► backend ──► javob ──► UI
        ↓
3D tekstura (Three.js)
```

Frontend backendga **faqat** `src/shared/api.ts` orqali murojaat qiladi.
Boshqa fayllarda `fetch` yoki `axios` ishlatilmaydi.

---

## 3. Texnologiyalar

| Qatlam | Texnologiya | Versiya |
|---|---|---|
| UI framework | React | 19.2 |
| Til | TypeScript (strict) | 5.9 |
| Build | Vite | 7.3 |
| Stillar | Tailwind CSS | 4.1 |
| 3D | Three.js | 0.187 |
| Holat | Zustand | 5.1 |
| Ikonkalar | SVG (inline) | — |
| CI | GitHub Actions | — |
| Deploy | Vercel (frontend) · Railway (backend) | — |

Rasmlar va mato teksturasi `src/assets/` da, build vaqtida inline qilinadi.
Production build — **bitta `dist/index.html`** (≈2.4 MB, gzip ≈1.3 MB).

---

## 4. Modullar va egalik

| # | Modul | Papka | Kirish fayli | Egasi | Holat |
|---|---|---|---|---|---|
| 1 | **AI Studio** | `src/studio/` | `index.ts` | Core Studio | ✅ faol |
| 2 | Akademiya | `src/modules/academy/` | `Academy.tsx` | Ta'lim jamoasi | ✅ faol |
| 3 | Profil | `src/modules/profile/` | `Profile.tsx` | Backend jamoasi | ✅ faol |
| 4 | Boshqaruv | `src/modules/dashboard/` | `Dashboard.tsx` | Analytics | ✅ faol |
| 5 | Dizayn tizimi | `src/modules/design-system/` | `Library.tsx` | Design Systems | ✅ faol |

Reestr: `src/modules/registry.ts` — har bir modulning egasi, papkasi, API si.

### Umumiy qatlam (o'zgartirish kelishiladi)

| Papka | Mazmun |
|---|---|
| `src/shared/` | UI kit, tiplar, API qatlami, tokenlar, toast |
| `src/app/` | Qobiq: navigatsiya, sahifalar almashinuvi |

---

## 5. API shartnomasi

Barcha endpointlar prefiksi: **`/api/v1`**
Content-Type: **`application/json`**
Autentifikatsiya: Phase 1 da **yo'q** (Phase 2 da JWT qo'shiladi)

### 5.1 `POST /api/v1/ml/calculate`

Mato sarfi, chiqindi va tannarxni hisoblash. Studio har razmer / mato
o'zgarishida chaqiradi (400 ms debounce).

**So'rov**

```json
{
  "garmentType": "shirt",
  "sizes": { "XS": 0, "S": 40, "M": 80, "L": 90, "XL": 50, "XXL": 20 },
  "pieceCount": 7,
  "complexity": 0.35
}
```

| Maydon | Tip | Chegara | Izoh |
|---|---|---|---|
| `garmentType` | `"tshirt" \| "shirt" \| "jacket"` | — | Kiyim turi |
| `sizes` | `Record<SizeKey, number>` | har biri 0–9999 | Razmer matritsasi |
| `pieceCount` | `number` | ≥ 0 | Lekalo bo'laklari soni |
| `complexity` | `number` | 0.0–1.0 | Eskiz murakkabligi |

**Javob `200`**

```json
{
  "units": 280,
  "meters": 392.4,
  "wastePct": 7.3,
  "fabricCost": 16166880,
  "laborCost": 1568000,
  "totalCost": 17734880,
  "perUnit": 63339,
  "isWithinNorm": true,
  "trace": "bo'laklar: 7 · razmerlar: 5/6 · 392.4m · norma <8%"
}
```

| Maydon | Tip | Izoh |
|---|---|---|
| `units` | `number` | Jami dona |
| `meters` | `number` | Mato sarfi (metr, 0.1 aniqlik) |
| `wastePct` | `number` | Chiqindi foizi |
| `fabricCost` | `number` | Mato xarajati (so'm) |
| `laborCost` | `number` | Mehnat xarajati (so'm) |
| `totalCost` | `number` | Umumiy tannarx (so'm) |
| `perUnit` | `number` | Bir dona tannarxi (so'm) |
| `isWithinNorm` | `boolean` | `wastePct < 8` |
| `trace` | `string` | Hisob izohi (UI da ko'rsatiladi) |

**Xatti-harakat:** frontend 15 s timeout qo'yadi. Backend javob bermasa yoki
xato qaytarsa — **mock natija** ishlatiladi, UI uzilmaydi.

---

### 5.2 `POST /api/v1/academy/evaluate`

Simulyator natijasini AI Agent orqali baholash.

**So'rov**

```json
{ "rollWidth": 150, "markerDensity": 0.88, "extraTolerance": 2 }
```

| Maydon | Tip | Chegara |
|---|---|---|
| `rollWidth` | `number` | 90–180 (sm) |
| `markerDensity` | `number` | 0.60–0.98 |
| `extraTolerance` | `number` | 0–12 (%) |

**Javob `200`**

```json
{
  "wastePct": 7.8,
  "pass": true,
  "advice": [
    { "tone": "ok", "text": "Marker norma ichida — optimallashtirish talab etilmaydi." }
  ],
  "xpEarned": 60
}
```

| Maydon | Tip | Izoh |
|---|---|---|
| `wastePct` | `number` | Hisoblangan chiqindi |
| `pass` | `boolean` | `wastePct < 8` |
| `advice[]` | `{ tone: "ok"\|"warn", text: string }` | AI maslahatlari |
| `xpEarned` | `number` | 15 yoki 60 |

---

### 5.3 Phase 2 uchun rejalashtirilgan endpointlar

| Metod | Endpoint | Vazifa |
|---|---|---|
| `POST` | `/api/v1/projects` | Loyihani serverga saqlash |
| `GET` | `/api/v1/projects` | Foydalanuvchi loyihalari |
| `PATCH` | `/api/v1/projects/:id` | Loyihani yangilash |
| `POST` | `/api/v1/projects/:id/vectorize` | Rasm → vektor kontur (ML) |
| `GET` | `/api/v1/me` | Joriy foydalanuvchi |
| `PATCH` | `/api/v1/me` | Profilni yangilash |
| `POST` | `/api/v1/me/avatar` | Avatar yuklash |
| `POST` | `/api/v1/auth/login` | JWT olish |
| `POST` | `/api/v1/auth/refresh` | Tokenni yangilash |
| `GET` | `/api/v1/stats` | Dashboard KPI |

To'liq spetsifikatsiya: [`openapi.yaml`](openapi.yaml)

---

### 5.4 Xato formati

FastAPI standart formati qabul qilinadi:

```json
{ "detail": "Invalid garmentType" }
```

Validatsiya xatosi (Pydantic 422):

```json
{
  "detail": [
    { "loc": ["body", "sizes", "M"], "msg": "ensure this value is greater than or equal to 0", "type": "value_error.number.not_ge" }
  ]
}
```

Frontend `detail` massiv bo'lsa `msg` larni birlashtiradi va toast da ko'rsatadi.

---

### 5.5 CORS

Backend Vercel domenidan so'rov qabul qilishi shart:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://atelier-os.vercel.app",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
```

> Vercel preview URL lari har deploy da o'zgaradi. Agar kerak bo'lsa
> `allow_origin_regex=r"https://.*\.vercel\.app"` ishlatish mumkin.

---

## 6. Ma'lumot modellari

Barcha tiplar: `src/shared/types.ts`. Backend Pydantic modellari shularga
**aynan** mos bo'lishi kerak.

### 6.1 Kiyim

```ts
type GarmentType = "tshirt" | "shirt" | "jacket";
type SizeKey = "XS" | "S" | "M" | "L" | "XL" | "XXL";
type SizeMap = Record<SizeKey, number>;
```

Kiyim konstantalari (`fabricBase`, `wasteBase`, `laborCost`, `fabricPrice`)
frontendda ham, backendda ham ishlatiladi. Yagona manba — backend bo'lishi
tavsiya etiladi (`GET /api/v1/garments`).

### 6.2 Lekalo bo'lagi (`PatternPiece`)

```ts
interface PatternPiece {
  id: string;
  label: string;
  anchors: AnchorPoint[];
  closed: boolean;
  fill: string;          // CSS rang, faqat vizual
  ox: number; oy: number; // canvas o'rni, mm
  rotation: number;       // gradus
  seamAllowance: number;  // mm
  grainAngle: number;     // gradus
  mirror?: boolean;
  hidden?: boolean;
}

interface AnchorPoint {
  id: string;
  x: number; y: number;
  cpIn?: { x: number; y: number };   // Bezier kirish
  cpOut?: { x: number; y: number };  // Bezier chiqish
  notch?: boolean;
  seamMark?: boolean;
}
```

> Koordinata tizimi: **1 birlik = 1 mm**. Artboard 1800 × 1100 mm.

### 6.3 Erkin chiziq (`FreeStroke`)

```ts
interface FreeStroke {
  id: string;
  color: string;
  width: number;
  opacity: number;
  points: { x: number; y: number }[];
}
```

### 6.4 Akademiya moduli (`CourseModule`)

```ts
interface CourseModule {
  id: string;
  title: string;      // inglizcha
  titleUz: string;    // o'zbekcha
  durationMin: number;
  xpReward: number;
  content: string[];  // 3 bo'lim nazariya
  quiz: { question: string; options: string[]; correctIndex: number };
}
```

### 6.5 Loyiha (Phase 2)

```ts
interface SaqlanganLoyiha {
  id: string;
  nom: string;
  kiyimTuri: string;
  matoRangNomi: string;
  matoRangHex: string;
  jami: number;
  bo_laklarSoni: number;
  yaratilgan: number;
}
```

---

## 7. Frontend integratsiya nuqtalari

### 7.1 Environment o'zgaruvchisi

```env
# Vercel → Settings → Environment Variables
VITE_API_URL=https://atelier-os-api-production.up.railway.app
```

- **Bo'sh** → mock rejim (backend shart emas)
- **To'ldirilgan** → real API
- **Build vaqtida** o'qiladi → o'zgartirgach **Redeploy** kerak

### 7.2 API qatlami

`src/shared/api.ts` — yagona kirish nuqtasi:

```ts
export async function calculate(req: CalcRequest): Promise<CalcResult>
export async function evaluate(req: SimRequest): Promise<SimResult>
export const isBackendConnected(): boolean
export const generateProjectCode(): string
```

Yangi endpoint qo'shish tartibi:

```ts
export async function getProjects(): Promise<SaqlanganLoyiha[]> {
  if (!SERVER_URL) return MOCK_PROJECTS;
  const javob = await fetchWithTimeout(`${SERVER_URL}/api/v1/projects`, { method: "GET" });
  if (!javob.ok) await apiXatolik(javob);
  return javob.json();
}
```

### 7.3 Holat (Zustand)

| Store | Fayl | Mazmun |
|---|---|---|
| `useStudioStore` | `studio/store.ts` | Lekalo, razmer, mato, hisob |
| `useAcademyStore` | `modules/academy/store.ts` | XP, tugallangan modullar (localStorage) |
| `useProfilStore` | `modules/profile/store.ts` | Profil, loyihalar, sozlamalar (localStorage) |
| `useUIStore` | `shared/uiStore.ts` | Toast, sahifa |

**Muhim:** Studio `modules/` ga bevosita bog'lanmaydi. Loyihani saqlash
`loyihaSaqlash` callback propi orqali `app/App.tsx` da ulanadi.

### 7.4 localStorage kalitlari

| Kalit | Mazmun | Versiya |
|---|---|---|
| `atelier-os-sahna` | Joriy sahna (autosave, 1.5 s) | `versiya: 1` |
| `atelier-os-profil` | Profil, loyihalar, sozlamalar | — |
| `atelier-os-akademiya` | XP, tugallangan modullar | — |

**Integratsiya nuqtasi:** `atelier-os-sahna` serverga ko'chirilsa —
`PATCH /api/v1/projects/:id` chaqiruvi `lib/` da qo'shiladi.

---

## 8. Dizayn tokenlari (UI mosligi uchun)

Barcha tokenlar: `src/app/styles.css`, hujjat: `src/shared/tokens.ts`.

### Ranglar

| Token | Qiymat | Qo'llanish |
|---|---|---|
| `ink` | `#14161a` | Asosiy matn, sarlavha |
| `graphite` | `#3d4148` | Ikkilamchi matn |
| `mute` | `#6b7076` | Yoritqich matn |
| `faint` | `#9a9ea3` | Uchinchi matn |
| `accent` | `#0f4c5c` | Asosiy aksent, tugma |
| `accent-bright` | `#6ed0e0` | Qorong'i paneldagi aksent |
| `gold` | `#b45309` | AI, XP, premium |
| `paper` | `#faf9f7` | Sahifa foni |
| `surface` | `#f5f3ef` | Panellar |
| `line` | `#e9e6e0` | Hoshiya |
| `ok` / `warn` / `danger` | `#15803d` / `#b45309` / `#b3261e` | Holat |

### Studio (CAD) tokenlari

| Token | Qiymat |
|---|---|
| `cad-bg` | `#14161b` |
| `cad-panel` | `#191c22` |
| `cad-surface` | `#1e2229` |
| `cad-raised` | `#242830` |
| `cad-line` | `#2b3038` |
| `cad-text` | `#d8dbe0` |
| `board` (artboard) | `#f8f7f4` |

### Tipografiya

- **Sarlavha:** Inter Tight, tracking `-0.03em`
- **Matn:** Inter 12–15px, qator `1.5–1.65`
- **Raqamlar:** IBM Plex Mono, `.idx` + `.tnum` (tabular-nums majburiy)
- **Radius:** karta `rounded-2xl`, tugma `rounded-full`, input `rounded-lg`
- **Touch target:** min `44×44px` (planshet uchun)

---

## 9. Klaviatura buyruqlari (parity uchun)

Agar tashqi jamoa Studio'ga asbob qo'shsa — shu jadvalga rioya qilsin.
Reestr: `src/studio/lib/shortcuts.ts`.

| Kategoriya | Yorliq | Amal |
|---|---|---|
| Fayl | `⌘S` / `⌘N` / `⌘E` / `⇧⌘E` / `⌘J` | Saqlash / Yangi / SVG / PNG / JSON |
| Tahrir | `⌘Z` / `⇧⌘Z` yoki `⌘Y` | Undo / Redo |
| Tahrir | `⌘D` / `Del` / `⌘A` / `Esc` | Nusxa / O'chirish / Hammasi / Bekor |
| Obyekt | `⌘]` / `⌘[` / `⌘Enter` / `⇧⌘H` | Tartib / Yopish / Akslantirish |
| Asbob | `V P C R O D N M E` | 9 asbob |
| Ko'rinish | `⇧⌘S` / `⇧⌘G` / `⇧⌘K` | Chok / Ip / Setka |
| Navigatsiya | `+ − 0`, `Space`, strelkalar, `?` | Zoom / Pan / Nudge / Yorliqlar |

> Mac'da `⌘` = Command, Windows/Linux'da `Ctrl`. Kod ikkalasini qabul qiladi.

---

## 10. Deploy

### 10.1 Frontend — Vercel

```
1. vercel.com → Add New → Project
2. GitHub: MllyCore/Fashion
3. Framework: Vite (avtomatik)
4. Build: npm run build · Output: dist
5. Environment: VITE_API_URL = <railway-url>
6. Deploy
```

`vercel.json`: SPA rewrite, security headers, `npm install`.

### 10.2 Backend — Railway

```bash
# Procfile
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

Environment:

| O'zgaruvchi | Qiymat |
|---|---|
| `CORS_ORIGINS` | `https://atelier-os.vercel.app` |
| `PORT` | Railway beradi |
| `DATABASE_URL` | PostgreSQL (Phase 2) |

Batafsil: [`DEPLOY.md`](DEPLOY.md)

---

## 11. Sifat nazorati va CI

Har push va PR da GitHub Actions ishlaydi (`.github/workflows/ci.yml`):

| Qadam | Buyruq | Tekshiradi |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | Tip xatolari |
| Three.js | `node scripts/check-three.mjs` | Readonly property crash |
| Klaviatura | `npx vite-node scripts/test-shortcuts.mjs` | 17 kombinatsiya |
| Build | `npm run build` | Production build |

Lokal:

```bash
npm run check   # uchtasi birgalikda
```

**Qoida:** CI yashil bo'lmasa PR merge qilinmaydi.

---

## 12. Integratsiya qabul mezonlari

Tashqi jamoa quyidagilarni bajargani tasdiqlangach integratsiya yakunlangan
hisoblanadi:

### Backend

- [ ] `POST /api/v1/ml/calculate` — 5.1 dagi javob `200`
- [ ] `POST /api/v1/academy/evaluate` — 5.2 dagi javob `200`
- [ ] Xato formati `{ "detail": ... }` (5.4)
- [ ] CORS — Vercel domenidan so'rov o'tadi
- [ ] `GET /health` → `{"status":"ok"}`
- [ ] Javob vaqti: `ml/calculate` < 500 ms (tavsiya)

### Frontend

- [ ] `VITE_API_URL` Vercel'da o'rnatilgan
- [ ] Redeploy qilingan
- [ ] Footer'da "**Backend**" ko'rinadi (Mock emas)
- [ ] Network tab: `POST /api/v1/*` → `200`
- [ ] Build o'zgarmagan: `dist/index.html` mavjud

### Modul

- [ ] Faqat o'z papkasida o'zgarish
- [ ] `npx tsc --noEmit` — 0 xato
- [ ] `npm run build` — muvaffaqiyatli
- [ ] CI yashil
- [ ] Dizayn tokenlari buzilmagan
- [ ] Klaviatura yorliqlari saqlangan

---

## 13. Ma'lum cheklovlar (Phase 1)

| Cheklov | Sabab | Reja |
|---|---|---|
| Autentifikatsiya yo'q | Phase 1 scope | Phase 2: JWT |
| Loyihalar serverga saqlanmaydi | `localStorage` | `POST /projects` |
| ML model mock | Backend tayyor emas | Real model |
| Sertifikat PDF emas | UI nishon | PDF generatsiya |
| 3D — procedural, real fizika emas | Web cheklovi | CLO 3D ko'prigi |
| Mobil Studio cheklangan | Katta ekran kerak | "Faqat ko'rish" rejim |
| Ko'p tilli interfeys yo'q | Faqat o'zbekcha | i18n (uz / en / ru) |

---

## 14. O'zgarish siyosati

| Fayl | Qoida |
|---|---|
| `src/shared/types.ts` | Faqat **yangi** interfeys qo'shish |
| `src/shared/api.ts` | Faqat **yangi** funksiya qo'shish |
| `src/shared/ui.tsx` | Mavjud komponent proplari o'zgarmaydi |
| `src/modules/registry.ts` | Har kim o'z modul yozuvi |
| `src/app/App.tsx` | Yangi sahifa ulash (PR bilan) |
| `vercel.json`, `vite.config.ts`, `package.json` | Kelishilgan o'zgarish |

Batafsil: [`GIT_WORKFLOW.md`](GIT_WORKFLOW.md) · [`../CONTRIBUTING.md`](../CONTRIBUTING.md)

---

## 15. Aloqa

| Savol | Kimga |
|---|---|
| AI Studio, CAD, 3D | Core Studio jamoasi |
| API shartnomasi, tiplar | Core Studio + backend lead |
| Akademiya kontenti | Ta'lim jamoasi |
| Profil, autentifikatsiya | Backend jamoasi |
| Dizayn tokenlari, UI kit | Design Systems |
| Deploy, CI | Core Studio |

---

## Ilova A — FastAPI skelet

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Literal

app = FastAPI(title="ATELIER.OS API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://atelier-os.vercel.app", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class SizeMap(BaseModel):
    XS: int = Field(0, ge=0, le=9999)
    S: int = Field(0, ge=0, le=9999)
    M: int = Field(0, ge=0, le=9999)
    L: int = Field(0, ge=0, le=9999)
    XL: int = Field(0, ge=0, le=9999)
    XXL: int = Field(0, ge=0, le=9999)

class CalcRequest(BaseModel):
    garmentType: Literal["tshirt", "shirt", "jacket"]
    sizes: SizeMap
    pieceCount: int = Field(ge=0)
    complexity: float = Field(ge=0, le=1)

class CalcResult(BaseModel):
    units: int
    meters: float
    wastePct: float
    fabricCost: int
    laborCost: int
    totalCost: int
    perUnit: int
    isWithinNorm: bool
    trace: str

class SimRequest(BaseModel):
    rollWidth: float = Field(ge=90, le=180)
    markerDensity: float = Field(ge=0.6, le=0.98)
    extraTolerance: float = Field(ge=0, le=12)

class Advice(BaseModel):
    tone: Literal["ok", "warn"]
    text: str

class SimResult(BaseModel):
    wastePct: float
    pass_: bool = Field(alias="pass")
    advice: list[Advice]
    xpEarned: int

    class Config:
        populate_by_name = True

@app.post("/api/v1/ml/calculate", response_model=CalcResult)
async def calculate(req: CalcRequest) -> CalcResult:
    ...  # hisoblash logikasi

@app.post("/api/v1/academy/evaluate", response_model=SimResult)
async def evaluate(req: SimRequest) -> SimResult:
    ...  # AI Agent baholash

@app.get("/health")
async def health():
    return {"status": "ok", "service": "atelier-os-api"}
```

> **Diqqat:** `pass` Python'da kalit so'z. Pydantic'da `pass_` +
> `alias="pass"` ishlatiladi, aks holda 500 xato bo'ladi.

---

## Ilova B — Test buyruqlari

```bash
# Backend ishga tushgach

# 1. Health
curl https://<railway>/health

# 2. ML hisob
curl -X POST https://<railway>/api/v1/ml/calculate \
  -H "Content-Type: application/json" \
  -d '{"garmentType":"shirt","sizes":{"XS":0,"S":40,"M":80,"L":90,"XL":50,"XXL":20},"pieceCount":7,"complexity":0.35}'

# 3. Akademiya
curl -X POST https://<railway>/api/v1/academy/evaluate \
  -H "Content-Type: application/json" \
  -d '{"rollWidth":150,"markerDensity":0.88,"extraTolerance":2}'

# 4. CORS tekshiruvi
curl -i -X OPTIONS https://<railway>/api/v1/ml/calculate \
  -H "Origin: https://atelier-os.vercel.app" \
  -H "Access-Control-Request-Method: POST"
```

---

**Hujjat tugadi.**
Savollar bo'lsa issue oching yoki Core Studio jamoasiga murojaat qiling.
