# Factory Ops integratsiya — holat hisoboti

**Qabul qiluvchi tizim:** ATELIER.OS Factory Ops — `https://54-206-19-175.sslip.io`
(pechat va tikuv sexi, sifat nazorati, ombor — dizayn ishlarini qabul qiladi va
**tasdiqlaydi**).

**Bizning tomon:** ATELIER.OS Studio (Vercel) — dizayner «Pechatga yuborish»
→ «Tikuv / materiallar bo'limi» yo'nalishi.

---

## 1. Tizimdan aniqlangan API shartnomasi (SPA paketi tahlil qilindi)

Autentifikatsiya: **sessiya cookie + CSRF** (`X-CSRF-Token`), `POST /api/auth/login`
`{username, password}`. Bearer / API-key usuli hozircha **qabul qilinmaydi** (401
«Tizimga kiring» — barcha `/api/*` uchun).

| Metod | Yo'l | Vazifa |
|---|---|---|
| POST | `/api/auth/login` | `{username, password}` → `{csrfToken, user}` |
| GET | `/api/auth/me` | Joriy sessiya |
| GET | `/api/design-jobs` | Dizayn ishlari ro'yxati (holatlar: `yangi` …) |
| POST | `/api/design-jobs/{id}/decision` | `{state, note}` — **tasdiqlash/rad etish** |
| POST | `/api/design-jobs/{id}/start` | Ishni boshlash |
| POST | `/api/design-jobs/{id}/plotter` | `{fileId, machine}` — plotter navbatiga |
| GET | `/api/design-jobs/{id}/files/{nom}` | Faylni yuklab olish |
| DELETE | `/api/design-jobs/{id}` | O'chirish |
| GET | `/api/plotter-jobs` · POST `/{id}/cancel|retry` | Plotter navbati |

**POST /api/design-jobs** (yaratish) — biz yuboradigan intake uchun mo'ljallangan
deya faraz qilinadi: `multipart/form-data` — `job` (ish varaqasi JSON), `preview`
(PDF), `cut` (DXF, takrorlanadi). Bizning yuborish shu formatda.

---

## 2. Hozirgi blok

`atk_3iDKcDvmDjS8OhkXL_PFoPB7jlcB_KpWetQlP1qQA8Q` tokeni quyidagilarda sinovdan
o'tkazildi — hammasi **401** qaytardi:

`Authorization: Bearer` · `X-API-Key` · `X-Api-Token` · `X-Auth-Token` ·
`Authorization: Token` · `X-Token` · `X-Session-Token` · `X-Access-Token` ·
`Api-Key` · `Cookie: token/session/sessionid/sid/auth/atk` · `?api_key=` ·
Basic · login paroli sifatida.

Ya'ni: token hali tizimda **ochilmagan** yoki u boshqa hisob (login/parol) uchun.

---

## 3. Factory Ops tomonidan so'raladiganlar (bitta bo'lsa yetadi)

1. **Eng oson:** token autentifikatsiyasini yoqish — `POST /api/design-jobs` ga
   `Authorization: Bearer atk_…` bilan kirish. (Middleware'da token tekshiruvi.)
2. **Yoki:** servis hisobi ma'lumotlari — `username` (token parol bo'lsa).
   Biz `/api/auth/login` orqali kiramiz va CSRF bilan yuboramiz.
3. **Yoki:** tashqi qabul uchun alohida ochiq endpoint (URL + token usuli).

Qo'shimcha (agar sessiya usuli ishlatilsa): CORS — `https://atelier-os.vercel.app`
domeniga `Access-Control-Allow-Credentials: true` bilan ruxsat.

---

## 4. Biz tomonda tayyor (kutib turibdi)

- «Pechatga yuborish» → «Tikuv / materiallar bo'limi» yo'nalishi —
  `POST multipart (job + preview + cut)`, `X-Designer-Id` (ID karta), `X-Department`
- Ikki rejim: **token** (Bearer + X-API-Key) va **sessiya** (login + CSRF fallback)
- Sozlamalar: endpoint URL (default: `https://54-206-19-175.sslip.io/api/design-jobs`),
  token, login — qurilmada saqlanadi
- Javobdan `id` olinadi → «tasdiqlanishi kutilmoqda» holati

Token/endpoint ochilishi bilan yuborish avtomatik ishlaydi — kod o'zgarishi shart emas.
