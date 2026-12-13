# ATELIER.OS — AI tahlil va takliflar (xavfsizlik birinchi)

Savol: **tizimga qanday AI qo'shsak bo'ladi?** Xavfsizlik talabi: **AI orqali
ma'lumot tashqariga chiqmasligi kerak.**

Bu hujjat: (1) holat tahlili, (2) takliflar — qadriyat va xavfsizlik bo'yicha
saralangan, (3) xavfsizlik arxitekturasi, (4) yo'l xaritasi.

---

## 1. Hozir tizimda nima bor (halol)

| Komponent | Nima qiladi | AI darajasi | Ma'lumot chiqadimi? |
|---|---|---|---|
| `aiTahlil.ts` | Sarf/notch/chok/norma/marker tahlili, ball 0–100 | Ekspert tizimi (qoidalar + geometriya) | **Yo'q** — hammasi brauzerda |
| `marker.ts` | Bottom-left marker joylashtirish optimizatori | Algoritm (klassik optimallashtirish) | **Yo'q** |
| ML hisob (`api.ts`) | Mato sarfi, chiqindi, tannarx | Koeffitsient modeli (hozircha mock/reja) | **Yo'q** |
| Akademiya «AI Agent» | Simulyator bahosi, maslahatlar | Qoidalar bilaguzagi | **Yo'q** |

**Xulosa:** asos «AI radi AI» emas — haqiqiy hisob-tahlil allaqachon bor.
Qo'shish kerak bo'lgan narsa — **til va kuzatish qobiliyati** (LLM/vision),
xuddi shu xavfsizlik chegarasida.

---

## 2. Takliflar — qadriyat × xavfsizlik bo'yicha saralangan

### T1 · AI Lekalo Yordamchisi (studio yordamchisi) ★ eng yuqori qadriyat
Dizayner tabiiy til buyrug'i beradi: *«chok paylayini 12 mm qil»*, *«yeng
bo'yligiga notch qo'sh»*, *«old panelni 3 sm kengaytir»* · savol-javob:
*«bu lekalo nima uchun shunday?»*.

- **Qanday:** kichik self-hosted LLM (Qwen2.5-7B / Llama-3.1-8B, o'z serverimizda
  vLLM/Ollama) → function-calling → mavjud buyruq registri (`BUYRUQLAR`)
- **Qadriyat:** ish tezligi ×3–5, yangi foydalanuvchilar uchun o'rganish to'sig'ini pasaytiradi
- **Xavfsizlik:** model o'z serverimizda — hech qanday tashqi so'rov **yo'q**
- **Xarajat:** o'rtacha (GPU server ~$30–60/oy yoki mavjud serverda CPU quantized)

### T2 · AI Ish varaqasi tekshiruvi (smart intake) ★ tez g'alaba
Ish varaqasi matnini tushunib tekshiradi: eslatmalarda «chok paylayi 10 mm»
deb yozilgan, lekin `seamAllowance` 8 bo'lsa — ogohlantiradi; notch
joylarini mazmunga solishtiradi; standartga mos `notes` yozib beradi.

- **Qanday:** deterministik `aiTahlil` ustiga LLM matn qatlami (o'z serverimizda)
- **Qadriyat:** sifat darvozasi kuchayadi — xatolar sexga yetmasdan to'xtaydi
- **Xavfsizlik:** matn faqat ichki modelga; tashqi AI yo'q

### T3 · Sarf/tannarx bashorati (ML forecast) ★ tez g'alaba
O'zimizning ishlab chiqarish tariximizdan o'qitilgan regressiya (GBDT):
geometriya xususiyatlari → **haqiqiy** mato sarfi, chiqindi, tannarx.

- **Qanday:** scikit-learn/XGBoost, o'z serverimizda; faqat raqamli ma'lumot
- **Qadriyat:** hozirgi koeffitsientlardan aniqroq; norma nazorati avtomatik
- **Xavfsizlik:** eng yuqori — model = raqamlar, matn/fayl umuman ketmaydi

### T4 · Vision: qog'oz lekalo → raqamli (DXF)
Qadimgi qog'oz lekalo fotosini/skanerini olib, aniqlik bilan vektor (DXF) ga
aylantirish — bizning `dxfYasash` generatorimiz bilan yakunlaydi.

- **Qanday:** self-hosted vision (SAM + egri moslash) yoki aniq CV pipeline
- **Qadriyat:** juda katta (sex arxivlari jonlanadi), lekin murakkab
- **Xavfsizlik:** rasm o'z serverimizda qayta ishlanadi

### T5 · Akademiya AI o'qituvchi (RAG tutor)
15 ta modul kontenti bo'yicha savolga javob beradi (o'zbekcha): «chok
paylayi nima?», «marker nima uchun kerak?».

