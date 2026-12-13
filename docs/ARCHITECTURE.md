# ATELIER.OS — Arxitektura

## Jamoa taqsimoti

**AI Studio** — bizning asosiy modul. Qolgan to'rttasi boshqa jamoalarga tegishli,
lekin hozir ilovada to'liq ishlaydi.

| Modul | Papka | Egasi | Holat |
|---|---|---|---|
| **AI Studio** | `src/studio/` | Core Studio jamoasi | ✅ Faol |
| Academy | `src/modules/academy/` | Ta'lim jamoasi | ✅ Faol |
| Profile | `src/modules/profile/` | Backend / Platform | ✅ Faol |
| Dashboard | `src/modules/dashboard/` | Analytics | ✅ Faol |
| Design System | `src/modules/design-system/` | Design Systems | ✅ Faol |

Reestr: [`src/modules/registry.ts`](../src/modules/registry.ts)

---

## Papkalar

```
src/
├── studio/          ← BIZNING MODUL (faol)
│   ├── index.ts     # public API
│   ├── Studio.tsx   # ish maydoni
│   ├── config.ts    # sahna, asboblar
│   ├── store.ts     # Zustand
│   ├── data/        # matolar, lekalo
│   └── lib/         # geometriya, render
│
├── modules/         ← BOSHQA JAMOALAR
│   ├── registry.ts  # egalik va holat
│   ├── Modullar.tsx # jamoa taqsimoti sahifasi
│   ├── academy/
│   ├── profile/
│   ├── dashboard/
│   └── design-system/
│
├── app/             ← qobiq
│   ├── App.tsx      # 6 sahifa
│   ├── main.tsx
│   └── styles.css
│
├── shared/          ← modullararo qatlam
│   ├── ui.tsx       # 12 komponent
│   ├── types.ts
│   ├── api.ts
│   ├── tokens.ts
│   ├── uiStore.ts
│   ├── ErrorBoundary.tsx
│   └── cn.ts
│
└── assets/
```

---

## Bog'lanish qoidalari

```
app ──────────► studio (faqat index.ts orqali)
 │                │
 ├───────────────► modules (faqat registry va sahifalar)
 │                │
 └────────────────┴──────────► shared
```

- `shared` — hech kimga bog'lanmaydi
- `studio` — faqat `shared`
- `modules` — faqat `shared` (bir-biriga ham bog'lanmaydi)
- `app` — hammasini ulaydi

### Studio'ning tashqi aloqasi

Studio `modules/` ga bevosita bog'lanmaydi. Loyihani saqlash
`loyihaSaqlash` callback propi orqali `app/App.tsx` da ulanadi:

```tsx
<Studio loyihaSaqlash={(l) => loyihaQosh(l)} />
```

---

## Tashqi modulni ulash

1. `src/modules/registry.ts` da modul `holatini` `"bizniki"` ga o'zgartirish
2. `src/app/App.tsx` da import va sahifa qo'shish
3. Boshqa modullar kodiga tegish shart emas

---

## Ma'lumot oqimi (Studio)

```
Foydalanuvchi harakati
      ↓
Studio.tsx (handler)
      ↓
studio/store.ts (Zustand)  ←── yagona haqiqat manbai
      ↓                    ↘
lib/draw.ts (canvas)      shared/api.ts (ML hisob)
      ↓                    ↙
lib/geometry.ts       natija → docker
```

---

## Deploy

- **Frontend** → Vercel (`npm run build` → `dist`)
- **Backend** → Railway (`VITE_API_URL`)


---

## Jamoa bilan ishlash

Bir nechta jamoa bir vaqtda push qiladi. Batafsil:
[`GIT_WORKFLOW.md`](GIT_WORKFLOW.md)

### Hududlar

| Hudud | Papka | Kim o'zgartiradi |
|---|---|---|
| AI Studio | `src/studio/` | Faqat Core Studio |
| Qobiq | `src/app/` | Faqat Core Studio |
| Shared | `src/shared/` | Core (boshqalar faqat qo'shadi) |
| Modullar | `src/modules/<nom>/` | Faqat o'sha jamoa |

### Konflikt bo'lmasligi

Ikki jamoa bir vaqtda ishlasa — fayllari **hech qachon bir xil emas**.
Yagona umumiy fayllar: `registry.ts`, `shared/types.ts`, `shared/api.ts`,
`app/App.tsx` — bularga faqat **qo'shish** (mavjudini o'zgartirmaslik).

### Har safar

```bash
git pull origin main        # boshqalarning push ini olish
git checkout -b <modul>/... # o'z branch
# ish — faqat o'z papkangizda
git fetch origin && git rebase origin/main
git push
```
