# Modullar (boshqa jamoalar)

Bu papkadagi modullar **boshqa jamoalar** tomonidan ishlab chiqiladi.
Core Studio jamoasi ularga **faqat o'z papkasida** yordam beradi.

| Modul | Papka | Jamoa |
|---|---|---|
| Akademiya | `academy/` | Ta'lim jamoasi |
| Profil | `profile/` | Backend jamoasi |
| Boshqaruv | `dashboard/` | Analytics |
| Dizayn tizimi | `design-system/` | Design Systems |

---

## Barcha modul uchun umumiy qoidalar

### ✅ Mumkin

- O'z papkangizda istalgan komponent/hook yozish
- `shared/ui.tsx` dagi komponentlardan foydalanish
- `shared/types.ts` ga **yangi** interfeys qo'shish
- `shared/api.ts` ga **yangi** endpoint funksiyasi qo'shish
- `registry.ts` dagi o'z modulingiz yozuvini yangilash
- `app/App.tsx` ga o'z sahifangizni ulash (PR bilan)

### ❌ Taqiqlangan

- Boshqa modul papkasiga tegish
- `src/studio/` ga tegish — **Core Studio hududi**
- `shared/` dagi mavjud proplarni o'zgartirish
- `app/App.tsx` dagi boshqa sahifa importlarini o'zgartirish
- `vercel.json`, `vite.config.ts`, `package.json` ni kelishmasdan o'zgartirish

---

## Modul yaratish shabloni

```
src/modules/<nom>/
├── <Nom>.tsx        # Asosiy sahifa komponenti
├── store.ts         # Zustand holati (o'z store'i)
├── data.ts          # Statik ma'lumotlar (ixtiyoriy)
├── components/      # Modulga xos komponentlar (ixtiyoriy)
└── README.md        # Modul hujjati
```

### Eksport nomi — PascalCase

```tsx
// src/modules/qc/Qc.tsx
export function Qc() {
  return <div>...</div>;
}
```

### Store — prefiks bilan

```ts
// src/modules/qc/store.ts
export const useQcStore = create<QcState>((set) => ({
  // ...
}));
```

---

## Modulni ulash (3 qadam)

### 1. Registry

```ts
// src/modules/registry.ts
{
  id: "qc",
  nom: "Sifat nazorati",
  holat: "faol",
  papka: "src/modules/qc/",
  kirish: "src/modules/qc/Qc.tsx",
  // ...
}
```

### 2. App.tsx — import va sahifa

```tsx
import { Qc } from "../modules/qc/Qc.tsx";

// type Sahifa ga qo'shish
type Sahifa = ... | "qc";

// NAV ga qo'shish
{ id: "qc", nom: "Sifat", ikon: "check" }

// render
{sahifa === "qc" && <Qc />}
```

### 3. Build tekshirish

```bash
npx tsc --noEmit
npm run build
```

---

## Dizayn qoidalari

Modullar `shared/ui.tsx` komponentlaridan foydalanadi:

```tsx
import { Card, Btn, Badge, Icon, Stat, ProgressBar, Alert, EmptyState } from "../../shared/ui.tsx";
```

### Ranglar — faqat tokenlar

| Token | Qiymat | Qo'llanish |
|---|---|---|
| `ink` | `#14161a` | Matn, sarlavha |
| `accent` | `#0f4c5c` | Asosiy aksent, tugma |
| `accent-soft` | `#e6f1f3` | Aksent fon |
| `gold` | `#b45309` | AI, XP |
| `paper` | `#faf9f7` | Sahifa fon |
| `surface` | `#f5f3ef` | Panellar |
| `line` | `#e9e6e0` | Hoshiyalar |
| `mute` | `#6b7076` | Ikkilamchi matn |

**Literal hex yozilmaydi** — Tailwind token klasslaridan foydalaning.

### O'lchamlar

- Karta radiusi: `rounded-2xl`
- Tugma: `rounded-full` (pill)
- Touch target: min `44px`
- Shrift: Inter 12–15px
- Raqamlar: `idx tnum` klassi

---

## Test qilish

```bash
# TypeScript
npx tsc --noEmit

# Build
npm run build

# Dev
npm run dev
```

Brauzerda: `http://localhost:5173` → modulingizni oching.

---

## Git

Batafsil: [`docs/GIT_WORKFLOW.md`](../../docs/GIT_WORKFLOW.md)

```bash
git checkout main && git pull
git checkout -b academy/video-lessons
# ... ish ...
git add src/modules/academy/
git commit -m "academy: video darslar qo'shildi"
git fetch origin && git rebase origin/main
git push origin academy/video-lessons
```
