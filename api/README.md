# ATELIER.OS API — ish (job) qabul qilish

Dizayn tizimi tayyor dizayn ishlarini (ish varaqasi + fayllar) shu yerga
yuboradi — ish **Workspace** da ko'rinadi.

## Ishga tushirish

```bash
cd api
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

API_KEYS=dev-key CORS_ORIGINS=* uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Testlar:

```bash
python -m pytest tests/ -q
```

## Muhit o'zgaruvchilari

| O'zgaruvchi | Standart | Ma'nosi |
|---|---|---|
| `API_KEYS` | bo'sh | Kalitlar (vergul bilan). Bo'sh = dev rejim (autentifikatsiya o'chirilgan) |
| `CORS_ORIGINS` | `*` | Ruxsat etilgan frontend domenlari (vergul bilan) |
| `STORAGE_DIR` | `api/storage` | Qabul qilingan fayllar papkasi |
| `MAX_FILE_MB` | `50` | Bir fayl uchun maksimum hajm |

## Endpointlar

| Metod | Yo'l | Tavsif |
|---|---|---|
| `GET` | `/health` | Server holati |
| `POST` | `/api/v1/jobs` | Ish varaqasi + fayllarni qabul qilish (`X-API-Key`) |
| `GET` | `/api/v1/jobs` | Ishlar ro'yxati (Workspace) |
| `GET` | `/api/v1/jobs/{id}` | Ish tafsiloti |
| `GET` | `/api/v1/jobs/{id}/files/{nom}` | Faylni yuklab olish |

## POST /api/v1/jobs — multipart qismlar

| Qism | Majburiy | Qabul qilinadi |
|---|---|---|
| `job` | ✅ | Ish varaqasi — `job.json` (JobSheet JSON) |
| `preview` | ✅ | PDF (yoki SVG) — ishchilar tekshiradigan yakuniy hujjat |
| `cut` | ✅ | DXF — aniq o'lcham, notch + chok (har marker uchun bitta; PLT ham) |
| `source` | ➖ | `.cdr` / `.ai` / `.eps` / `.psd` — saqlanadi, ishchilarga ko'rsatilmaydi |
| `thumbnail` | ➖ | PNG miniatyura |

**Preview va cut — ikkalasi ham shart.** Cut faylni PDF'dan generatsiya
qilib bo'lmaydi (plotter kesadigan aniq geometriya kerak).

Misol: `docs/DESIGN_SIDE_HANDOFF.md` → "Exact request format".

## Saqlash tuzilmasi

```
api/storage/jobs/{job_id}/
  manifest.json      # ish varaqasi + fayllar ro'yxati
  job.json           # ish varaqasi
  design.pdf         # preview
  marker.dxf         # cut (marker)
  design.cdr         # source (ixtiyoriy)
```

## Deploy (Railway)

```bash
railway up
railway variables set API_KEYS=hamkor-kaliti-1,hamkor-kaliti-2
railway variables set CORS_ORIGINS=https://atelier-os.vercel.app
```

To'liq API spetsifikatsiyasi: [`docs/openapi.yaml`](../docs/openapi.yaml)
