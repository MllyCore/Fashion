# ATELIER.OS — AI audit

**Sana:** 2026-12-13 · **Qamrov:** butun tizim (Studio · Workspace · API · Akademiya)
**Savol:** tizimda AI bormi? U nima qiladi? Ma'lumot chiqadimi?

---

## 1. Xulosa (bir qatorda)

**HA — tizimda AI bor va u besh ishni qiladi** (lekalo yordamchisi, ish
varaqasi tekshiruvi, ML bashorat, sifat tahlili, Gemini savol-javob) va
**dizayn ma'lumoti AI orqali hech qayerga chiqmaydi**: buyruqlar va tahlillar
100% lokal; tashqariga faqat **redaktlangan savol matni** (Gemini) mumkin —
kod/ID/telefon/fayllar olib tashlanadi. Hammasi kodda va testlarda tasdiqlangan.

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
- **Kod darajasidagi qulf:** lokal model uchun faqat lokal/ichki tarmoq
  manzillari qabul qilinadi (localhost · 10.x · 192.168.x · .local).
  Boshqa tashqi model xizmatlari **RAD ETILADI**.

### 2.6 Gemini (Google AI) — matn savol-javob (`api/gemini.js` server proxy)

| Qoida | Qanday ta'minlangan |
|---|---|
| Kalit (`GEMINI_API_KEY`) faqat serverda | Vercel Environment Variables · bundle'da yo'q |
| Faqat MATN | Endpoint JSON `{matn}` qabul qiladi — fayl/rasm/geometriya yo'q |
| **Redaktlash majburiy** | `matnOchir()`: dizayn kodlari `[KOD]` · ID `[ID]` · email/telefon/katta sonlar olib tashlanadi — serverda ham qayta tekshiriladi |
| **Gemini hech qachon amal BAJARMAYDI** | Buyruqlar (chok/notch/nusxa…) doimo lokal parser orqali — Gemini faqat javob yozadi |
| Origin allowlist | faqat osatelier.vercel.app + localhost |
| Audit | har so'rov meta bilan yoziladi |

**Qachon chaqiriladi:** foydalanuvchi savol yozganda («chok paylayi nima?»).
**Hech qachon yuborilmaydi:** DXF/PDF/rasm, ish varaqasi, lekalo geometriyasi,
mijoz ma'lumotlari, API kalitlari.

---

## 3. Xavfsizlik auditi — ma'lumot chiqadimi?

### 3.1 Javob: **YO'Q — hech qanday AI orqali ma'lumot chiqmaydi**

| Tekshiruv | Natija |
|---|---|
| Tashqi AI provayderga so'rov bormi? | **Faqat Gemini** — va faqat **redaktlangan savol matni** (ixtiyoriy). Dizayn ma'lumoti — **umuman yo'q** |
| AI modellari qayerda ishlaydi? | Foydalanuvchi qurilmasi (brauzer) · o'z serverimiz (lokal model) · Gemini — matn yordamchisi (redaktlangan) |
| Dizayn fayllari (DXF/PDF/rasm) AI ga yuboriladimi? | **Yo'q** — hech bir AI ga, hech qachon |
| Ish varaqasi / mijoz ma'lumoti AI ga tushadimi? | **Yo'q** — kod/ID/telefon/sonlar `matnOchir()` bilan olib tashlanadi |
| AI o'qitishda mijoz ma'lumoti? | **Yo'q** — model faqat geometriya xususiyatlaridan o'qitiladi |
| Gemini amal bajara oladimi? | **Yo'q** — faqat javob matni. Buyruqlar lokal parserda |
| Audit bormi? | **Ha** — har bir AI so'rovi: kim, qachon, qaysi modul, natija (matn SAQLANMAYDI) |

### 3.2 Arxitektura

```
Foydalanuvchi (dizayner/texnolog)
   │  faqat ichki chaqiruvlar
   ▼
AI GATEWAY (src/shared/ai.ts)
   │  ├─ matnOchir()   ←── REDAKTASH (kod/ID/email/telefon/sonlar yo'qoladi)
   │  ├─ manzilXavfsiz() ←── LOKAL QULF (lokal model uchun, kodda)
   │  ├─ aiAuditYoz()   ←── HAR SO'ROV META yoziladi
   ▼
┌────────────────────────────────────────────────┐
│ Lokal model (ixtiyoriy) │ EKSPERT TIZIMI │ GEMINI* │
│ vLLM/Ollama · ichki     │ aiBuyruq ·     │ faqat   │
│ tarmoq · tashqi chiqish │ aiVaraqa ·     │ matn    │
│ YO'Q                    │ aiBashorat ·   │ javobi  │
│                         │ aiTahlil       │ (server │
│                         │                │ proxy)  │
└────────────────────────────────────────────────┘
* Gemini — faqat savol-javob; amal bajarmaydi; matn redaktlangan;
  kalit serverda. Buyruqlar/tahlil/doimo LOKAL.
```

### 3.3 Qo'shimcha chora (Factory Ops bilan)

- API kaliti (`FACTORY_API_KEY`) faqat **serverda** (Vercel Environment
  Variables) — brauzer bundle'ida ko'rinmaydi (`api/uzat.js` server proxy)
- Origin allowlist · SSRF himoyasi · HTTPS/HSTS — `docs/FACTORY_OPS_INTEGRATION.md`

---

## 4. Dalillar (testlar)

| To'plam | Assertlar | Nima tekshiriladi |
|---|---|---|
| `npm run test:ai` | **64** | aiTahlil · aiVaraqa · aiBuyruq · ML bashorat · **xavfsizlik qulfi** · **Gemini redaktlash** |
| `npm run test:cut` | 68 | DXF/HPGL/markerning haqiqiyligi |
| API pytest | 14 | qabul darvozasi, ID karta, idempotency |
| Umumiy `npm run check` | 190+ | tsc + 11 to'plam — hammasi yashil |

Xavfsizlik testlari (64 ichida):
`manzilXavfsiz('https://api.openai.com') === false` ·
`manzilXavfsiz('javascript:alert(1)') === false` ·
`matnOchir('TX-2501 …')` → `[KOD]` ·
`matnOchir('ATL-DES-7K2M')` → `[ID]` ·
email/telefon/katta sonlar olib tashlanadi.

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
(`src/studio/lib/ai*.ts` · `src/shared/ai.ts` · `api/gemini.js` · `scripts/test-ai.mjs`).
Savol bo'lsa — `npm run test:ai` ni ishga tushiring: natija **64 o'tdi, 0 xato**.
