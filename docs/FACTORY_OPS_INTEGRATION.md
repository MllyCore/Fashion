# Factory Ops integratsiya — ULANDI ✅

**Qabul qiluvchi tizim:** ATELIER.OS Factory Ops — `https://54-206-19-175.sslip.io`
(pechat va tikuv sexi, sifat nazorati, ombor — ishni qabul qiladi va **tasdiqlaydi**).

**Shartnoma:** `https://54-206-19-175.sslip.io/openapi.yaml` · API hujjati: `/api-docs`

**Jonli sinov o'tdi:** generatorlarimiz bilan yasalgan paket qabul qilindi —
`id: ebe44d0f6e97`, `holat: yangi`, `ogohlantirish: []`. Qayta yuborishda
idempotent javob: «Bu dizayn versiyasi allaqachon qabul qilingan».

---

## Machine API (intake) — biz foydalanadigan qism

`POST /api/v1/jobs` · sarlavha: **`X-API-Key: atk_…`** (intake huquqi)
· `multipart/form-data` — **faqat fayl qismlari** (matn maydoni yo'q):

| Qism | Majburiy | Formatlar | Izoh |
|---|---|---|---|
| `job` | ✅ | `.json` | Ish varaqasi — birinchi tekshiriladi |
| `preview` | ✅ | `.pdf`, `.svg` | Ishchilar tekshiradigan hujjat · mazmun kengaytmaga mos bo'lishi shart |
| `cut` | ✅ | `.dxf`, `.plt` | Har marker uchun bitta · ko'pi bilan 20 ta |
| `source` | ➖ | `.cdr`, `.ai`, `.eps`, `.psd` | Faqat saqlanadi |
| `thumbnail` | ➖ | `.png` | Haqiqiy PNG |

**Tekshirish tartibi:** API key (401) → job JSON (422) → job sheet qoidalari (422)
→ preview+cut borligi (422) → format/mazmun (422) → hajm 50 MB (413) → kvota
500 MB (507) → takroriy versiya (200 + ogohlantirish).

**Idempotentlik:** `designCode` + `version` — takror yuborilsa yangi ish
yaratilmaydi, mavjud qaytadi (200).

**Javob (JobReceipt):**
```json
{ "id": "ebe44d0f6e97", "holat": "yangi", "qabul": "2026-12-13T19:03:57.050+00:00",
  "files": [{"nom": "job.json", "tur": "job", "hajm": 650}, …],
  "ogohlantirish": [] }
```
`holat`: `yangi` → `tayyor` (tasdiqlandi) → `kesishda` → `bajarildi` (yoki `rad`).

**JobSheet qoidalari (muhim):** `additionalProperties: false` — ortiqcha maydon
rad etiladi. `sizes` da olti kalit ham majburiy (kamida bittasi > 0).
`designCode`: `^[A-Za-z0-9._-]+$`, ≤ 40 belgi. `designer` ≤ 80 belgi.

## Brauzer → Factory Ops (CORS yo'q)

Serverda `Access-Control-Allow-Origin` yo'q — brauzer to'g'ridan-to'g'ri
yubora olmaydi. Yechim: **Vercel rewrite proxy** (bir xil origin):

- `vercel.json`: `/fapi/:path*` → `https://54-206-19-175.sslip.io/api/:path*`
- `vite.config.ts`: lokal dev proxy (`/fapi` → factory)
- Frontend `/fapi/v1/jobs` ga yuboradi — `X-API-Key` uzatiladi

## Bizning yuborish (PechatOynasi → «Tikuv / materiallar bo'limi»)

- Paket: `job.json` (ID karta muhri bilan `designer`) + `preview.pdf` (tech-pack)
  + `marker.dxf` (aniq mm, notch + chok)
- Sarlavhalar: `X-API-Key` · `X-Designer-Id` · `X-Department: tikuv-materiallar`
- Javobdan `id` va `holat` ko'rsatiladi

## Plotter qismi (bridge uchun — alohida kalit, hozircha bizniki emas)

`GET /api/v1/plotter/jobs` · `GET …/{id}/file` (SHA-256 bilan) ·
`POST …/{id}/result {state: yuborildi|xato, note}` — kalit `plotter` huquqlida.
