# ATELIER.OS — Backend Handoff (Python / Railway)

## Arxitektura

```
┌─────────────────────────────┐     HTTPS      ┌─────────────────────────────┐
│  FRONTEND (Vercel)          │ ─────────────→ │  BACKEND (Railway)          │
│  React + TypeScript + Vite  │                │  Python / FastAPI           │
│  atelier-os.vercel.app     │ ←───────────── │  atelier-os-api.up.railway.app │
└─────────────────────────────┘                └─────────────────────────────┘
```

### Sozlash

**Vercel** (Frontend):
```
Settings → Environment Variables → VITE_API_URL
Qiymat: https://atelier-os-api-production.up.railway.app
```

**Railway** (Backend):
```
CORS_ORIGINS=https://atelier-os.vercel.app
PORT=8000
```

---

## Zaruriy endpointlar

### 1. POST `/api/v1/ml/calculate`

**So'rov:**
```json
{
  "garmentType": "tshirt",
  "sizes": { "XS": 0, "S": 40, "M": 80, "L": 90, "XL": 50, "XXL": 20 },
  "pieceCount": 5,
  "complexity": 0.35
}
```

**Javob:**
```json
{
  "units": 280,
  "meters": 392.4,
  "wastePct": 7.3,
  "fabricCost": 15107400,
  "laborCost": 1176000,
  "totalCost": 16283400,
  "perUnit": 58155,
  "isWithinNorm": true,
  "trace": "bo'laklar: 5 · razmerlar: 5/6 · 392.4m · norma <8%"
}
```

**Maydonlar:**

| Maydon | Tip | Tavsif |
|---|---|---|
| `garmentType` | `tshirt \| shirt \| jacket` | Kiyim turi |
| `sizes` | `Record<SizeKey, number>` | Har bir razmer uchun dona |
| `pieceCount` | `number` | Lekalo bo'laklari soni |
| `complexity` | `0..1` | Lekalo murakkabligi |

| Javob maydoni | Tip | Tavsif |
|---|---|---|
| `units` | `number` | Jami dona |
| `meters` | `number` | Mato sarfi (metr) |
| `wastePct` | `number` | Chiqindi foizi |
| `fabricCost` | `number` | Mato xarajati (so'm) |
| `laborCost` | `number` | Mehnat xarajati (so'm) |
| `totalCost` | `number` | Umumiy xarajat (so'm) |
| `perUnit` | `number` | Dona tannarxi (so'm) |
| `isWithinNorm` | `boolean` | Chiqindi < 8%? |
| `trace` | `string` | ML model izohi |

---

### 2. POST `/api/v1/academy/evaluate`

**So'rov:**
```json
{
  "rollWidth": 150,
  "markerDensity": 0.86,
  "extraTolerance": 3
}
```

**Javob:**
```json
{
  "wastePct": 7.8,
  "pass": true,
  "advice": [
    { "tone": "ok", "text": "Marker norma ichida — qo'shimcha optimallashtirish talab etilmaydi." }
  ],
  "xpEarned": 60
}
```

**Maydonlar:**

| Maydon | Tip | Tavsif |
|---|---|---|
| `rollWidth` | `number` | Rulon eni (sm), 90–180 |
| `markerDensity` | `number` | Lekalo zichligi, 0.6–0.98 |
| `extraTolerance` | `number` | Qo'shimcha tolerans (%), 0–12 |

| Javob maydoni | Tip | Tavsif |
|---|---|---|
| `wastePct` | `number` | Hisoblangan chiqindi |
| `pass` | `boolean` | Chiqindi < 8%? |
| `advice` | `Array<{tone, text}>` | AI maslahatlari |
| `xpEarned` | `number` | XP mukofoti (15 yoki 60) |

---

## FastAPI misol kodi

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Literal

app = FastAPI(title="ATELIER.OS API")

# CORS — Vercel frontend dan so'rovlarga ruxsat
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://atelier-os.vercel.app", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Modellar ───

class SizeMap(BaseModel):
    XS: int = 0
    S: int = 0
    M: int = 0
    L: int = 0
    XL: int = 0
    XXL: int = 0

class CalcRequest(BaseModel):
    garmentType: Literal["tshirt", "shirt", "jacket"]
    sizes: SizeMap
    pieceCount: int
    complexity: float  # 0..1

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
    rollWidth: float
    markerDensity: float
    extraTolerance: float

class Advice(BaseModel):
    tone: Literal["ok", "warn"]
    text: str

class SimResult(BaseModel):
    wastePct: float
    pass_: bool = Field(alias="pass")
    advice: list[Advice]
    xpEarned: int

# ─── Endpointlar ───

@app.post("/api/v1/ml/calculate", response_model=CalcResult)
async def calculate(req: CalcRequest):
    # ... hisoblash logikasi ...
    ...

@app.post("/api/v1/academy/evaluate", response_model=SimResult)
async def evaluate(req: SimRequest):
    # ... AI baholash logikasi ...
    ...

@app.get("/health")
async def health():
    return {"status": "ok", "service": "atelier-os-api"}
```

---

## Keyingi iteratsiyada (Phase 2)

| Endpoint | Vazifasi |
|---|---|
| `POST /api/v1/projects` | Yangi loyiha yaratish |
| `GET /api/v1/projects` | Loyihalar ro'yxati |
| `PATCH /api/v1/projects/:id` | Loyihani yangilash |
| `POST /api/v1/batches` | Yangi partiya (QR kod) |
| `PATCH /api/v1/batches/:id` | Sex bosqichini yangilash |
| `POST /api/v1/qc/defects` | Brak yozish |
| `POST /api/v1/warehouse/export` | Eksport qilish |

---

## Railway deploy

```bash
# 1. Railway CLI o'rnatish
npm i -g @railway/cli

# 2. Loyihani ulash
railway login
railway init

# 3. Deploy
railway up

# 4. Environment variables
railway variables set CORS_ORIGINS=https://atelier-os.vercel.app
railway variables set DATABASE_URL=...
```

Yoki Railway dashboard orqali GitHub repo ulash mumkin.

---

## Vercel deploy

```bash
# 1. GitHub repo ni Vercel ga ulash
# Vercel Dashboard → Add New → Project → GitHub repo tanlash

# 2. Environment Variables
VITE_API_URL=https://atelier-os-api-production.up.railway.app

# 3. Deploy — avtomatik (git push da)
```

---

## Muhim eslatmalar

- **CORS:** Railway backend Vercel domenidan so'rov qabul qilishi shart
- **Timeout:** Frontend 15 soniya timeout qo'ygan
- **Fallback:** Backend ishlamasa, frontend mock ga avtomatik qaytadi
- **Xato formati:** FastAPI standart `{"detail": "..."}` qo'llanadi
- **Rate limit:** Hozircha kerak emas (keyingi iteratsiyada)
