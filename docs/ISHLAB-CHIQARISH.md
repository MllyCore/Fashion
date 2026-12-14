# Ishlab chiqarish moduli — server va zavod integratsiyasi

Bu hujjat **nima ishlaydi, nima ishlamaydi va nima uchun** — yashirmasdan.

Oxirgi yangilanish: 2026-12-13.

## 1. Umumiy oqim

```
Topshiriq yaratish      →  fayl yuklash (serverda saqlanadi)
        │
        ├─ yuklangan fayllar: job.json · preview.pdf · cut.dxf · ...
        │
        ▼
Holat: yangi → ko'rib chiqildi → qabul qilindi
        │
        ▼
Zavodga yuborish        →  server paketni yasaydi (multipart)
        │                  X-API-Key faqat serverda
        ▼
Factory Ops             →  JobReceipt { id, holat, qabul, files }
        │
        ▼
Topshiriqda saqlanadi   →  zavodOrderId · zavodHolati · audit
```

**Muhim:** zavodga yuborish **faqat** qabul qilingan topshiriq uchun ochiladi.
Takroriy yuborish bloklanadi (`zavodOrderId` yoki audit yozuvi bo'lsa).

## 2. Fayl saqlash — `api/_lib/fayllar.ts`

Ikki orqa tomon, bitta interfeys:

| Rejim | Qachon | Xususiyat |
|---|---|---|
| `baza` | `DATABASE_URL` bor | Postgres `bytea`, SHA-256 idempotentlik, 50 MB gacha |
| `xotira` | `DATABASE_URL` yo'q | Demo rejim, qayta ishga tushiрishda yo'qoladi |

API javobi `saqlash` maydonini qaytaradi — UI buni ko'rsatadi.

**⚠️ Ishlab chiqarish chegarasi:** 50 MB gacha fayllarni `bytea` ichida
saqlash PostgreSQL uchun to'g'ri yechim **emas** (WAL hajmi, vacuum, backup
vaqti). Katta hajm uchun S3/R2 kerak. Kodda `FaylSaqlash` interfeysi
ajratilgan — S3 qo'shish uchun faqat yangi klass yoziladi, chaqiruvchi
kod o'zgarmaydi. Bu **hali yozilmagan**.

## 3. Zavodga yuborish — `api/_lib/zavod.ts`

### Protokol (Factory Ops qabul qiladigan shakl)

```
POST {FACTORY_URL}{FACTORY_PATH}          → /api/v1/jobs
X-API-Key: <FACTORY_API_KEY>
Idempotency-Key: <topshiriq + fayl SHA>
X-Designer-Id: <xodim id>
X-Department: atlier-os
Content-Type: multipart/form-data

Qismlar (boshqa hech narsa qabul qilinmaydi):
  job        .json   MAJBURIY — JobSheet
  preview    .pdf|.svg  MAJBURIY
  cut        .dxf|.plt  MAJBURIY (20 tagacha)
  source     .cdr|.ai|.eps|.psd  ixtiyoriy
  thumbnail  .png    ixtiyoriy
```

### Xato kodlari (mock bilan tasdiqlangan)

| Kod | Ma'nosi | Bizning javob |
|---|---|---|
| 401 | kalit noto'g'ri | `xato` — «Zavod API kalitini rad etdi» |
| 422 | job JSON / job sheet / format xato | `radEtildi` — server xabari |
| 413 | 50 MB dan oshdi | `radEtildi` |
| 507 | kvota tugagan | `radEtildi` |
| 200 + `ogohlantirish` | qabul, lekin ogohlantirish | `qabulQilindi` + ogohlantirishlar |
| timeout 45 s | javob yo'q | `xato` — «45 sekundda javob bermadi» |

### Nima uchun `api/zavod.ts` bilan bir mantiq

`api/zavod.ts` — eski yo'l: brauzer `ZavodOynasi` dan paket yasab yuboradi,
serverda iz qolmaydi. Yangi oqim **serverda** paket yasaydi.

Ikkalasida protokol bir xil bo'lishi shart, shuning uchun qoidalar
takrorlanmaydi: fayl → qism nomi xaritasi (`qismNomi`) va yuborish
mantig'i **bitta joyda**. `api/zavod.ts` o'zining `default` handler'ini
saqlaydi (eski UI buzilmasin), lekin yadro `zavodgaUzat` funksiyasida.

## 4. Sinov — nima tasdiqlangan, nima yo'q

### ✅ Tasdiqlangan: `bash scripts/test-hammasi.sh` → **141 tekshiruv**

```
SINOV A: asosiy API (98)     — auth, topshiriq, partiya, sifat, ombor, jo'natish, QR, hisobot, audit, rollar
SINOV B: zavod (43)          — fayl yuklash, JobReceipt, audit, takroriy himoya, 401/422 holatlari, Idempotency-Key
```

Har sinov **toza server** bilan boshlanadi. Sababi: birinchi kirgan
foydalanuvchi admin bo'ladi — server xotirasi saqlansa ikkinchi sinov
403 oladi.

Mock zavod (`scripts/mock-zavod.mjs`) haqiqiy protokolni takrorlaydi:
`401`, `422` (job/preview/cut/format/sizes), `413`, `Idempotency-Key`,
JobReceipt shakli. Bu **protokol** sinovi.

### ✅ Tasdiqlangan: Vercel deploy

```
dpl_E9y4Ym4yV5uADXJBJEWT2ZRPr2fz   READY   branch: arena/5f9896f6-fashion
lambdaRuntimeStats: nodejs: 3      → uch Function: gemini, ish, zavod
Build: 149 modul, dist/index.html 2,878.46 kB (gzip 1,469.13 kB)
```

Birinchi urinish `[BUILD_FAILED] Unhandled type: "TemplateLiteral"` bilan
yiqilgan edi. Sabab: Vercel `config` eksportini **statik AST** bilan
o'qiydi va faqat literal qabul qiladi — `bodyParser.sizeLimit` da
template literal bor edi. Tuzatildi (`api/ish.ts` → `config = { maxDuration: 60 }`).

### ❌ Tasdiqlanmagan: haqiqiy zavodga ulanish

Sandboxdan `54-206-19-175.sslip.io` ga chiqish **bloklangan**
(`curl` → HTTP 000, `OpenSSL SSL_connect: SSL_ERROR_SYSCALL`). Shu sababli:

- haqiqiy `X-API-Key` bilan **muvaffaqiyatli** yuborish sinalmagan;
- prod URL'ga `curl` ham ishlamaydi (`SSL_ERROR_SYSCALL`) — **brauzer orqali** tekshirish kerak;
- zavodning haqiqiy javob shakli mock bilan bir xilligi **taxmin**;
- TLS, DNS, tarmoq yo'li — sinalmagan.

**Buni «tayyor» deb hisoblash NOTO'G'RI.** Deploydan keyin birinchi
haqiqiy topshiriqni yuborib, `Zavod holati` ni tekshirish shart.
Buni faqat brauzerdan qilish mumkin: `Ishlab → Sozlamalar` da
«Zavod: kalit sozlangan» ko'rinishi kerak, keyin topshiriq yuboriladi.

`FACTORY_API_KEY` Vercel'da allaqachon o'rnatilgan (Production, sensitive),
shuning uchun demo rejimga tushmaydi — lekin kalitning **to'g'riligi**
sinalmagan. 401 bo'lsa UI buni aniq aytadi.
UI buni ochiq ko'rsatadi: kalit yo'q bo'lsa «Demo rejim» deb turadi,
xato bo'lsa server xabari chiqadi — yashirilmaydi.

### ❌ Tasdiqlanmagan: brauzer UI

Sandboxda brauzer **yo'q** (Playwright Chromium yuklanmadi — egress
cheklovi). UI quyidagicha tekshirilgan:

