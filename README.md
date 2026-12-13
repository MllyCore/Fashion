# TexFlow CAD — Kiyim dizayni platformasi

> **Phase 1** — 3D Studio + Academy (Frontend)
> **Phase 2** — Sex · QC · Ombor (keyinroq)

Professional lekalo CAD va real-time 3D manequin — brauzerda.

---

## Jamoa taqsimoti

Platforma 5 ta mustaqil moduldan iborat. Har bir sektor o'z papkasiga,
store'iga va API kontraktiga ega.

| # | Sektor | Papka | Mas'ul jamoa | Holat |
|---|---|---|---|---|
| 01 | 3D Studio | `src/sectors/studio/` | Core UI | ✅ Bizning |
| 02 | Academy | `src/sectors/edtech/` | Core UI | ✅ Bizning |
| 03 | Sex (QR) | `src/sectors/workshop/` | Production | ⏳ Tashqi |
| 04 | QC | `src/sectors/qc/` | Mobile Ops | ⏳ Tashqi |
| 05 | Ombor | `src/sectors/warehouse/` | Analytics | ⏳ Tashqi |

**Bizning fokus:** 01 va 02 — CAD aniqlik, 3D render sifati va UX.
**Tashqi jamoalar:** faqat o'z papkalarida ishlaydi, konflikt bo'lmaydi.

Yangi sektor qo'shish: [`CONTRIBUTING.md`](CONTRIBUTING.md)

---

## Texnologiyalar

| Texnologiya | Vazifasi |
|---|---|
| React 19 + TypeScript | UI qatlami |
| Vite | Build tizimi |
| Tailwind CSS 4 | Dizayn tizimi |
| Three.js | 3D kiyim va manequin |
| Zustand | Holat boshqaruvi |
| HTML5 Canvas | 2D CAD ish maydoni |

---

## Papkalar tuzilishi

```
src/
├── types/index.ts             # Barcha TypeScript interfeyslari
├── services/api.ts            # Backend API kontrakti (mock → real)
├── store/
│   ├── useStudioStore.ts      # 3D Studio holati
│   ├── useAcademyStore.ts     # Akademiya holati (localStorage)
│   ├── useUIStore.ts          # Toast va sahifa holati
│   └── defaultPieces.ts       # Standart lekalo kutubxonasi
├── components/ui.tsx          # UI kit: Card, Btn, Badge, Slider...
├── sectors/registry.ts        # 5 sektor ro'yxati + egalari
├── sectors/
│   ├── studio/Studio.tsx      # CAD ish maydoni + 3D manequin
│   ├── edtech/EdTech.tsx      # Akademiya + AI simulyator
│   └── placeholder/TezKunda.tsx # Tashqi jamoalar uchun kontrakt
├── assets/                    # Rasmlar
├── App.tsx                    # Asosiy qobiq
├── main.tsx                   # Kirish nuqtasi
└── index.css                  # Dizayn tokenlari
```

---

## Ishga tushirish

```bash
npm install
npm run dev      # dev server
npm run build    # production build
```

---

## 1-Sektor — 3D Studio

### CAD asboblari

| Asbob | Tugma | Vazifasi |
|---|---|---|
| Tanlash | `V` | Bo'lak va nuqtalarni siljitish |
| Qalam | `P` | Bezier anchor nuqta qo'yish |
| Egri | `C` | Avtomatik egri nuqta |
| Eskiz | `D` | Erkin chizish (print uchun) |
| Notch | `N` | Tikuv nishoni |
| O'chirish | `E` | Chiziqlarni o'chirish |

### Hisob-kitob (90% aniqlik)

- **Shoelace formulasi** — har bir yopiq bo'lakning aniq yuzasi (sm²)
- Mato sarfi = yuza × razmer koeffitsienti × kiyim turi
- Chiqindi = marker samaradorligi + razmer tarqalishi + murakkablik
- **Norma: < 8%**

### 2D → 3D oqimi

```
Canvas chizish
   ↓
sharedCanvas 2048² (offscreen)
   ↓
THREE.CanvasTexture.needsUpdate = true
   ↓
3D manequin yuzasi
```

---

## 2-Sektor — Academy

| Modul | Mavzu | XP |
|---|---|---|
| 01 | Mato normasi va marker | +50 |
| 02 | 3D lekalo va fitting | +60 |
| 03 | Bosma texnologiyasi va sifat | +40 |

**AI simulyator:** rulon eni, lekalo zichligi va toleransni sozlang.
Chiqindi 8% dan past bo'lsa **+60 XP**.

**Sertifikat:** 300 XP da avtomatik faollashadi.

---

## Backend integratsiyasi

```env
# .env
VITE_API_URL=http://localhost:8000
```

Bo'sh bo'lsa — mock ishlaydi (backend shart emas).

### Endpointlar

```
POST /api/v1/ml/calculate       → CalcResult
POST /api/v1/academy/evaluate   → SimResult
```

Batafsil: [`docs/BACKEND_HANDOFF.md`](docs/BACKEND_HANDOFF.md)

---

## Dizayn tokenlari

| Token | Qiymat | Qo'llanishi |
|---|---|---|
| Ink | `#0b1220` | Sarlavhalar, asosiy tugmalar |
| Gold | `#d97706` | Aktiv holat, XP, AI |
| Paper | `#fbfbfa` | Sahifa foni |
| Line | `#e7e9ee` | 1px hoshiyalar |
| OK | `#15803d` | Muvaffaqiyat |
| Shrift | Inter 14–24px | UI matni |
| Mono | IBM Plex Mono | Raqamlar (`tabular-nums`) |
| Touch | min 48×48px | Planshet uchun |

---

## Xavfsizlik

GitHub tokenlari chat orqali ulashilgan bo'lsa —
**GitHub → Settings → Developer settings → Tokens → Delete**.
