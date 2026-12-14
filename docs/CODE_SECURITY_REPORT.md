# ATELIER.OS — Kod va xavfsizlik hisoboti

**Sana:** 2026-12-13 · **Qamrov:** butun repo (frontend · API · server proxy · testlar)
**Usul:** statik tekshiruv · maxfiy kalit skani · git tarixi skani · bog'liqlik auditi · kod inventarizatsiyasi

---

## 1. Xulosa

| Yo'nalish | Baholash |
|---|---|
| Maxfiy kalitlar (joriy kod) | ✅ **Toza** — kodda/gitda joriy holatda yo'q, hammasi env/serverda |
| AI orqali ma'lumot xavfsizligi | ✅ **Kuchli** — redaktlash + lokal-first + audit |
| Autentifikatsiya / kirish nazorati | ✅ Yaxshi — API key, Origin allowlist, ID karta |
| Transport xavfsizligi | ✅ HTTPS + HSTS + xavfsizlik sarlavhalari |
| Bog'liqliklar | ✅ **0 zaiflik** (npm audit — prod ham, dev ham) |
| Test qamrovi | ✅ 200+ avtomatik assert (11 to'plam) |
| **Ochiq masalalar** | ⚠️ 3 ta — pastda (§5): eski commitda qolgan kalit · CSP yo'q · rate limit |

---

## 2. Kod tuzilishi (inventarizatsiya)

**Hajm:** `src/` — 18 242 qator (60 fayl) · `api/` — 947 qator · `scripts/` — 1 538 qator (testlar)

```
src/
├── app/            App.tsx (qobiq) · BoshSahifa.tsx (start screen) · main.tsx (PWA)
├── studio/         ── ASOSIY MAHSULOT (CAD)
│   ├── Studio.tsx          2 738 · editor (3D, qatlam, buyruqlar)
│   ├── lib/export.ts       602 · SVG/PDF/EPS/PSD/AI generatorlari
│   ├── lib/cut.ts          314 · DXF R12 + HPGL (kesish fayllari)
│   ├── lib/marker.ts       121 · marker joylashtirish optimizatori
│   ├── lib/aiTahlil.ts     206 · sifat tahlili (ball 0–100)
│   ├── lib/aiVaraqa.ts     · ish varaqasi AI tekshiruvi
│   ├── lib/aiBuyruq.ts     · tabiiy til → buyruqlar
│   ├── lib/aiBashorat.ts   · ML sarf/tannarx
│   ├── lib/jobSheet.ts     · ish varaqasi + ish paketi
│   ├── lib/pechat.ts       · yuborish (server proxy orqali)
│   └── components/         ExportOynasi · PechatOynasi · AiYordamchi · …
├── modules/        workspace (qabul) · loyihalar · academy · profile · dashboard
├── shared/         ai.ts (GATEWAY + audit) · cloud.ts · faoliyat.ts · api.ts
api/
├── app/            FastAPI backend (ishlar, loyihalar, API key auth)
├── uzat.js         Vercel proxy → Factory Ops (kalit serverda)
└── gemini.js       Vercel proxy → Gemini (redaktlash bilan)
scripts/            7 ta test to'plami (tsc + 11 to'plam = `npm run check`)
```

**Ma'lumot oqimi:**
```
Dizayner → Studio (lekalo) → Pechat oynasi → /api/uzat (server) → Factory Ops
                    ↓                              ↓
              AI tahlil (lokal)              kalit serverda · audit
                    ↓
              Workspace (qabul · tasdiq) · Bosh sahifa (bulut loyihalar)
```

---

## 3. Xavfsizlik tekshiruvi (batafsil)

### 3.1 Maxfiy kalitlar — skan natijasi

| Tekshiruv | Natija |
|---|---|
| Kodda kalit naqshlari (`atk_`, `AIza`, `ghp_`, `sk-`, PEM) | ✅ **0 ta** |
| `vercel.json` / `vite.config.ts` / `index.html` da | ✅ yo'q |
| `.env` gitda | ✅ **yo'q** (.gitignore kafolati: `git check-ignore` tasdiqlagan) |
| Kalitlar qayerda | faqat **server env** (Vercel Environment Variables) + lokal `.env` |
| **Git tarixi skani** | ⚠️ **topilma bor** — §5.1 |

### 3.2 AI xavfsizligi (data-leak himoyasi)

| Qatlam | Chora |
|---|---|
| Redaktlash (`matnOchir`) | dizayn kodlari `[KOD]` · ID `[ID]` · email/telefon/katta sonlar → olib tashlanadi (8 ta test) |
| Gemini | faqat matn · server proxy · kalit serverda · **amal bajarmaydi** — buyruqlar lokal |
| Lokal model qulfi (`manzilXavfsiz`) | faqat localhost/10.x/192.168.x/.local — tashqi AI RAD (8 ta test) |
| Fayllar (DXF/PDF/rasm) | hech bir AI ga yuborilmaydi |
| Audit | har AI so'rovi meta bilan yoziladi (matn saqlanmaydi) |

### 3.3 Autentifikatsiya va kirish nazorati

- **API key** (`X-API-Key`) — ishlar/loyihalar endpointlarida; Factory Ops da scope (intake/plotter)
- **Origin allowlist** — server proxylar faqat `osatelier.vercel.app` + localhost dan qabul qiladi (403)
- **SSRF himoyasi** — server proxy maqsadi qat'iy (foydalanuvchi URL kiritolmaydi); lokal model manzili kodda tekshiriladi
- **ID karta muhri** — har bir yuborish `X-Designer-Id` bilan, job sheet `designer` maydonida
- **Idempotency** — designCode+version takror yuborilsa dublikat yaratilmaydi

### 3.4 Transport va sarlavhalar (vercel.json)

`Strict-Transport-Security` (1 yil) · `X-Content-Type-Options: nosniff` ·
`X-Frame-Options: SAMEORIGIN` · `Referrer-Policy: strict-origin-when-cross-origin` ·
`Permissions-Policy: camera=(), microphone=(), geolocation=()`

### 3.5 Kirish validatsiyasi (har ikki tomon)

- Job sheet sxemasi — Pydantic (API) + Factory Ops qoidalari (`additionalProperties: false`)
- Fayl kengaytma + **mazmun tekshiruvi** (PDF/DXF haqiqiy bo'lishi shart), 50 MB limit
- Fayl nomi sanitizatsiyasi (`xavfsiz_nomi` — path traversal himoyasi)
- SVG yorliqlarida `<>&"` olib tashlanadi (XSS)
- React — avtomatik escaping (JSX)

### 3.6 Bog'liqliklar

`npm audit` — **0 zaiflik** (production ham, development ham).
Python tomon: fastapi/pydantic — rasmiy, yangi versiyalar.

---

## 4. Testlar (dalillar)

| To'plam | Assert | Qamrov |
|---|---|---|
| test:ai | 64 | AI tahlil · varaqa · buyruq · ML · xavfsizlik qulfi · redaktlash |
| test:cut | 68 | DXF/HPGL/markerning haqiqiyligi · job sheet shartnomasi |
| test:export | 47 | SVG/PDF/EPS/PSD generatorlari |
| test:pdf | 12 | haqiqiy pdf-lib parser |
| test:import | 14 | import (SVG/DXF/JSON) |
| test:shortcuts + boshqalar | 40+ | klaviatura · 3D · loyihalar |
| API pytest | 14 | qabul · ID karta · idempotency · bulut loyihalar |
| **Jami** | **250+** | `npm run check` har pushda |

---

## 5. Topilgan muammolar va tuzatish yo'llari

### 5.1 ⚠️ Eski commitda API kalit qolgan (MUHIM)

**Nima:** Factory Ops kalitining **to'liq qiymati** ikkita eski commitda hujjat
ichida qolib ketgan (`0547580`, `0bc5100` — `docs/FACTORY_OPS_INTEGRATION.md`,
test misollari uchun yozilgan edi). **Joriy kod toza** (faqat `atk_…` namuna),
lekin git tarixidan o'qib olinadi.

**Xavf darajasi:** repo ochiq bo'lsa — kalit yoyilgan hisoblanadi.

**Tuzatish (tavsiya — 1 daqiqa):**
1. Factory Ops admini bilan kalitni **almashtiring**: `cli.js revoke-api-key <nom>` → `cli.js create-api-key <nom> intake`
2. Yangi kalitni Vercel → Environment Variables → `FACTORY_API_KEY` ga qo'ying
3. (Ixtiyoriy) git tarixini tozalash — `git filter-repo`, lekin **asosiysi rotatsiya**

### 5.2 ⚠️ CSP (Content-Security-Policy) sarlavhasi yo'q

Hozircha boshqa sarlavhalar bor. CSP qo'shish tavsiya etiladi (single-file build
bilan moslashtirish kerak — `script-src 'self'`).

### 5.3 ⚠️ O'zimizda rate limit yo'q

Factory Ops da bor (60/min). Bizning `/api/uzat` va `/api/gemini` ga oddiy
rate limit qo'shish tavsiya etiladi (masalan, Vercel function ichida counter).

### Boshqa kuzatishlar (past xavf)

- Frontendda autentifikatsiya hozircha API-key darajasida (foydalanuvchi rollari —
  rejada, Phase 2)
- Audit jurnali klientda (localStorage) — server audit bilan kuchaytirish mumkin

---

## 6. Xulosa va reja

Kod **ishlab chiqarishga tayyor darajada xavfsiz**: maxfiylik markaziy qoida
sifatida qurilgan (AI redaktlash, server-side kalitlar, SSRF/Orgin himoyasi)
va **250+ test bilan qoplangan**. Birinchi navbatda **§5.1 kalit rotatsiyasini**
bajaring — qolgani (CSP, rate limit) keyingi iteratsiyalar.

*Tekshiruv buyruqlari (istalgan vaqtda qayta ishga tushiring):*
`grep -rn "atk_\|AIza\|ghp_" src api docs` · `git log --all -p | grep "atk_"` ·
`npm audit` · `npm run check`
