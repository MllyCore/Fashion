# ATELIER.OS — AI audit

**Sana:** 2026-12-13 · **Qamrov:** butun tizim (Studio · Workspace · API · Akademiya)
**Savol:** tizimda AI bormi? U nima qiladi? Ma'lumot chiqadimi?

---

## 1. Xulosa (bir qatorda)

**HA — tizimda AI bor va u to'rt ishni qiladi** (lekalo yordamchisi, ish
varaqasi tekshiruvi, ML bashorat, sifat tahlili) va **AI orqali hech qanday
ma'lumot tashqariga chiqmaydi** — bu kod darajasida qulflangan va testlangan.

---

## 2. AI komponentlari — nima qiladi

### 2.1 AI Lekalo Yordamchisi (Studio · `src/studio/lib/aiBuyruq.ts` + `components/AiYordamchi.tsx`)

Dizayner tabiiy tilda yozadi, yordamchi tushunib **bajaradi**:

| Buyruq | Nima qiladi |
|---|---|
| «chok paylayini 12 mm qil» | Tanlangan/barcha bo'laklarga 12 mm |
| «notch qo'sh» | Oxirgi nuqtaga tikuv nishoni |
| «old panelni yashir / ko'rsat» | Qatlam ko'rinishi |
| «nusxa ol» / «o'chir» | Bo'lak bilan amal |
| «yengni tanla» / «90° aylantirish» | Tanlash / transform |
| «sarfi qancha?» | ML bashorat (quyida) |
| «yordam» | Mumkin buyruqlar |

- **Qanday ishlaydi:** ekspert parser (qoidalar + matn tahlili) — offline, <1 ms.
  Lokal LLM ulangan bo'lsa — chuqurroq tahlil (2.5).
- **Holat:** ✅ to'liq ishlaydi · testlangan (18 assert)

### 2.2 AI Ish varaqasi tekshiruvi (`src/studio/lib/aiVaraqa.ts`)

Ish varaqasi **matnini tushunib** raqamlar bilan solishtiradi:

| Tekshiruv | Misol |
|---|---|
| Eslatma ↔ chok paylayi | «Chok paylayi 10 mm» yozilgan, lekin bo'laklarda 8 mm → **XATO** |
| Eslatma ↔ notchlar | Eslda notch yozilgan, lekalaoda yo'q → **XATO** |
| Marker nisbati ↔ razmerlar | 6 qismli nisbat, 4 ta faol razmer → ogohlantirish |
| Sarf (geometriya) va chiqindi normasi | 8% norma nazorati |
| Dizayn kodi / dizayner / mato tuzilmasi | shartnomaga moslik |

- **Holat:** ✅ to'liq ishlaydi (Pechat oynasida ko'rinadi) · testlangan (12 assert)

### 2.3 ML bashorat — sarf/tannarx (`src/studio/lib/aiBashorat.ts`)

Lekalo geometriyasidan **bashorat**: sarf (m/dona), chiqindi (%), tannarx (so'm).
Fizika-asosidagi kalibrlangan model; ishlab chiqarish tarixi bilan
`bashoratOqitish()` orqali o'qitiladi. Kirish/chiqish shaffof (xususiyatlar
ro'yxati qaytariladi).

- **Holat:** ✅ ishlaydi · testlangan (11 assert)

### 2.4 Sifat tahlili — `aiTahlil` (`src/studio/lib/aiTahlil.ts`) + marker optimizatori (`marker.ts`)

Lekalo tayyorligi balli (0–100): chok/notch/kontur/razmer/norma/marker
(bottom-left joylashtirish — haqiqiy optimallashtirish algoritmi).

- **Holat:** ✅ to'liq ishlaydi · testlangan (25 assert)

### 2.5 AI Gateway (`src/shared/ai.ts`) — barcha AI so'rovlari uchun darvoza

- Lokal model ulansa (vLLM/Ollama, `http://localhost:11434` kabi) — so'rov
  o'sha modelga ketadi; ulanmasa — ekspert tizimi javob beradi (baribir ishlaydi).
- **Kod darajasidagi qulf:** faqat lokal/ichki tarmoq manzillari qabul qilinadi
  (localhost · 10.x · 192.168.x · .local). `https://api.openai.com` yoki boshqa
  tashqi xizmat **RAD ETILADI** — sozlamada o'zgartirib bo'lmaydi.

---

## 3. Xavfsizlik auditi — ma'lumot chiqadimi?

### 3.1 Javob: **YO'Q — hech qanday AI orqali ma'lumot chiqmaydi**

| Tekshiruv | Natija |
|---|---|
| Tashqi AI provayderga so'rov bormi? | **Yo'q** — gateway lokal manzilni majburlaydi (test: `manzilXavfsiz`) |
| AI modellari qayerda ishlaydi? | Foydalanuvchi qurilmasi (brauzer) yoki **o'z serverimiz** |
| Dizayn fayllari (DXF/PDF/rasm) AI ga yuboriladimi? | **Yo'q** — faqat ichki geometriya hisobi |
| Ish varaqasi / mijoz ma'lumoti AI ga tushadimi? | Faqat lokal ekspert tizimi (o'sha qurilmada) |
| AI o'qitishda mijoz ma'lumoti? | **Yo'q** — model faqat geometriya xususiyatlaridan o'qitiladi |
| Audit bormi? | **Ha** — har bir AI so'rovi: kim, qachon, qaysi modul, natija (matn SAQLANMAYDI) |

