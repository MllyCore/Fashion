# ATELIER.OS — Hujjatlar

Barcha texnik hujjatlar shu papkada. Tashqi jamoa uchun kirish nuqtasi —
**integratsiya hisoboti**.

---

## Qaysi hujjatni o'qish kerak?

| Vazifa | Hujjat |
|---|---|
| **Boshqa jamoa bilan integratsiya** | [`INTEGRATION_REPORT.md`](INTEGRATION_REPORT.md) |
| **Dizayn topshiruvi (ish paketi, API)** | [`DESIGN_SIDE_HANDOFF.md`](DESIGN_SIDE_HANDOFF.md) |
| **API ni yozish (backend)** | [`openapi.yaml`](openapi.yaml) + [`BACKEND_HANDOFF.md`](BACKEND_HANDOFF.md) |
| **API xizmatini ishga tushirish** | [`../api/README.md`](../api/README.md) |
| **Deploy qilish** | [`DEPLOY.md`](DEPLOY.md) |
| **Git qoidalari, konflikt** | [`GIT_WORKFLOW.md`](GIT_WORKFLOW.md) |
| **Eksport (.svg, .pdf, .eps, .ai, .psd, .cdr, .dxf, .plt)** | [`EXPORT_FORMATS.md`](EXPORT_FORMATS.md) |
| **Fayl import (.cdr, .ai, .svg, .dxf)** | [`IMPORT_FORMATS.md`](IMPORT_FORMATS.md) |
| **Arxitektura, modul chegaralari** | [`ARCHITECTURE.md`](ARCHITECTURE.md) |
| **Kod qoidalari, PR** | [`../CONTRIBUTING.md`](../CONTRIBUTING.md) |
| **Loyiha haqida umumiy** | [`../README.md`](../README.md) |
| **Studio moduli** | [`../src/studio/README.md`](../src/studio/README.md) |
| **Boshqa modullar** | [`../src/modules/README.md`](../src/modules/README.md) |

---

## Integratsiya — 30 daqiqada

### 1. Read (10 daq)

```
docs/INTEGRATION_REPORT.md  →  1–5 bo'limlar
```

Nima bor, kim egasi, API qanday ishlaydi.

### 2. Contract (10 daq)

```
docs/openapi.yaml           →  schemas va examples
```

Backend shu shartnomaga mos javob qaytarishi kerak.

### 3. Connect (10 daq)

```
1. Backend Railway da deploy
2. Vercel → VITE_API_URL = <railway-url>
3. Redeploy
4. Footer'da "Backend" ko'rinadi → tayyor
```

---

## Tez tekshiruv

```bash
# Backend
curl https://<railway>/health
curl -X POST https://<railway>/api/v1/ml/calculate \
  -H "Content-Type: application/json" \
  -d '{"garmentType":"shirt","sizes":{"XS":0,"S":40,"M":80,"L":90,"XL":50,"XXL":20},"pieceCount":7,"complexity":0.35}'

# Frontend
npm run check   # tsc + three + shortcuts
npm run build
```

---

## Hujjat versiyalari

| Hujjat | Versiya | Holat |
|---|---|---|
| INTEGRATION_REPORT | 1.0 | Faol |
| DESIGN_SIDE_HANDOFF | 1.0 | Faol |
| openapi.yaml | 1.1.0 | Faol |
| ARCHITECTURE | 1.0 | Faol |
| GIT_WORKFLOW | 1.0 | Faol |
| DEPLOY | 1.0 | Faol |
| BACKEND_HANDOFF | 1.0 | Faol |
| EXPORT_FORMATS | 1.1 | Faol |
