# ATELIER.OS — Git hamkorlik qoidalari

Bir nechta jamoa bir vaqtda push qiladi. Bu hujjat konfliktlarni oldini oladi.

---

## Hududlar (kim nimani o'zgartiradi)

| Hudud | Papka | Egasi | Boshqalar |
|---|---|---|---|
| **AI Studio** | `src/studio/` | Core Studio | ❌ tegmaydi |
| Qobiq | `src/app/` | Core Studio | ❌ tegmaydi |
| Umumiy qatlam | `src/shared/` | Core Studio | ⚠️ faqat qo'shish |
| Akademiya | `src/modules/academy/` | Ta'lim jamoasi | ❌ |
| Profil | `src/modules/profile/` | Backend jamoasi | ❌ |
| Boshqaruv | `src/modules/dashboard/` | Analytics | ❌ |
| Dizayn tizimi | `src/modules/design-system/` | Design Systems | ❌ |

**Qoida:** o'z papkangizdan tashqariga faqat quyidagi hollarda yozasiz:
1. `registry.ts` — o'z modulingiz yozuvi
2. `shared/types.ts` — **yangi** interfeys qo'shish (mavjudini o'zgartirmasdan)
3. `shared/api.ts` — **yangi** endpoint funksiyasi qo'shish

---

## Branch strategiyasi

```
main                    ← production (Vercel avtomatik deploy)
 │
 ├── studio/...         ← Core Studio ishi
 ├── academy/...        ← Ta'lim jamoasi
 ├── profile/...        ← Backend
 ├── dashboard/...      ← Analytics
 └── design-system/...  ← Design Systems
```

### Branch nomlash

```
<modul>/<qisqa-tavsif>

studio/artboard-grid
academy/video-lessons
profile/jwt-auth
dashboard/kpi-api
design-system/dark-mode
```

---

## Ish jarayoni (har safar)

### 1. Boshlashdan oldin — tortib olish

```bash
git checkout main
git pull origin main
git checkout -b studio/yangi-asbob
```

> ⚠️ **Doim** `pull` qiling. Boshqa jamoa push qilgan bo'lsa, sizning
> lokal nusxangiz eski.

### 2. Faqat o'z papkangizda ishlang

```bash
# ✅ to'g'ri
git add src/studio/
git add src/modules/academy/

# ❌ noto'g'ri — boshqa jamoa hududi
git add src/modules/profile/
git add src/shared/ui.tsx
```

### 3. Commit xabari — modul prefiksi bilan

```bash
git commit -m "studio: 8 resize tutqichi qo'shildi"
git commit -m "academy: video darslar integratsiyasi"
git commit -m "profile: JWT autentifikatsiya"
```

Prefikslar: `studio:`, `academy:`, `profile:`, `dashboard:`, `design-system:`,
`shared:`, `app:`, `deploy:`, `docs:`

### 4. Push qilishdan oldin — yana tortib olish

```bash
git fetch origin
git rebase origin/main
```

Agar konflikt bo'lsa:
- Konflikt **sizning** papkangizda → o'zingiz hal qilasiz
- Konflikt **shared** yoki **app** da → Core Studio jamoasi bilan kelishasiz

### 5. Push va PR

```bash
git push origin studio/yangi-asbob
```

GitHub'da PR oching. `CODEOWNERS` avtomatik review so'raydi.

---

## Konfliktlar bo'lmagani uchun arxitektura

### Nega konflikt bo'lmaydi?

```
src/studio/          ← faqat Core Studio
src/modules/academy/ ← faqat Ta'lim jamoasi
src/modules/profile/  ← faqat Backend
...
src/shared/          ← kamdan-kam, faqat qo'shish
src/modules/registry.ts ← har kim o'z qatorini
```

Ikki jamoa bir vaqtda ishlasa, ularning fayllari **hech qachon bir xil emas**.

### Yagona umumiy nuqtalar

| Fayl | O'zgarish turi | Kim tasdiqlaydi |
|---|---|---|
| `src/modules/registry.ts` | Faqat o'z modul yozuvi | Core Studio |
| `src/shared/types.ts` | Faqat yangi interfeys | Core Studio |
| `src/shared/api.ts` | Faqat yangi funksiya | Core Studio |
| `src/app/App.tsx` | Yangi sahifa ulash | Core Studio |

---

## Boshqa jamoa push qilganda

### Vaziyat: ular `modules/profile/` ni o'zgartirdi

```bash
# sizning studio ishingiz himoyalangan
git pull origin main

# studio fayllari o'zgarmagan
git status
# → faqat src/modules/profile/ o'zgardi
```