- `npx tsc --noEmit` — tipsiz xato yo'q;
- `npx vite build` — build o'tadi (2.88 MB, bitta HTML);
- dev server orqali modul va proxy javob beradi (haqiqiy HTTP);
- barcha UI chaqiruvlari E2E test qilgan endpointlarga tayanadi.

Lekin **klik, scroll, modal, mobil ko'rinish** — sinalmagan.
Birinchi ochilganda qo'lda tekshirish kerak.

## 5. Ochiq QR — maxfiylik

`/api/ish?yol=qr&token=…` **autentifikatsiyasiz**. Server faqat quyidagini beradi:

```
partiyaRaqam · modelNomi · joriyBosqich · bosqichlar[] · rejaMiqdor · haqiqiyMiqdor · yangilangan
```

**Chiqmaydi:** mijoz, mas'ul xodim, muddat, izoh, narx, fayllar.
E2E test buni har safar tekshiradi (`QR (ommaviy, mijoz/masul/izoh chiqmaydi)`).

QR'da faqat token — partiya raqami ham emas. Havola `#qr=<token>` (hash):
query emas, shuning uchun Referer sarlavhasiga tushmaydi.

## 6. Sozlash

```bash
# Majburiy (ishlab chiqarish uchun)
DATABASE_URL=postgresql://…?sslmode=require   # bo'lmasa xotira
ATELIER_SIR=<32+ belgi>                       # bo'lmasa vaqtinchalik

# Zavod (ixtiyoriy — bo'lmasa demo)
FACTORY_URL=https://54-206-19-175.sslip.io
FACTORY_API_KEY=atk_…                          # faqat serverda
FACTORY_PATH=/api/v1/jobs
```

