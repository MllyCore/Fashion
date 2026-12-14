# ATELIER.OS — Ishlab chiqarish moduli
# KOD SIFATI VA ARXITEKTURA HISOBOTI

**Sana:** 2026-12-13
**Branch:** `arena/5f9896f6-fashion` (commit `459586f`)
**Tekshirilgan hajm:** 5 388 satr (server 2 935 · UI 2 453 · shared 453)
**Deploy:** `dpl_E9y4Ym4yV5uADXJBJEWT2ZRPr2fz` — READY

---

## 0. Xulosa — bir sahifada

| Ko'rsatkich | Baho | Izoh |
|---|---|---|
| **Qatlamlar ajratilishi** | **A** | shared → domain → saqlash → router → UI. Buzilish yo'q |
| **Tip xavfsizligi** | **A−** | `tsc --strict` toza; 6 ta `any` — faqat `pg` Pool uchun |
| **SQL xavfsizligi** | **A** | 100% parametrlashtirilgan, dinamik SQL yo'q |
| **Test qamrovi (server)** | **B+** | 141 E2E, lekin unit test yo'q |
| **Fayl hajmi / modullik** | **D** | `api/ish.ts` 1 073 satr, `sahifalar.tsx` 1 088 satr |
| **Xatolarni boshqarish** | **B** | Markaziy `try/catch` bor, lekin retry/backoff yo'q |
| **Hujjatlashtirish** | **A−** | Har faylda "nima uchun" izohi; halol chegaralar yozilgan |
| **Umumiy** | **B+** | Ishlab chiqarishga yaroqli, lekin 3 ta refaktor shart |

**Eng katta muammo:** `api/ish.ts` — 1 073 satrlik yagona router. 14 ta resurs,
60+ endpoint, bitta `try/catch` ichida. Bu **texnik qarz**, lekin
funksional xato emas — hammasi ishlaydi va sinovdan o'tgan.

---

## 1. Arxitektura

### 1.1 Qatlamlar

```
┌─────────────────────────────────────────────────────────────┐
│  UI (React)                                                 │
│  Ishlab.tsx · sahifalar.tsx · QrSahifa.tsx                  │
│  • Faqat ko'rsatish va yuborish                             │
│  • Hisob-kitob YO'Q — hammasi serverda                      │
└────────────────────────┬────────────────────────────────────┘
                         │ src/modules/ishlab/api.ts (tip xavfsiz klient)
┌────────────────────────▼────────────────────────────────────┐
│  Router — api/ish.ts (1 073 satr)                           │
│  • Auth/ruxsat · validatsiya · HTTP kodlar · audit          │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│  Domen — api/_lib/domain.ts (453 satr, SOF)                 │
│  • Biznes qoidalari: bosqich ketma-ketligi, sifat yig'indisi│
│  • `node:crypto` dan boshqa hech narsa import qilmaydi      │
│  • Baza, HTTP, env — hech birini bilmaydi ✅                │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│  Infratuzilma                                               │
│  saqlash.ts (430) · fayllar.ts (275) · auth.ts (171)        │
│  · zavod.ts (311)                                           │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│  Shartnoma — src/shared/ishlab.ts (453 satr)                │
│  • HECh QANDAY import yo'q (tekshirilgan) ✅                │
│  • Rollar, harakatlar, tiplar, yordamchilar                 │
│  • Server ham, brauzer ham bir xil o'qiydi                  │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Nima **to'g'ri** qilingan

**✅ Yagona shartnoma (`src/shared/ishlab.ts`)**

453 satr, **nol import**. Rollar jadvali (`HARAKATLAR`), holat o'tishlari
(`TOPSHIRIQ_OTISHLAR`), bosqichlar (`STANDART_BOSQICHLAR`) — hammasi bir joyda.
Server ham, brauzer ham bir xil faylni o'qiydi, ya'ni **qoidalar ikki nusxaga
ajralmaydi**. Bu eng muhim arxitektura qarori.

```typescript
// Server (api/_lib/domain.ts)
export function bosqichgaOt(...) { /* shu jadval bo'yicha */ }