### Vaziyat: ular `shared/types.ts` ga yangi interfeys qo'shdi

```bash
git pull origin main
# → types.ts da yangi qatorlar paydo bo'ldi
# → studio ishlashda davom etadi (faqat qo'shimcha)
```

### Vaziyat: ular `shared/ui.tsx` ni o'zgartirib, studio buzildi

```bash
# build tekshirish
npm run build

# xato bo'lsa — ularning PR ga izoh yozing:
# "shared/ui.tsx dagi Card propi o'zgardi, studio buzildi"
```

> **Qoida:** `shared/` dagi **mavjud** proplar va funksiyalar o'zgartirilmaydi.
> Faqat yangi qo'shiladi (backward compatible).

---

## Tekshirish ro'yxati (PR ochishdan oldin)

- [ ] `npx tsc --noEmit` — 0 xato
- [ ] `npm run build` — muvaffaqiyatli
- [ ] Faqat o'z papkam o'zgargan (`git status`)
- [ ] `main` bilan rebase qilingan
- [ ] Commit prefiksi to'g'ri (`studio:`, `academy:` ...)
- [ ] Skrinshot qo'shilgan

---

## Rollarni yangilash

Har bir jamoa o'z GitHub username ini `.github/CODEOWNERS` ga qo'shadi:

```
/src/modules/academy/   @talim-jamoa-username
/src/modules/profile/   @backend-username
```

Keyin PR avtomatik o'sha jamoadan review so'raydi.

---

## Favqulodda holat

### Studio buzildi, lekin boshqa jamoa push qildi

```bash
# 1. Oxirgi ishlaydigan commit ni topish
git log --oneline -10

# 2. Orqaga qaytish (faqat studio)
git checkout <commit> -- src/studio/

# 3. Build tekshirish
npm run build

# 4. Yangi commit
git commit -m "studio: shared o'zgarishidan keyin tiklandi"
```

### Vercel deploy buzildi

```bash
# lokal build
npm run build

# xato qaysi modulda?
# → o'sha jamoa bilan bog'laning
```

---

## Deploy tartibi

| Qadam | Kim | Nima |
|---|---|---|
| 1 | Har bir jamoa | O'z PR ini merge qiladi |
| 2 | GitHub Actions | `npm run build` tekshiradi |
| 3 | Vercel | `main` push → avtomatik deploy |
| 4 | Core Studio | Deploy holatini tekshiradi |

> `main` ga push = production deploy. Shuning uchun:
> **faqat build o'tgan PR merge qilinadi.**


---

## CI — avtomatik himoya

Har push va PR da GitHub Actions ishlaydi: `.github/workflows/ci.yml`

| Qadam | Nima tekshiradi |
|---|---|
| `npx tsc --noEmit` | TypeScript xatolari |
| `node scripts/check-three.mjs` | Three.js readonly property xatosi |
| `npm run build` | Production build |

**Qoida:** CI yashil bo'lmasa — PR merge qilinmaydi.

### Three.js readonly xatosi

Three.js'da `position`, `rotation`, `scale`, `quaternion`, `matrix` —
**read-only**. Ularni `Object.assign` bilan yozib bo'lmaydi:

```js
// ❌ Brauzerda crash: "Attempted to assign to readonly property"
Object.assign(light, { position: new THREE.Vector3(5, 12, 8) });

// ✅ To'g'ri
light.position.set(5, 12, 8);
```

Bu xato build dan o'tadi, lekin **brauzerda butun sahifani yiqitadi**.
Shuning uchun `scripts/check-three.mjs` har push da tekshiradi.

### Boshqa tez-tez uchraydigan runtime xatolar

| Xato | Sabab | Yechim |
|---|---|---|
| `Rendered fewer hooks than expected` | Hook'dan keyin erta `return` | Barcha hook'lar komponent boshida |
| `Attempted to assign to readonly property` | `Object.assign` + Three.js prop | `.position.set()` |
| `Cannot read properties of undefined` | Eski `localStorage` | Versiya + validatsiya |
| Oq ekran | ErrorBoundary ichida xato | `XatolikChegarasi` bilan o'rash |

---

## Favqulodda: production crash

```bash
# 1. Oxirgi ishlaydigan commit
git log --oneline -10

# 2. Sog'lom commit ni tekshirish
git checkout <commit>
npm ci && npx tsc --noEmit && npm run build

# 3. Revert (yangi commit bilan)
git revert <buzilgan-commit>
git push origin main          # Vercel avtomatik qayta deploy qiladi
```

> **Muhim:** `git push --force` main ga ishlatilmaydi — boshqa jamoalarning
> ishini o'chirib yuboradi. Faqat `git revert`.
