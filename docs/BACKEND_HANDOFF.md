# TexFlow CAD — Backend Handoff

## Goal
This document is for backend engineers who need to review and implement the server side for the current **Phase 1** frontend.

Phase 1 only covers:
1. **3D Studio / CAD**
2. **Academy / EdTech**

Workshop / QC / Warehouse flows should be treated as later-phase APIs.

---

## Frontend summary

The frontend is already wired to a mock service layer in:

- `src/services/api.ts`

That file defines the current API contract the UI expects.

---

## Phase 1 required endpoints

## 1) POST `/api/ml/calculate`
Used by Studio to calculate fabric usage, waste and cost when garment type / size matrix changes.

### Request body
```json
{
  "garment": "futbolka",
  "sizes": {
    "S": 40,
    "M": 80,
    "L": 90,
    "XL": 50,
    "XXL": 20
  },
  "complexity": 0.35
}
```

### Response body
```json
{
  "units": 280,
  "meters": 392.4,
  "wastePct": 7.3,
  "fabricCost": 15107400,
  "laborCost": 1176000,
  "totalCost": 16283400,
  "perUnit": 58155,
  "ok": true,
  "trace": "marker: 5/5 razmer · komplekt: 392.4 m · norma 8%"
}
```

### Notes
- `garment` should currently support: `futbolka | koylak | ton`
- `complexity` is derived from how rich the sketch/CAD activity is in the frontend
- Response must be fast enough for near-real-time UI updates

---

## 2) POST `/api/edtech/evaluate`
Used by Academy simulator to score optimization settings and return AI advice.

### Request body
```json
{
  "width": 150,
  "density": 0.86,
  "extra": 3
}
```

### Response body
```json
{
  "wastePct": 7.8,
  "pass": true,
  "advice": [
    {
      "tone": "ok",
      "text": "Marker norma ichida — optimallashtirish shart emas."
    }
  ],
  "xp": 60
}
```

### Notes
- `pass = wastePct < 8`
- `xp` is immediately applied to frontend XP state
- `advice` items are displayed as green/yellow cards in UI

---

## Later-phase endpoints already reserved
These are present in mock frontend contracts, but **not required for immediate Phase 1 backend delivery**:

- `POST /api/batches`
- `PATCH /api/batches/:id`
- `POST /api/qc/defects`
- `POST /api/warehouse/export`

These can stay mocked until Phase 2.

---

## Expected domain models

## Garment key
```ts
type GarmentKey = "futbolka" | "koylak" | "ton";
```

## Size map
```ts
type SizeMap = {
  S: number;
  M: number;
  L: number;
  XL: number;
  XXL: number;
};
```

## ML result
```ts
interface MlResult {
  units: number;
  meters: number;
  wastePct: number;
  fabricCost: number;
  laborCost: number;
  totalCost: number;
  perUnit: number;
  ok: boolean;
  trace: string;
}
```

## Academy evaluation result
```ts
interface EvalResult {
  wastePct: number;
  pass: boolean;
  advice: { tone: "ok" | "warn"; text: string }[];
  xp: number;
}
```

---

## Backend implementation priority

### Priority A — deliver first
1. `POST /api/ml/calculate`
2. `POST /api/edtech/evaluate`

### Priority B — after frontend integration starts
3. auth/session if needed
4. persistent user XP / module progress
5. save CAD projects / design drafts

### Priority C — phase 2
6. workshop batches
7. QC logs
8. warehouse / export

---

## Nice-to-have future API work
For the CAD studio, the frontend will likely need these later:

- `POST /api/projects` — create new CAD project
- `GET /api/projects/:id` — load saved CAD draft
- `PATCH /api/projects/:id` — autosave anchors, seam allowance, grainline, artwork layers
- `POST /api/projects/:id/vectorize` — sketch/image -> vector contour service
- `POST /api/projects/:id/render` — high quality render preview

Suggested future project payload:
```json
{
  "name": "FW Hoodie v3",
  "garment": "futbolka",
  "pattern": {
    "pieces": [],
    "seamAllowance": 10,
    "grainlines": []
  },
  "artwork": {
    "strokes": [],
    "images": []
  },
  "sizes": {
    "S": 40,
    "M": 80,
    "L": 90,
    "XL": 50,
    "XXL": 20
  }
}
```

---

## Frontend integration notes
- The frontend currently uses mocked latency to imitate network calls.
- Replace implementation inside `src/services/api.ts` with real fetch/axios calls.
- Keep response shapes stable to avoid UI refactors.
- Latency-sensitive endpoint is `ml/calculate`; target sub-500ms if possible.

---

## Recommended backend review checklist
- validate all numeric ranges
- return typed errors for invalid garment/size inputs
- define persistence strategy for academy progress
- decide whether CAD project autosave is session-based or user-based
- prepare CORS / auth policy for the frontend host

---

## Build / handoff status
Frontend production build passes successfully.
The UI is ready for backend team review and API replacement.
