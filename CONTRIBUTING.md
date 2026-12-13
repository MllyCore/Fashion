# ATELIER.OS — Hissa qo'shish qo'llanmasi

Bu hujjat platformaga **yangi sektor** qo'shadigan jamoalar uchun.

## Jamoa taqsimoti

| Sektor | Papka | Mas'ul |
|---|---|---|
| 01 — 3D Studio | `src/sectors/studio/` | Core UI jamoasi |
| 02 — Academy | `src/sectors/edtech/` | Core UI jamoasi |
| 03 — Sex (QR) | `src/sectors/workshop/` | Production jamoasi |
| 04 — QC | `src/sectors/qc/` | Mobile Ops jamoasi |
| 05 — Ombor | `src/sectors/warehouse/` | Analytics jamoasi |

Har bir modul ilovada **faol ishlaydi**. Har bir jamoa faqat o'z papkasida ishlaydi.

---

## Sektor qo'shish — 4 qadam

### 1. Papka yarating

```
src/sectors/<sektoringiz>/
├── index.tsx           # Asosiy sahifa komponenti
├── components/         # Sektorga xos komponentlar
├── hooks/              # Sektorga xos hooklar
└── README.md           # Sektor hujjati
```

Asosiy komponent nomi **PascalCase** bo'lsin va export qilinsin:

```tsx
// src/modules/qc/Qc.tsx
export function QcSahifasi() {
  return <div>...</div>;
}
```

### 2. API kontraktni yozing

Backend endpointlarini `docs/BACKEND_HANDOFF.md` ga qo'shing:
- Endpoint nomi
- So'rov (request) tuzilmasi
- Javob (response) tuzilmasi

TypeScript interfeyslarini `src/types/` ga qo'shing — **umumiy fayllarda o'zgartirish kiritmang**, faqat qo'shing.

### 3. Registry da ro'yxatga oling

`src/modules/registry.ts` faylida o'z sektoringizni toping va yangilang:

```ts
{
  id: 4,
  nom: "QC",
  // ... mavjud maydonlar ...
  holat: "faol",   // ← "tashqi" dan "faol" ga o'zgartiring
  jamoa: "Mobile Ops jamoasi",
}
```

### 4. `App.tsx` ga ulang

```tsx
import { QcSahifasi } from "./sectors/qc";

// render qismida:
{faolSektor === 4 && <QcSahifasi />}
```

Boshqa hech qanday faylga tegish shart emas.

---

## Qoidalar

### ✅ Ruxsat etilgan

- O'z papkangizda istalgan komponent/hook yaratish
- `src/types/` ga yangi interfeys **qo'shish**
- `src/services/api.ts` ga yangi funksiya **qo'shish**
- `src/modules/registry.ts` dagi o'z sektoringizni yangilash

### ❌ Ruxsat etilmagan

- Boshqa sektor papkalariga tegish
- `useStudioStore`, `useAcademyStore` ni o'zgartirish
- `components/ui.tsx` dagi mavjud komponentlarni o'zgartirish
  (yangi komponent qo'shish mumkin, lekin mavjudini emas)
- `vercel.json`, `vite.config.ts`, `package.json` ni o'zgartirish
  (buni Core UI jamoasi bilan kelishish kerak)
- `registry.ts` da boshqa sektor holatini o'zgartirish

---

## State boshqaruvi

Har bir sektor **o'z Zustand store** ini yaratishi kerak:

```ts
// src/store/useQcStore.ts
import { create } from "zustand";

interface QcState {
  brak: Brak[];
  brakQosh: (b: Brak) => void;
}

export const useQcStore = create<QcState>((set) => ({
  brak: [],
  brakQosh: (b) => set((s) => ({ brak: [...s.brak, b] })),
}));
```

**Umumiy store** faqat sektorlararo ma'lumot uchun:
- `useUIStore` — toast, sahifa
- `useAcademyStore` — XP (faqat akademiya)

---

## UI dizayn tizimi

Barcha sektorlar **bir xil** komponentlardan foydalanadi:

```tsx
import { Card, Btn, Badge, Icon, StatusDot } from "../../components/ui";
```

### Ranglar (o'zgartirmang)

| Token | Qiymat | Qo'llanish |
|---|---|---|
| Ink | `#0b1220` | Sarlavha, asosiy tugma |
| Gold | `#d97706` | Aktiv, XP, AI |
| Paper | `#fbfbfa` | Sahifa foni |
| Line | `#e7e9ee` | Hoshiya |
| OK | `#15803d` | Muvaffaqiyat |

### Qoidalar

- Minimal touch target: **48×48px** (planshet uchun)
- Raqamlar: `idx` yoki `tnum` klassi (`tabular-nums`)
- Shrift: Inter 14–24px, IBM Plex Mono raqamlar uchun
- Animatsiyalar: `smooth`, `fade-up`, `toast-in`

---

## PR yuborish

Batafsil git qoidalari: [`docs/GIT_WORKFLOW.md`](docs/GIT_WORKFLOW.md)

```bash
# 1. Har doim yangilang
git checkout main && git pull origin main

# 2. Branch — modul prefiksi bilan
git checkout -b academy/video-lessons

# 3. Faqat o'z papkangizda ishlang
# ...

# 4. Commit — prefiks bilan
git add src/modules/academy/
git commit -m "academy: video darslar integratsiyasi"

# 5. Push oldidan rebase
git fetch origin && git rebase origin/main
git push origin academy/video-lessons
```

PR shabloni avtomatik yuklanadi. `CODEOWNERS` review so'raydi.

### Modul prefikslari

`studio:` · `academy:` · `profile:` · `dashboard:` · `design-system:` ·
`shared:` · `app:` · `deploy:` · `docs:`

---

## Tekshirish ro'yxati

- [ ] `npm run build` xatosiz o'tadi
- [ ] Sektor `registry.ts` da ro'yxatga olingan
- [ ] `App.tsx` da render qilingan
- [ ] O'z store'i yaratilgan
- [ ] UI tokenlari buzilmagan
- [ ] Mobil ko'rinish tekshirilgan
- [ ] `README.md` yozilgan

---

## Savollar

Core UI jamoasi bilan bog'laning yoki issue oching.