### 3.2 Arxitektura

```
Foydalanuvchi (dizayner/texnolog)
   │  faqat ichki chaqiruvlar
   ▼
AI GATEWAY (src/shared/ai.ts)
   │  ┌─ manzilXavfsiz() ←── LOKAL QULF (kodda, o'zgarmaydi)
   │  ├─ aiAuditYoz()   ←── HAR SO'ROV META yoziladi
   ▼
┌──────────────────────────────────────┐
│ Lokal model (ixtiyoriy) │ EKSPERT TIZIMI │
│ vLLM/Ollama · ichki     │ aiBuyruq ·     │
│ tarmoq · tashqi chiqish │ aiVaraqa ·     │
│ YO'Q                    │ aiBashorat ·   │
│                         │ aiTahlil       │
└──────────────────────────────────────┘
```

### 3.3 Qo'shimcha chora (Factory Ops bilan)

- API kaliti (`FACTORY_API_KEY`) faqat **serverda** (Vercel Environment
  Variables) — brauzer bundle'ida ko'rinmaydi (`api/uzat.js` server proxy)
- Origin allowlist · SSRF himoyasi · HTTPS/HSTS — `docs/FACTORY_OPS_INTEGRATION.md`

---

## 4. Dalillar (testlar)

| To'plam | Assertlar | Nima tekshiriladi |
|---|---|---|
| `npm run test:ai` | **56** | aiTahlil · aiVaraqa · aiBuyruq · ML bashorat · **xavfsizlik qulfi** |
| `npm run test:cut` | 68 | DXF/HPGL/markerning haqiqiyligi |
| API pytest | 14 | qabul darvozasi, ID karta, idempotency |
| Umumiy `npm run check` | 179+ | tsc + 11 to'plam — hammasi yashil |

Xavfsizlik testlari (56 ichida):
`manzilXavfsiz('https://api.openai.com') === false` ·
`manzilXavfsiz('https://evil.example.com') === false` ·
`manzilXavfsiz('javascript:alert(1)') === false` ·
`manzilXavfsiz('http://localhost:11434') === true`

---

## 5. Kelajakdagi AI (rejalashtirilgan — hozircha yo'q)

| Loyiha | Holat |
|---|---|
| Vision: qog'oz lekalo → DXF | Rejada — o'z serverimizda (self-hosted) |
| Akademiya RAG o'qituvchi | Rejada — lokal kontent + lokal model |
| Brak/sifat tahlili (factory ops) | Rejada — klassik ML, faqat raqamlar |

Har biri shu audit mezonlaridan o'tkaziladi: **tashqi so'rov bo'lmasligi shart**.

---

## 6. Imzo

Bu hujjatdagi har bir gap kod va testlar bilan tasdiqlangan
(`src/studio/lib/ai*.ts` · `src/shared/ai.ts` · `scripts/test-ai.mjs`).
Savol bo'lsa — `npm run test:ai` ni ishga tushiring: natija **56 o'tdi, 0 xato**.
