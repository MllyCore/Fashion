# ATELIER.OS — Loyiha hisoboti (report.md)

**Sana:** 2026-12-14 · **Holat:** ishlab chiqarishga tayyor MVP · jonli (osatelier.vercel.app)

---

## 1. Loyiha qaysi bosqichda

| Yo'nalish | Bosqich |
|---|---|
| Studio (lekalo CAD) | ✅ **Tayyor** — chizish, import, 3D, eksport, pechatga yuborish |
| Ish paketi (preview/cut/job sheet) | ✅ **Tayyor** — WYSIWYG preview, DXF/HPGL cut, shartnoma JSON |
| Factory Ops integratsiyasi | ✅ **Jonli ishlayapti** — ishlar API orqali qabul qilinadi, tasdiqlanadi |
| AI tizimi (agent) | ✅ **Ishlayapti** — bilim bazasi + tahlil + ML bashorat + Gemini |
| Workspace (qabul) | ✅ Tayyor — ishlar ro'yxati, majburiylik belgilari, audit |
| Bulut loyihalar + Bosh sahifa | ✅ Tayyor — saqlash/ochish, so'nggi faollik, namuna tarkib |
| PWA (dastur sifatida o'rnatish) | ✅ Tayyor — manifest, ikonkalar, offline kesh |
| Prezentatsiya | ✅ Tayyor — HTML deck (10 slayd) + PPTX |
| Deploy | ✅ Vercel (production) · env'lar sozlangan |
| **Qolgan** | Gemini uchun toza Google kaliti (hozircha o'ramli token) · CSP · rate limit |

---

## 2. Kod qismlari

**Hajm:** `src/` 18 300+ qator (62 fayl) · `api/` 950+ · `scripts/` 1 550+ (testlar)

### 2.1 Frontend (`src/`)

| Qism | Fayllar | Vazifa |
|---|---|---|
| **app/** | App.tsx · BoshSahifa.tsx · main.tsx | Qobiq, bosh sahifa (bulut loyihalar), PWA |
| **studio/** | Studio.tsx (2 738 qator) | CAD editor — chizish, 3D, qatlamlar, o'lchov |
| studio/lib/export.ts | 600+ | SVG/PDF/EPS/PSD/AI — **WYSIWYG** (canvas bilan bir xil) |
| studio/lib/cut.ts | 314 | DXF R12 + HPGL (cut fayllari, qatlamli) |
| studio/lib/marker.ts | 121 | Marker joylashtirish optimizatori (bottom-left) |
| studio/lib/aiTahlil.ts | 206 | Sifat tahlili — ball 0–100 |
| studio/lib/aiVaraqa.ts | · | Ish varaqasi matnini tekshirish |
| studio/lib/aiBuyruq.ts | · | Tabiiy til → buyruqlar (lokal parser) |
| studio/lib/aiBashorat.ts | · | ML sarf/tannarx (kalibrlangan, o'qitiladigan) |
| studio/lib/jobSheet.ts · loyiha.ts · pechat.ts | · | Ish varaqasi, loyiha JSON, yuborish |
| **modules/** | workspace · loyihalar · academy · profile · dashboard | Modullar |
| **shared/** | ai.ts (gateway+audit) · **bilim.ts (bilim bazasi)** · cloud.ts · faoliyat.ts | Umumiy qatlam |
| **components/** | ExportOynasi · PechatOynasi · AiYordamchi · ImportOynasi · ModelLab | Interfeys |

### 2.2 Backend (`api/`)

| Fayl | Vazifa |
|---|---|
| app/main.py (FastAPI) | Ishlar + loyihalar API (X-API-Key, ID karta, idempotency) |
| uzat.js | Server proxy → Factory Ops (kalit serverda, Origin allowlist) |
| gemini.js | Server proxy → Gemini (redaktlash + bilim bazasi bilan) |
| tests/ | 14 pytest (qabul, ID karta, bulut) |

### 2.3 Testlar (255+ assert, 11 to'plam)

`test:ai` 70 · `test:cut` 68 · `test:export` 51 · `test:pdf` 12 · `test:import` 14 ·
`test:shortcuts/korsatish/yangi-loyiha/andoza3d/glb` 40+ · API pytest 14 ·
`npm run check` har pushda · `npm audit` — 0 zaiflik.

---

## 3. Agent qismlari (AI — qanday ishlaydi)

### 3.1 Arxitektura

```
Foydalanuvchi → AI Yordamchi (Studiyada)
      │
      ├─ BUYRUQ bo'lsa → lokal parser (aiBuyruq) → BAJARADI (chok/notch/nusxa…)
      │                  · hech qanday tashqi AI yo'q
      ├─ SAVOL bo'lsa → 1) BILIM BAZASI (lokal qidiruv, offline)
      │                 2) topilmasa → GEMINI (server proxy, matn REDAKTLANADI)
      │                 3) u ham javob bermasa → ekspert tizimi
      └─ har so'rov → AUDIT jurnali (faqat meta)
```

### 3.2 Bilim bazasi — «o'qitish» qayerda

**`src/shared/bilim.ts`** — agent shu fayldan o'qiydi (22 ta mavzu: tizim,
ish oqimi, formatlar, AI, xavfsizlik, marker, chok/notch, PWA, API…).

- **Lokal qidiruv** — kalit so'zlar bo'yicha mos javob (offline, tez)
- **Gemini system prompt** — bilimlarning qisqartmasi (`BILIM_QISQA`) serverda
  prompt'ga yozilgan — Gemini ham tizim ichidan javob beradi
- **Yangi bilim qo'shish = agentni o'qitish:** `BILIMLAR` massiviga yozuv
  qo'shing — boshqa hech narsa o'zgartirish shart emas (testlar tekshiradi)

### 3.3 Xavfsizlik (agent atrofida)

| Qoida | Holat |
|---|---|
| Buyruqlar lokal bajariladi | ✅ |
| Savollar redaktlanadi (kod/ID/email/telefon/sonlar) | ✅ 8 test |
| Tashqi AI faqat matn — fayl/geometriya umuman yo'q | ✅ |
| API kalitlar serverda (env) — bundle'da ko'rinmaydi | ✅ |
| Tashqi modelga kirish kod darajasida cheklangan (faqat lokal manzil) | ✅ 8 test |
| Audit jurnali (kim, qachon, qaysi modul — matn saqlanmaydi) | ✅ Workspace'da ko'rinadi |

Batafsil: `audit.md` · `docs/AI_TAKLIF.md` · `docs/CODE_SECURITY_REPORT.md`

---

## 4. Deploy va integratsiya holati

| Tizim | Holat |
|---|---|
| osatelier.vercel.app (Vercel, production) | ✅ Jonli — `main` branch avtomatik |
| Factory Ops (tikuv/materiallar) | ✅ Jonli sinov o'tdi: ish `aca7bb11e1be` qabul qilindi |
| Env: `FACTORY_API_KEY`, `PRODUCTION_TOKEN` | ✅ O'rnatilgan (Sensitive) |
| Env: `GEMINI_API_KEY` | ⚠️ O'ramli token — Google rad etadi; toza `AIza…` kalit kerak |
| Env: `GEMINI_MODEL=gemini-2.5-flash` | ✅ |
| PWA o'rnatish | ✅ Manifest + ikonkalar (yangi logotip) |

---

## 5. UI qismlari (oxirgi yaxshilanishlar)

- Bosh sahifa: brend bloki (logotip + CTA), namuna loyihalar, so'nggi faollik
- **AI Yordamchi:** tez savollar chiplari, bilim bazasi javoblari, manba belgisi
- Pechat oynasi: bitta oyna · bitta tugma (sozlamalar yashirin — hammasi env'da)
- Logotip: vektor (qora/oq), favicon, PWA ikonkalari — bir xil brend
- Preview: WYSIWYG (studiyadagi ko'rinish aynan)

---

## 6. Keyingi qadamlar

1. **Gemini** — organizatorlardan toza Google kaliti (`AIza…`) yoki gateway URL
2. Agentni yanada o'qitish — `bilim.ts` ga real savol-javoblarni yig'ish
3. CSP sarlavhasi · rate limit (`/api/uzat`, `/api/gemini`)
4. Foydalanuvchi autentifikatsiyasi (rollar) — Phase 2