// Brauzer (Ishlab.tsx)
{(TOPSHIRIQ_OTISHLAR[t.holat] ?? []).map((h) => (
  <Btn disabled={!otishRuxsat(t.holat, h)} ... />
))}
```

Brauzer tugmani **ko'rsatadi**, server esa **qaror qiladi**. Ikkovi bir manbadan.

**✅ Domen qatlami sof (`domain.ts`)**

Tashqi importlar: faqat tiplar + `randomUUID`. Baza ham, HTTP ham, env ham yo'q.
Bu degani — bu faylni **unit test bilan** tekshirish oson (hozircha qilinmagan,
3.2 ga qarang).

**✅ Protokol mantiqi bitta joyda**

Eski `api/zavod.ts` va yangi `api/_lib/zavod.ts` bir protokolni ishlatadi
(5 qism nomi, 45 s timeout, Idempotency-Key). `zavodgaUzat()` yadro sifatida
ajratilgan, `export default` esa uni chaqiradi. Ikki nusxa **ajralib ketmaydi** —
bu aniq to'g'ri qaror.

**✅ Saqlash abstraktsiyasi (`saqlash.ts` + `fayllar.ts`)**

`Baza` va `Xotira` — bitta interfeys. `DATABASE_URL` bo'lmasa avtomatik
xotiraga tushadi, UI buni ochiq ko'rsatadi (`saqlash: "xotira"`).
`fayllar.ts` da ham xuddi shunday — S3 qo'shish uchun **faqat yangi klass**
yoziladi, chaqiruvchi kod o'zgarmaydi.

**✅ "Hisob-kitob UI'da emas" tamoyili**

Ombor qoldig'i, brak foizi, kechikkan partiya — hammasi serverda. UI faqat
ko'rsatadi. Bu hisobotlardagi soxta raqam muammosini **ildizidan** yo'q qiladi.

### 1.3 Arxitektura **muammolari**

#### 🔴 A1. `api/ish.ts` — 1 073 satr, 14 resurs, bitta funksiya

```
1 073 satr          ← chegara 400
  14 resurs         ← topshiriq, partiya, sifat, ombor, jonatish,
                       qr, hisobot, audit, xodimlar, bosqichlar,
                       fayl, zavod, demo, salomatlik
  60+ endpoint
   1 try/catch      ← butun faylni qamrab oladi
```

Router shunday ko'rinadi:

```typescript
if (yol === "topshiriq") { ...340 satr... }
if (yol === "partiya")   { ...180 satr... }
if (yol === "ombor")     { ...90 satr... }
```

**Nega bu muammo:**

1. **O'qish qiyin** — yangi dasturchi kerakli joyni topish uchun 1 000 satr
   varaqlaydi.
2. **Merge konflikti** — ikki dasturchi ikki resursga tegса ham, bitta fayl
   uchun konflikt chiqadi.
3. **Test qilish qiyin** — funksiyani ajratib bo'lmaydi, faqat HTTP orqali.
4. **Xato izlash qiyin** — bitta `try/catch` xatoni qaysi resursdan kelganini
   aytmaydi.

**Yechim (taxminiy 2 soat ish):**

```
api/ish.ts              →  120 satr (faqat router + query)
api/marshrutlar/
  ├─ topshiriq.ts       →  340
  ├─ partiya.ts         →  180
  ├─ sifat.ts           →  110
  ├─ ombor.ts           →   90
  ├─ jonatish.ts        →  110
  ├─ fayl.ts            →   90
  ├─ xodim.ts           →   80
  └─ boshqa.ts          →   60
