# ATELIER.OS — Design Side Handoff

What we need from the design side, what we give them, and the exact
request format for posting finished designs to our server.

---

## 1. What we need — for each finished design

### 1.1 Preview file — REQUIRED

One **PDF** (preferred) or **SVG** of the design as it should be produced.

- This is the final version, **not a draft** — workers will inspect this one.
- A **PNG** of the same view is optional (used as a thumbnail).

### 1.2 Cut file — REQUIRED

A **DXF** with the pattern pieces at **exact size**, including:

- piece contours (cut lines),
- **notches**,
- **seam lines** (seam allowance).

Format: **AAMA/ASTM DXF** if their software can export it, otherwise plain
**DXF (R12)** is fine.

- **One file per marker** — meaning the layout of all pieces on the fabric
  roll for a given size ratio.
- If their plotter software takes **HPGL/PLT**, they should send that too.

### 1.3 Job sheet — REQUIRED

A small JSON file with the details of the job:

```json
{
  "designCode": "TX-2501",
  "name": "Oxford shirt",
  "version": 3,
  "designer": "Dilnoza",
  "garmentType": "shirt",
  "sizes": { "XS": 0, "S": 40, "M": 80, "L": 90, "XL": 50, "XXL": 20 },
  "fabric": { "type": "Oxford cotton", "colorName": "White", "colorHex": "#f1f5f9", "widthCm": 150 },
  "consumption": { "metersPerUnit": 1.85, "wastePercent": 7.4 },
  "marker": { "ratio": "1:2:3:1:1", "lengthMeters": 12.4 },
  "notes": "Seam allowance 10 mm; notches on armhole.",
  "files": { "preview": "design.pdf", "cut": "marker.dxf", "source": "design.cdr" }
}
```

Field notes:

| Field | Type | Meaning |
|---|---|---|
| `designCode` | string | Unique design code (e.g. `TX-2501`) |
| `name` | string | Design name |
| `version` | integer ≥ 1 | Version number — bump on every change |
| `designer` | string | Person responsible on their side |
| `garmentType` | string | `tshirt` \| `shirt` \| `jacket` |
| `sizes` | object | Pieces per size (XS…XXL) |
| `fabric.type` | string | Fabric construction (e.g. "Oxford cotton") |
| `fabric.colorName` / `colorHex` | string | Fabric colour |
| `fabric.widthCm` | number | Fabric roll width (cm) |
| `consumption.metersPerUnit` | number | Fabric per piece (m) |
| `consumption.wastePercent` | number | Expected waste (%) |
| `marker.ratio` | string | Size ratio of the marker (e.g. `1:2:3:1:1`) |
| `marker.lengthMeters` | number | Marker length (m) |
| `notes` | string | Seam allowance, notch locations, etc. |
| `files.preview` / `files.cut` / `files.source` | string | Exact file names sent with the job |

### 1.4 Source file — OPTIONAL

The original **.cdr**, **.ai**, **.eps** or **.psd**. We keep it, but we cannot
open `.cdr` or `.ai` in the browser, so it is never what the workers see.

---

## 2. Also ask them for

- [ ] **One real example of each file type** — a test design — so we can try
      the whole path end to end (preview + cut + job sheet + source).
- [ ] **Who to contact** when a file is wrong or a design changes.

---

## 3. What we give them

1. **An upload address on our server** — `POST /api/v1/jobs`
   (production: `https://atelier-os-api-production.up.railway.app/api/v1/jobs`).
2. **An API key** — sent in the `X-API-Key` header with every request.
3. **The exact request format** — below. Their system posts the job sheet and
   files there, and the job appears in the **Workspace**.

### Exact request format

`POST /api/v1/jobs` · `multipart/form-data` · header `X-API-Key: <key>`

| Part | Required | Content |
|---|---|---|
| `job` | yes | job sheet, JSON file (`job.json`) |
| `preview` | **yes** | PDF (or SVG) — the inspected drawing |
| `cut` | **yes** | DXF — one per marker (repeat the part for more markers; PLT allowed) |
| `source` | no | `.cdr` / `.ai` / `.eps` / `.psd` |
| `thumbnail` | no | PNG |

```bash
curl -X POST https://atelier-os-api-production.up.railway.app/api/v1/jobs \
  -H "X-API-Key: $ATELIER_API_KEY" \
  -F "job=@job.json;type=application/json" \
  -F "preview=@design.pdf;type=application/pdf" \
  -F "cut=@marker.dxf;type=application/dxf" \
  -F "cut=@marker-2.dxf;type=application/dxf" \
  -F "source=@design.cdr;type=application/octet-stream" \
  -F "thumbnail=@design.png;type=image/png"
```

Response `201`:

```json
{
  "id": "a1b2c3d4e5f6",
  "holat": "yangi",
  "qabul": "2026-01-12T09:41:00+00:00",
  "files": [
    { "nom": "job.json", "tur": "job", "hajm": 612 },
    { "nom": "design.pdf", "tur": "preview", "hajm": 284120 },
    { "nom": "marker.dxf", "tur": "cut", "hajm": 96400 }
  ],
  "ogohlantirish": []
}
```

Errors: `401` (bad API key) · `422` (missing `preview` or `cut`, bad job
sheet, wrong extension) · `413` (file too large — 50 MB per file).

Full spec: [`docs/openapi.yaml`](openapi.yaml) · service: [`api/README.md`](../api/README.md)

---

## 4. Two points to be clear about when you talk to them

1. **The preview and the cut file are both required.** The preview is what
   workers inspect; the cut file is what the plotter cuts. A drawing alone
   cannot be cut accurately, **so we cannot generate the cut file from the PDF**.
2. **The cut format may change.** We do not have the plotter yet, and DXF is
   the safest thing to ask for now. When the machine is chosen, we may need a
   different format or an extra export (HPGL/PLT today covers most plotters).

---

## 5. On our side (already implemented)

| Deliverable | Where |
|---|---|
| Upload API + API key | `api/` (FastAPI) — `POST /api/v1/jobs` |
| Workspace — jobs appear here | `src/modules/workspace/` |
| Studio export package | `src/studio/lib/cut.ts`, `jobSheet.ts` — preview PDF + cut DXF + job sheet + optional PLT/PNG/source |
| Preview generation | `src/studio/lib/export.ts` — PDF 1.7 / SVG |
| Cut generation | DXF R12 (layers `CUT`/`SEAM`/`NOTCH`/`TEXT`) + HPGL/PLT |

The studio's **Ish paketi (job package)** export produces exactly the files
above, named as the job sheet's `files` field declares.