- **Qanday:** o'zimizning matnlarimiz + lokal vector store + self-hosted LLM
- **Xavfsizlik:** kontent o'zimizniki; foydalanuvchi savollari tashqariga chiqmaydi

### T6 · Brak/sifat tahlili (factory ops)
QC brak yozuvlaridan qonuniyat topish: «yeng choki eng ko'p brak beradi» →
lekaloga tavsiya.

- **Qanday:** o'z ma'lumotimizda klasterlash/anomaliya (klassik ML)
- **Xavfsizlik:** eng yuqori (raqamlar)

---

## 3. Xavfsizlik arxitekturasi — «data chiqmasligi» ta'minlanadi

### Qoidalar (qat'iy)

1. **Model faqat O'Z serverimizda ishlaydi** — tashqi AI provayderlarga
   (OpenAI, Gemini, …) hech qanday ma'lumot yuborilmaydi. Umuman.
2. **Fayllar hech qachon AI ga «xom» yuborilmaydi** — DXF/PDF/rasm faqat
   ichki pipeline'dan o'tadi.
3. Agar kelajakda tashqi AI zarur bo'lsa — uch bosqichli to'siq:
   **anonimlashtirish** (ism/kod/lavozim olib tashlanadi) → **shartnoma**
   (no-training, region-lock, DPA) → **faqat matn**, hech qachon fayl.
   Va bu — alohida rozilik bilan, default **O'CHIQ**.

### Arxitektura

```
Brauzer (dizayner/ishchi)
   │  faqat ichki API  →  /api/ai/*
   ▼
┌───────────────────────────────┐
│  ATELIER.OS server (o'zimizniki)│
│  · Kirish nazorati (API key, rol)│
│  · Audit log (kim, nima so'radi) │
│  · Rate limit                    │
│  · Redaktlash qatlami (agar 3.) │
└──────────────┬────────────────┘
               │  faqat LAN / privat tarmoq
               ▼
┌───────────────────────────────┐
│  AI GATEWAY — self-hosted model  │
│  vLLM / Ollama (Qwen2.5-7B)      │
│  · Tashqi internet chiqishi YO'Q │
│  · Faqat o'zimizning modellarimiz │
└───────────────────────────────┘
```

**Tekshirish mezonlari (har bir AI funksiya uchun):**
- [ ] Tashqi HTTP so'rov bormi? — **bo'lmasligi kerak**
- [ ] Foydalanuvchi ma'lumotidan nima model kontekstiga tushadi? — minimum
- [ ] Prompt injection himoyasi bormi? (RAG/assistant uchun)
- [ ] Audit log yoziladimi?
- [ ] Model o'qitishda mijoz ma'lumoti ishlatilganmi? — **bo'lmasligi kerak**

### Qo'shimcha chora
- AI endpointlari uchun alohida rol (dizayner/texnolog) va rate limit
- Har bir so'rov/qaob audit bazasiga (kim, qachon, qaysi loyiha)
- Model kartasi (Model Card) — qaysi ma'lumotda o'qitilgani hujjatlangan

---

## 4. Yo'l xaritasi

| Bosqich | Nima | Muddat | Xavfsizlik |
|---|---|---|---|
| **0** | AI Gateway (self-hosted model serveri) + audit log | 1–2 hafta | Asos |
| **1** | T2 — AI ish varaqasi tekshiruvi (intake) | 1 hafta | Lokal |
| **1** | T3 — sarf/tannarx ML forecasti | 1 hafta | Lokal (raqam) |
| **2** | T1 — AI Lekalo Yordamchisi (NL buyruqlar) | 2–3 hafta | Lokal |
| **3** | T5 — Akademiya RAG o'qituvchi | 2 hafta | Lokal |
| **4** | T4 — vision (qog'oz → DXF) | 1 oy+ | Lokal |
| **4** | T6 — brak tahlili | 2 hafta | Lokal (raqam) |

**Birinchi qadam sifatida tavsiya:** T2 (intake tekshiruvi) — eng tez qadriyat,
oson xavfsizlik, va hozirgi `aiTahlil` tabiiy davomi. So'ng T1.

---

## 5. Nima qilmaslik kerak (ogohlantirish)

- ❌ Dizayn/lekalo ma'lumotini ChatGPT/Gemini kabi umumiy xizmatlarga yuborish
  — bu **maxfiylik buzilishi** (mijoz dizayni, narx, sex sirlari tashqariga chiqadi)
- ❌ «AI chat» qutisini API orqali tashqi modelga ulash — xavfsizlik talabiga zid
- ❌ Modelni mijoz ma'lumotida o'qitish — ruxsatsiz ishlatish
- ✅ Bularning o'rniga — self-hosted model yoki klassik ML (bizning hozirgi yo'limiz)
