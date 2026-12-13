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

## Xavfsiz arxitektura — API kalit serverda

```
Brauzer (dizayner)  →  POST /api/uzat  →  Server proxy  →  Factory Ops /api/v1/jobs
                      (kalitsiz)         (X-API-Key       (atk_… tekshiradi)
                                          serverdan)
```

- **API kaliti (`FACTORY_API_KEY`) faqat serverda** — Vercel → Settings →
  Environment Variables (bundle'ga tushmaydi, brauzerda ko'rinmaydi,
  localStorage saqlanmaydi, git'ga yozilmaydi)
- **Server proxy** (`api/uzat.js` — Vercel Function; lokal dev uchun vite middleware):
  · faqat POST
  · faqat ruxsat etilgan domenlar (Origin tekshiruvi: osatelier.vercel.app, localhost)
  · maqsad qat'iy — foydalanuvchi URL kiritolmaydi (SSRF yo'q)
  · javobda kalit hech qachon qaytmaydi
- Lokal ishlab chiqish: `.env` ga `FACTORY_API_KEY=atk_…` (gitga kirmaydi)

## Brauzer → Factory Ops (CORS yo'q)

Serverda `Access-Control-Allow-Origin` yo'q — brauzer to'g'ridan-to'g'ri
yubora olmaydi. Yechim: server proxy (yuqorida) — bir xil origin, CORS muammosi yo'q.

## Bizning yuborish (PechatOynasi → «Tikuv / materiallar bo'limi»)

- Paket: `job.json` (ID karta muhri bilan `designer`) + `preview.pdf` (tech-pack)
  + `marker.dxf` (aniq mm, notch + chok)
- Brauzer → `/api/uzat` (server proxy). Sarlavhalar: `X-Designer-Id` ·
  `X-Department: tikuv-materiallar` — `X-API-Key` ni server qo'shadi
- Javobdan `id` va `holat` ko'rsatiladi

## Plotter qismi (bridge uchun — alohida kalit, hozircha bizniki emas)

`GET /api/v1/plotter/jobs` · `GET …/{id}/file` (SHA-256 bilan) ·
`POST …/{id}/result {state: yuborildi|xato, note}` — kalit `plotter` huquqlida.