**`FACTORY_API_KEY` hech qachon `VITE_` prefiksi bilan yozilmasin** —
aks holda u JS bundle ichiga tushadi va hamma ko'radi.

## 7. Lokal ishga tushirish

```bash
# 1. Hammasi birga (tsc + mock zavod + API + 141 test)
bash scripts/test-hammasi.sh

# 2. Faqat UI (API 3999 da ishlab turishi kerak)
npx vite --port 5174
# → http://localhost:5174 → navigatsiyada "Ishlab"
```

`vite.config.ts` da `/api/ish` → `127.0.0.1:3999` proxy bor. Vercel'da
proxy ishlamaydi — u yerda `api/ish.ts` o'zi Function bo'lib xizmat qiladi.

## 8. Deploy holati

| Narsa | Holat |
|---|---|
| `tsc --noEmit` (src + api) | ✅ toza |
| `vite build` | ✅ 2.88 MB |
| E2E: asosiy API | ✅ 98/98 |
| E2E: zavod (mock) | ✅ 43/43 |
| Vercel build | ✅ READY `dpl_E9y4Ym4yV5uADXJBJEWT2ZRPr2fz` |
| Vercel prod API javobi | ❌ sinalmagan — sandboxdan egress yo'q |
| Haqiqiy zavod javobi | ❌ sinalmagan — egress yo'q, kalit to'g'riligi noma'lum |
| Brauzer UI | ❌ sinalmagan — sandboxda Chromium yo'q |

Keyingi qadam (qo'lda, brauzerda):

1. `https://osatelier.vercel.app` → navigatsiyada **Ishlab**;
2. ism kiritib kirish (birinchi = admin);
3. **Sozlamalar** → «Zavod: kalit sozlangan» bo'lishi kerak;
4. topshiriq yaratish, fayl yuklash (`job.json` + `preview.pdf` + `cut.dxf`);
5. holatni **Qabul qilindi** ga o'tkazish;
6. **Zavodga yuborish** → JobReceipt raqami chiqishi kerak.

Agar 3-qadamda «Demo rejim» chiqsa — `FACTORY_API_KEY` shu deploy'ga
ulanmagan (Production target ekanini tekshiring).