```

Har marshrut: `export default async function (req, res, s, db)`.
Router ularni `yol` bo'yicha chaqiradi. **142 test o'zgarmaydi** — chunki API
shartnomasi bir xil qoladi.

#### 🟠 A2. `sahifalar.tsx` — 1 088 satr, 7 sahifa bitta faylda

Bir xil muammo, UI tomonida. `Partiyalar`, `Sifat`, `Ombor`, `Jonatishlar`,
`HisobotSahifa`, `AuditSahifa`, `Sozlamalar` — hammasi bitta faylda.
`Sozlamalar` funksiyasi 101 satr, `Partiyalar` 102 satr.

**Yechim:** `sahifalar/` papkasi, har sahifa alohida fayl. `ui-qism.tsx` allaqachon
ajratilgan — bu to'g'ri boshlanish.

#### 🟠 A3. UI'da `Topshiriqlar` 620 satrlik fayl ichida

`Ishlab.tsx` da: kirish + topshiriqlar + yangi topshiriq formasi + topshiriq
oynasi + zavod bloki. `YangiTopshiriq` — 130 satr, `TopshiriqOyna` — 140 satr.

**Yechim:** `topshiriq/` papkasi: `royxat.tsx`, `yangi.tsx`, `oyna.tsx`, `zavod.tsx`.

#### 🟡 A4. Takroriy UI kodi

Yaxshi tomon: `Oyna`, `Maydon`, `Fakt`, `KIRISH` — `ui-qism.tsx` ga chiqarilgan
✅.

Lekin qolgan takror:

| Naqsh | Necha marta | Joy |
|---|---|---|
| `const [band, setBand] = useState(false)` + `try/finally` | 8 | har forma |
| Xato ko'rsatish: `setXato(xatoMatni(e))` | 14 | har forma |
| `useEffect(() => { void yukla(); }, [yukla])` | 9 | har sahifa |

Bu **`useApi` hook** bilan hal qilinadi:

```typescript
function useApi<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [d, setD] = useState<T | null>(null);
  const [xato, setXato] = useState("");
  const [band, setBand] = useState(false);
  // ... yagona joyda
}
```

8 ta forma va 9 ta sahifa qisqaradi — taxminan **180 satr** olib tashlanadi.

#### 🟡 A5. Xatolik chegaralari va retry

`api/ish.ts` da bitta `try/catch` — bu **yaxshi** (500 hech qachon
boshqarilmay qolmaydi). Lekin:

- **Retry/backoff yo'q** — baza bir sekundga uzilsa, so'rov butunlay yiqiladi;
- **Timeout yo'q** — baza javob bermasa, Vercel 60 s kutadi (foydalanuvchi kutadi);
- **Structured logging yo'q** — `console.error` matn, JSON emas. Vercel'da
  filtrlash qiyin.

#### 🟡 A6. Tiplar orasidagi "bo'shliq"

`Topshiriq` interfeysi `zavodOrderId` maydonini **bilmaydi**, lekin
`api/ish.ts` uni yozadi, UI esa `as Topshiriq & { zavodOrderId?: string }`
bilan o'qiydi. **3 joyda** shu cast takrorlangan.

**Yechim:** shartnomaga qo'shish:

```typescript
export interface Topshiriq {
  // ...
  /** Factory Ops qaytargan ish raqami (yuborilgandan keyin) */
  zavodOrderId?: string;
  zavodYuborilganVaqt?: string;
  zavodHolati?: ZavodHolat;
  zavodIshHolati?: string;
}
```

Bu **xato manbai** — tip yolg'on gapiryapti, cast esa uni yashiryapti.

---

## 2. Kod sifati — o'lchovlar

### 2.1 Fayl hajmi

| Fayl | Satr | Baho |
|---|---|---|
| `api/ish.ts` | **1 073** | ❌ 2.7× chegara |
| `src/modules/ishlab/sahifalar.tsx` | **1 088** | ❌ 2.7× chegara |
| `src/modules/ishlab/Ishlab.tsx` | 620 | ❌ 1.5× chegara |
| `src/modules/ishlab/api.ts` | 515 | ⚠️ |
| `api/_lib/domain.ts` | 453 | ⚠️ |
| `src/shared/ishlab.ts` | 453 | ✅ (bir shartnoma uchun qabul) |
| `api/_lib/saqlash.ts` | 430 | ⚠️ |
| `api/_lib/zavod.ts` | 311 | ✅ |
| `api/_lib/fayllar.ts` | 275 | ✅ |
| `api/zavod.ts` | 222 | ✅ |
| `api/_lib/auth.ts` | 171 | ✅ |
| `QrSahifa.tsx` | 146 | ✅ |
| `ui-qism.tsx` | 84 | ✅ |

**Mezon:** 400 satr — sog'lom chegara. 3 ta fayl buzadi.

### 2.2 Funksiya uzunligi

| Funksiya | Satr | Fayl |
|---|---|---|
| `YangiTopshiriq` | 130 | Ishlab.tsx |
| `Partiyalar` | 102 | sahifalar.tsx |
| `Sozlamalar` | 101 | sahifalar.tsx |
| `HisobotSahifa` | 96 | sahifalar.tsx |
| `Ishlab` | 90 | Ishlab.tsx |

**Mezon:** 50 satr. Beshtasi ham buzadi. Lekin — bu **React komponentlari**
(JSX bilan), ular uchun 80–100 norma. Formal buzilish, amaliy muammo emas.

### 2.3 Tip xavfsizligi

```
tsc --noEmit (src + api):   ✅ 0 xato
tsconfig:                   strict, noUnusedLocals, noUnusedParameters
```

`any` ishlatilishi — **6 ta**, hammasi asosli:

```typescript
// api/_lib/saqlash.ts:204, fayllar.ts:103
private pool: any;   // `pg` paketi tiplari ixtiyoriy bog'liqlik
```

Agar `@types/pg` devDependency qilib qo'shilsa, bu 2 ta `any` yo'qoladi.
**Tavsiya:** qo'shish.

**`as` cast'lar:** 12 ta. Shundan 3 tasi — `Topshiriq & { zavodOrderId }`,
bu **arxitektura bo'shlig'i** (A6). Qolgani qabul qilinadi (query string,
JSON parse).

### 2.4 Takrorlash

| Ko'rsatkich | Qiymat |
|---|---|
| Umumiy satr | 5 388 |
| Takrorlangan UI naqshi | ~180 satr (3.3%) |
| Nusxalangan biznes mantiqi | **0** ✅ |

**Muhim:** biznes qoidalari (bosqich, sifat, ombor, jo'natish) **hech qayerda
takrorlanmaydi**. Bu eng katta sifat yutug'i.

### 2.5 Nolmlanish va tozalash

| Naqsh | Holat |
|---|---|
| `useEffect` tozalash (`return () => ...`) | ✅ 19/19 joyda |
| `AbortController` (zavod fetch) | ✅ 45 s timeout |
| Memory leak (interval, listener) | ✅ topilmadi |
| `console.log` prod kodda | 4 ta — hammasi `console.error`/`warn`, izchil |

### 2.6 Izohlar

**Namunali.** Har faylda "nima uchun" izohi bor, "nima" emas:

```typescript
/* Idempotentlik: bir xil SHA bo'lsa qayta yozmaymiz */
```

```typescript
/**
 * ⚠️ HALOL CHEGARA: ishlab chiqarishda **S3/R2** kerak. Baza ichida
 * 50 MB fayllar saqlash PostgreSQL uchun to'g'ri yechim emas (vacuum,
 * backup hajmi, WAL). Kodda `S3` uchun joy qoldirilgan, lekin
 * amalga oshirilmagan — buni yozib qo'yamiz, yashirmaymiz.
 */
