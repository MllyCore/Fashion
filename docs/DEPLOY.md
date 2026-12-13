# ATELIER.OS — Deploy qo'llanmasi

**Frontend → Vercel** · **Backend → Railway**

---

## 1. Frontend — Vercel

### Usul A: Dashboard orqali (tavsiya etiladi)

1. [vercel.com](https://vercel.com) → **Add New → Project**
2. **Import Git Repository** → `MllyCore/Fashion`
3. Framework: **Vite** (avtomatik aniqlanadi)
4. Build sozlamalari tekshirish:
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`
5. **Environment Variables** qo'shish:
   ```
   VITE_API_URL = https://atelier-os-api-production.up.railway.app
   ```
   > Backend hali tayyor bo'lmasa — bo'sh qoldiring. Mock rejim ishlaydi.
6. **Deploy** → 2 daqiqada tayyor

### Usul B: CLI orqali

```bash
npm i -g vercel       # CLI o'rnatish
vercel login
vercel                # preview deploy
vercel --prod         # production deploy
```

### Deploy natijasi

```
https://fashion-xxxx.vercel.app
```

### Git push → avtomatik deploy

Vercel GitHub bilan bog'langan bo'lsa, har `git push` avtomatik deploy qiladi.

---

## 2. Backend — Railway (Python jamoa uchun)

### Usul A: GitHub orqali

1. [railway.com](https://railway.com) → **New Project**
2. **Deploy from GitHub repo** → backend repo tanlash
3. **Settings → Environment Variables**:
   ```
   CORS_ORIGINS = https://fashion-xxxx.vercel.app
   PORT         = 8000
   ```
4. **Settings → Networking → Generate Domain** → public URL olish
5. Natija:
   ```
   https://atelier-os-api-production.up.railway.app
   ```

### Usul B: CLI orqali

```bash
npm i -g @railway/cli
railway login
railway init
railway up
railway variables set CORS_ORIGINS=https://fashion-xxxx.vercel.app
railway domain        # public URL olish
```

### `Procfile` (Railway uchun)

```
web: uvicorn main:app --host 0.0.0.0 --port $PORT
```

### `requirements.txt` namunasi

```
fastapi==0.115.0
uvicorn[standard]==0.32.0
pydantic==2.9.0
python-multipart==0.0.9
```

---

## 3. Bog'lash

Backend URL tayyor bo'lgach:

**Vercel** → Settings → Environment Variables → `VITE_API_URL` ni yangilang:

```
VITE_API_URL = https://atelier-os-api-production.up.railway.app
```

So'ng **Redeploy** qiling (yoki lokalda `vercel --prod`).

---

## 4. Tekshirish (checklist)

### Frontend (Vercel)

- [ ] Sayt ochiladi, 200 qaytaradi
- [ ] `01 Studiya` va `02 Akademiya` tablari ishlaydi
- [ ] CAD canvas chizadi
- [ ] 3D manequin ko'rinadi (WebGL)
- [ ] Brauzer konsolida xato yo'q

### Backend (Railway)

- [ ] `GET /health` → `{"status":"ok"}`
- [ ] `POST /api/v1/ml/calculate` → to'g'ri javob
- [ ] `POST /api/v1/academy/evaluate` → to'g'ri javob
- [ ] CORS: Vercel domenidan so'rov o'tadi

### Integratsiya

- [ ] Vercel'dagi `VITE_API_URL` Railway manziliga teng
- [ ] Frontend Network tabida `/api/v1/*` so'rovlari 200 qaytaradi
- [ ] Backend ishlamasa ham frontend mock bilan ishlaydi

---

## 5. Muammolar va yechimlar

| Muammo | Sabab | Yechim |
|---|---|---|
| 404 barcha sahifalarda | Rewrite yo'q | `vercel.json` dagi `rewrites` tekshirish |
| CORS xatosi | Backend ruxsat bermagan | Railway `CORS_ORIGINS` ga Vercel domenini qo'shish |
| API 502 | Backend uxlagan | Railway bepul rejimda qayta ishga tushadi — 30s kuting |
| 3D ko'rinmaydi | WebGL yo'q | Brauzer yangilash yoki hardware acceleration |
| `VITE_API_URL` ishlamaydi | Build vaqtida o'qiladi | Vercel'da Redeploy qiling |
| Sekin birinchi so'rov | Railway cold start | Normal — keyingi so'rovlar tez |

---

## 6. Domen ulash (ixtiyoriy)

### Vercel

```
Settings → Domains → Add Domain
Masalan: atelier-os.uz
DNS: CNAME → cname.vercel-dns.com
```

### Railway

```
Settings → Networking → Custom Domain
Masalan: api.atelier-os.uz
DNS: CNAME → <railway-domain>
```

Backend domen o'zgarsa — Vercel'dagi `VITE_API_URL` ni ham yangilang.

---

## 7. Environment o'zgaruvchilari

### Vercel (Frontend)

| Nom | Qiymat | Majburiy |
|---|---|---|
| `VITE_API_URL` | Railway backend URL | Yo'q (mock fallback) |

### Railway (Backend)

| Nom | Qiymat | Majburiy |
|---|---|---|
| `CORS_ORIGINS` | Vercel frontend URL | Ha |
| `PORT` | `8000` (Railway avtomatik beradi) | Yo'q |
| `DATABASE_URL` | PostgreSQL | Keyinroq |

---

## 8. Xavfsizlik

- `.env` fayllari **hech qachon** git ga tushmasin (`.gitignore` da)
- Railway tokenlarini **Environment Variables** orqali bering
- GitHub tokenlarini pushdan keyin **o'chirib tashlang**
