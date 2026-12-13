# ATELIER.OS — Design Side Handoff

What the factory side needs from the design side, what we give them, and the exact request format for posting finished designs to our server.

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

Format: **AAMA/ASTM DXF** if your software can export it, otherwise plain **DXF (R12)** is fine.

- **One file per marker** — the layout of all pieces on the fabric roll for a given size ratio. Send several `cut` parts if a design has several markers.
- If your plotter software takes **HPGL/PLT**, you may send that instead of, or in addition to, the DXF.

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

| Field | Type | Meaning |
|---|---|---|
| `designCode` | string | Unique design code; letters, digits and `. _ -` only |
| `name` | string | Design name |
| `version` | integer ≥ 1 | Version number — bump on every change |
| `designer` | string | Person responsible on your side |
| `garmentType` | string | `tshirt` \| `shirt` \| `jacket` |
| `sizes` | object | Pieces per size (XS…XXL); all six keys, at least one above zero |
| `fabric.type` | string | Fabric construction (e.g. "Oxford cotton") |
| `fabric.colorName` / `colorHex` | string | Fabric colour; hex in `#RRGGBB` form |
| `fabric.widthCm` | number | Fabric roll width (cm) |
| `consumption.metersPerUnit` | number | Fabric per piece (m) |
| `consumption.wastePercent` | number | Expected waste (%) |
| `marker.ratio` | string | Size ratio of the marker (e.g. `1:2:3:1:1`) |
| `marker.lengthMeters` | number | Marker length (m) |
| `notes` | string | Seam allowance, notch locations, etc. (optional) |
| `files.preview` / `files.cut` / `files.source` | string | Exact file names sent with the job |

Unknown fields are rejected, so send the job sheet exactly in this shape.

### 1.4 Source file — OPTIONAL

The original **.cdr**, **.ai**, **.eps** or **.psd**. We keep it, but we cannot open `.cdr` or `.ai` in the browser, so it is never what the workers see.

---

## 2. What we give you

1. **An upload address** — `POST https://54-206-19-175.sslip.io/api/v1/jobs`
   (this address will change if the site moves to its own domain; we will tell you).
2. **An API key** — sent in the `X-API-Key` header with every request. We will send it separately.
3. **The request format** below.
4. **The API specification** — `docs/openapi.yaml` (OpenAPI 3.1). It lists every rule the server enforces and can be imported into Postman or a code generator.

### Exact request format

`POST /api/v1/jobs` · `multipart/form-data` · header `X-API-Key: <key>`

| Part | Required | Content |
|---|---|---|
| `job` | yes | job sheet, JSON file (`job.json`) |
| `preview` | **yes** | PDF (or SVG) — the inspected drawing |
| `cut` | **yes** | DXF or PLT — one per marker (repeat the part for more markers) |
| `source` | no | `.cdr` / `.ai` / `.eps` / `.psd` |
| `thumbnail` | no | PNG |

```bash
curl -X POST https://54-206-19-175.sslip.io/api/v1/jobs \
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
  "qabul": "2026-01-12T09:41:00.000+00:00",
  "files": [
    { "nom": "job.json", "tur": "job", "hajm": 612 },
    { "nom": "design.pdf", "tur": "preview", "hajm": 284120 },
    { "nom": "marker.dxf", "tur": "cut", "hajm": 96400 }
  ],
  "ogohlantirish": []
}
```

- `holat` is the job's state: `yangi` (new), `tayyor` (ready to produce), `rad` (rejected), `kesishda` (cutting), `bajarildi` (done).
- `ogohlantirish` lists warnings, for example a file name that does not match the job sheet. An empty list means everything matched.

### Errors

| Status | Meaning |
|---|---|
| `401` | Missing or wrong API key |
| `422` | Missing `preview` or `cut`, bad job sheet, wrong file extension, or file content that does not match its extension |
| `413` | A file is over the limit (50 MB per file) |
| `429` | Too many requests — wait a minute and try again |
| `507` | The server has no room for more files — tell us, and retry later |

The error body is `{"error": "<reason>"}`.

### Sending the same design twice

If the same `designCode` and `version` is sent again, the server does not create a second job. It answers `200` with the existing job and a warning in `ogohlantirish`. This makes retries after a network timeout safe. To send a changed design, raise `version`.

---

## 3. What happens on our side

| Step | Where |
|---|---|
| The job appears in the Workspace with its preview | Workspace → "Dizayn topshiriqlari" |
| A worker inspects the drawing and marks it ready, or rejects it with a reason | Workspace |
| A ready job becomes a production batch | Workspace → Yangi column |
| A cut file is queued for the plotter | Workspace → "Plotter navbati" |

## 4. Two points to be clear about

1. **The preview and the cut file are both required.** The preview is what workers inspect; the cut file is what the plotter cuts. A drawing alone cannot be cut accurately, **so we cannot generate the cut file from the PDF**.
2. **The cut format may change.** We do not have the plotter yet, and DXF is the safest thing to send now. When the machine is chosen, we may need a different format or an extra export.