```

Bu — **professional daraja**. Ko'p loyihalarda bunday halollik yo'q.

---

## 3. Testlar

### 3.1 Nima bor

```
bash scripts/test-hammasi.sh   →   141/141 ✅
```

| To'plam | Soni | Nima tekshiriladi |
|---|---|---|
| **A — asosiy API** | 98 | auth (401/403/soxta token), topshiriq (holat o'tishlari, sabab majburiy), partiya (bosqich sakrashi 409), sifat (yig'indi≠400), ombor (manfiy ogoh), jo'natish (qisman 50+40), QR (maxfiy ma'lumot chiqmaydi), hisobot (delta), audit, rollar |
| **B — zavod** | 43 | fayl yuklash, JobReceipt, audit, takroriy himoya, 401/422/413, Idempotency-Key |

**Bu yaxshi:** haqiqiy HTTP orqali, haqiqiy xotira rejimida, toza server bilan.
Testlar **idempotent** (delta usuli — `BAZA_HOLAT`).

### 3.2 Nima **yo'q**

#### 🔴 T1. Unit test yo'q — `domain.ts` uchun

`domain.ts` — sof funksiyalar, 453 satr. Unit test **eng arzon** bo'lardi:

```typescript
// Yo'q, lekin kerak
describe("bosqichgaOt", () => {
  it("sakrashni rad etadi", () => { ... });
  it("orqaga qaytishni rad etadi", () => { ... });
});
```

Hozir bu qoidalar faqat **E2E orqali** sinaladi — ya'ni har safar server
ko'tarish kerak. Unit test bilan 50 ms da 40 ta holat sinaladi.

#### 🔴 T2. Poyga holati (race condition) sinalmagan

Bu **haqiqiy xato** — men uni qo'lda topdim (xavfsizlik hisobotida batafsil).
E2E testlar ketma-ket ishlaydi, parallel emas. Shu sababli poyga ko'rinmadi.
**Test qo'shilishi shart.**

#### 🟡 T3. Yuklama (load) testi yo'q

Bitta Vercel Function instansiyasi qancha so'rov ko'taradi? Noma'lum.
Fayl yuklash 50 MB bo'lsa, xotira yetadimi? Noma'lum.

#### 🟡 T4. Brauzer testi yo'q

Sandboxda Chromium yo'q — bu **muhit cheklovi**, kod aybi emas. Lekin
klik/scroll/modal **hech qachon** sinalmagan.

### 3.3 Baholash

| Tur | Holat | Baho |
|---|---|---|
| E2E (API) | 141 test, haqiqiy HTTP | **A−** |
| Unit (domen) | 0 | **F** |
| Integratsiya (zavod) | 43 test, mock bilan | **B+** |
| Brauzer | 0 | **F** (muhit cheklovi) |
| Yuklama | 0 | **F** |

---

## 4. Unumdorlik

### 4.1 Aniqlangan muammolar

#### 🟠 P1. Har so'rovda `CREATE TABLE IF NOT EXISTS` tekshiruvi

```typescript
private async init() {
  if (this.tayyor) return;
  await this.pool.query(`CREATE TABLE IF NOT EXISTS ...`);  // 8 jadval
  this.tayyor = true;
}
```

**Yaxshi:** `tayyor` bayrog'i bor — sovuq startda bir marta ishlaydi ✅

**Lekin:** Vercel'da har **instansiya** uchun alohida. 10 instansiya = 80 ta
`CREATE TABLE` (Postgres ularni tez qaytaradi, lekin baribir ortiqcha).

**Yechim:** migratsiya skripti (`scripts/migrate.mjs`), `init()` dan olib tashlash.

#### 🟠 P2. `xodimlar()` — to'liq jadval

```typescript
// api/ish.ts:143 — birinchi kirishni aniqlash uchun
const xodimlar = await db.xodimlar();   // HAMMA xodim
if (xodimlar.length === 0) { /* birinchi = admin */ }
```

Xodim 10 000 bo'lsa — 10 000 yozuv o'qiladi, faqat "bormi yo'qmi" uchun.

**Yechim:**
```typescript
const bor = await db.xodimBormi();   // SELECT 1 ... LIMIT 1
```

#### 🟡 P3. Pagination yo'q

| Endpoint | Hozir | Muammo |
|---|---|---|
| `topshiriq` | barchasi | 10 000 topshiriqda 10 000 yozuv |
| `partiya` | barchasi (arxivsiz) | |
| `ombor` | barcha yozuvlar + hisoblash | |
| `audit` | `LIMIT 300` ✅ | yagona cheklangan |

**Yechim:** `?limit=50&offset=0` + `X-Jami` sarlavhasi. UI'da "ko'proq yuklash".

#### 🟡 P4. Ombor qoldig'i har so'rovda qayta hisoblanadi

```typescript
const qoldiqlar = qoldiqHisobla(await db.omborYozuvlari());
```

10 000 yozuvda har `GET /ombor` — 10 000 ta iteratsiya. **Kesh yo'q.**

**Yechim (ishlab chiqarish uchun):** materiallashtirilgan ko'rinish yoki
`qoldiq` jadvali + trigger. Hozircha 10 000 gacha muammo emas.

### 4.2 Yaxshi tomonlar

| Narsa | Holat |
|---|---|
| SQL indekslar | ✅ `fayl_sha_idx`, `partiya.qr_token` |
| `qc.filter` bilan kerakli maydonlar | ✅ |
| `LIMIT` auditda | ✅ |
| Rasm inline (1 fayl HTML) | ⚠️ 2.88 MB — katta, lekin build strategiyasi shunday |

---

## 5. Xavfsizlik — qisqacha (batafsil: 2-hisobot)

Kod sifati nuqtai nazaridan, **asosiy muammo** — xavfsizlik talablari
**hujjatlashtirilgan, lekin amalga oshirilmagan**:

| Talab | Kod izohida | Amalda |
|---|---|---|
| `ATELIER_SIR` majburiy | ✅ yozilgan | ❌ bo'lmasa tasodifiy |
| Rate limit | ❌ yo'q | ❌ yo'q |
| `/api/zavod` auth | ❌ yo'q | ❌ yo'q |
| Magic byte tekshiruv | ❌ yo'q | ❌ yo'q |

Bu **kod sifati** muammosi ham: izoh "kerak" deydi, kod qilmaydi. Eng yomoni —
izoh borligi uchun "qilingan" deb o'ylash.

---

## 6. Tavsiyalar — ustuvorlik bo'yicha

### P0 — ishlab chiqarishdan **oldin** (taxminan 6 soat)

| # | Ish | Fayl | Vaqt |
|---|---|---|---|
| 1 | `/api/zavod` ga autentifikatsiya | `api/zavod.ts` | 40 min |
| 2 | `ATELIER_SIR` majburiy + fail-fast | `api/_lib/auth.ts` | 20 min |
| 3 | Ombor/jo'natish poygasini tuzatish (tranzaksiya) | `api/ish.ts`, `saqlash.ts` | 2 soat |
| 4 | Rate limit (auth + yuklash) | `api/_lib/auth.ts` | 1 soat |
| 5 | `zavodOrderId` ni shartnomaga qo'shish | `src/shared/ishlab.ts` | 15 min |
| 6 | Magic byte tekshiruvi | `api/_lib/fayllar.ts` | 45 min |

### P1 — keyingi sprint (taxminan 8 soat)

| # | Ish | Vaqt |
|---|---|---|
| 7 | `api/ish.ts` ni 8 marshrutga bo'lish | 3 soat |
| 8 | `sahifalar.tsx` ni 7 faylga bo'lish | 2 soat |
| 9 | `useApi` hook — 180 satr takror yo'qoladi | 1.5 soat |
| 10 | `domain.ts` uchun unit testlar (40 ta) | 1.5 soat |

### P2 — texnik qarz (taxminan 10 soat)

| # | Ish | Vaqt |
|---|---|---|
| 11 | Pagination (topshiriq, partiya, ombor) | 2 soat |
| 12 | Migratsiya skripti — `init()` dan chiqarish | 1.5 soat |
| 13 | `@types/pg` — 2 ta `any` yo'qoladi | 15 min |
| 14 | Structured logging (JSON) | 1 soat |
| 15 | Poyga testini E2E'ga qo'shish | 1 soat |
| 16 | `Ishlab.tsx` ni 4 faylga bo'lish | 1.5 soat |
| 17 | Yuklama testi (k6 yoki autocannon) | 2 soat |
| 18 | `db.xodimBormi()` — P2 muammosi | 30 min |

**Jami P0: 6 soat · P1: 8 soat · P2: 10 soat = 24 soat**

---

## 7. Baholash jadvali — batafsil

| Mezon | Baho | Dalil |
|---|---|---|
| **Ajratish (separation)** | A | `shared` nol import; `domain` sof; UI'da hisob yo'q |
| **Yagona manba** | A | Rol jadvali, holat o'tishlari — bir joyda |
| **Tip xavfsizligi** | A− | 0 tsc xato, 6 `any` (asosli), 3 keraksiz `as` |
| **Nomlash** | A | O'zbekcha, izchil: `topshiriqYarat`, `partiyaTop`, `xatoMatni` |
| **Fayl hajmi** | D | 3 fayl 2.7× chegaradan oshgan |
| **Funksiya hajmi** | C | 5 funksiya 100+ satr (React uchun norma) |
| **Takrorlanish** | B+ | Biznes mantiq 0, UI naqshi 180 satr |
| **Xato boshqarish** | B | Markaziy catch, lekin retry/timeout yo'q |
| **Testlar** | B | 141 E2E, 0 unit, 0 yuklama |
| **Hujjatlar** | A− | Har faylda "nima uchun", halol chegaralar |
| **Xavfsizlik ongi** | B | Imzo, RBAC, maxfiylik — yaxshi; rate limit, auth yo'q joyda |
| **Umumiy** | **B+** | Yaroqli, 6 soatlik P0 bilan **A−** ga chiqadi |

---

## 8. Yakuniy xulosa

**Kuchli tomonlar:**

1. **Yagona shartnoma** — server/brauzer bir manbadan o'qiydi. Bu kam uchraydi.
2. **Domen sof** — biznes qoidalar HTTP va bazadan ajratilgan.
3. **Hisob-kitob serverda** — soxta raqam muammosi ildizidan yo'q.
4. **Halol hujjatlar** — chegaralar yashirilmagan.
5. **141 E2E test** — haqiqiy HTTP, toza server.

**Zaif tomonlar:**

1. **`api/ish.ts` 1 073 satr** — eng katta texnik qarz.
2. **Unit test yo'q** — sof mantiq E2E orqali sinaladi (sekin).
3. **Poyga holati** — ombor qoldig'i manfiy bo'lishi mumkin (haqiqiy xato).
4. **Pagination yo'q** — ma'lumot o'ssa sekinlashadi.
5. **Fayl hajmi** — 3 fayl me'yordan 2.7× oshgan.

**Xulosa:** kod **professional darajada yozilgan** — izchil nomlash, toza
qatlamlar, halol izohlar. Asosiy qarz — **modullashtirish** (fayllar juda katta)
va **test piramidasi** (faqat E2E qatlami). Ikkalasi ham **funksional xato emas**,
balki **texnik qarz** — 24 soatlik ish bilan hal qilinadi.

P0 bandlari (6 soat) bajarilsa, modul **ishlab chiqarishga tayyor** deb
hisoblash mumkin.
