# ATELIER.OS — Hakaton kriteriyalari: halol hisobot

Skill Space · Мода × IT × ИИ · 12–14 dekabr 2026 · 2 tasma × 50 ball = 100 ball

Bu hujjat **halol** tahlil: hozir nima bor, qayerda kuchsizmiz, nima qilish kerak.
Baholar «hozir» (adaptatsiyadan oldin) va «maqsad» (adaptatsiyadan keyin).

---

## Skorkard

| Tasma | Kriteriya | Hozir | Maqsad | Sabab |
|---|---|---|---|---|
| F1 | Real muammo | 7 | 8 | Aniq bo'ron bor, lekin raqamlar bilan kuchaytirish kerak |
| F2 | Foydalanuvchini tushunish | 6 | 8 | Rollar bor, «kim birinchi bosadi» endi mahsulotda ko'rinadi |
| F3 | Fashion-qadriyat va ta'm | 7 | 7 | Chok/notch/marker/mato — chinakam moda; brend/kolleksiya yupqa |
| F4 | Jarayonga singish | 7 | 8 | Lekalo→o'lchov→ishlab chiqarish kuchli; chekka bosqichlar ochiq yozilgan |
| F5 | Moda uchun maqsadga muvofiqlik | 9 | 9 | Moda olib tashlansa — loyiha yo'qoladi. Eng kuchli kriteriya |
| T1 | Chinakam AI/IT | 6 | 8 | IT kuchli (CAD+format generatorlari), AI zaif edi → AI tahlil qo'shildi |
| T2 | Ishlaydigan demo | 8 | 9 | Hammasi live ishlaydi; demo skript + namuna kerak edi |
| T3 | Realizatsiya sifati | 8 | 8 | 150+ test, xato chegaralari, toza UX |
| T4 | Ma'lumot va arxitektura | 7 | 8 | Kirish→qayta ishlash→chiqish aniq; «AI qayerda» diagrammasi kerak |
| T5 | Texnik maqsadga muvofiqlik | 6 | 8 | «AI olib tashlansa ham ishlaydi» edi → endi tahlil ish qorovuli |
| **JAMI** | | **71** | **82** | |

Baholash mezonlari (deck): 0–3 umumiy gaplar · 4–6 mavzu bor, sszenariy xira ·
7–8 **bo'ron + sszenariy + amaliyot** · 9–10 «ertayoq joriy qilgisi keladi».

---

## 1-tasma · FASHION (50)

### F1. Real muammo (7 → 8)

**Bo'ron (aniq):** Konstruktor dizaynni tugatgach, ishlab chiqarishga fayllarni
**qo'lda, har xil formatda** yuboradi (CorelDRAW'dan PNG skrinshot, vedomost Excelda…).
Texnolog PDF'dan **kesib bo'lmaydi**; preview (nima tikilishi kerak) va cut
(plotter nima kesishi kerak) tushadi — **ikkalasi ham majburiy**. Yetishmagan fayl =
to'xtagan sex, noto'g'ri sarf = mato chiqindisi (norma 8%).

**Kimni va qachon qutqaradi:**
- Konstrukturni — dizayn topshirishda (paket 1 tugma bilan, nomlari avtomatik)
- Texnologni — qabulda (API preview+cut'siz ishni **qabul qilmaydi**, 422)
- Sexni — kesishda (notch + chok paylayi aniq mm da)

**Kuchsiz joyi:** raqamli dalil yo'q («2 soat → 10 daqiqa», «chiqindi 12% → 7%»).
**Taklif:** pitch'da real raqamlar ishlatish; demo namunada «avval/qiyn» solishtirish.

### F2. Foydalanuvchini tushunish (6 → 8)

**Bor:** 4 ta rol — konstruktor (Studio), texnolog (Workspace), rahbar (Dashboard),
o'quvchi (Akademiya). Kim birinchi bosadi: **konstruktor** → «Ish paketi».
**Kamchilik:** mahsulotning o'zida bu sszenariy ko'rinmas edi; bayer/kontent/mijoz
qatlami qoplanmagan.
**Qilindi:** Workspace'ga «Kim birinchi bosadi?» paneli + jarayon zanjiri qo'shildi.
**Taklif:** pitch'ni bitta personadan boshlash: *«Dilnoza, konstruktor — ertalab
lekaloni ochadi, kechqurun ish paketini yuboradi.»*

### F3. Fashion-qadriyat va ta'm (7 → 7)

**Bor:** chok paylayi, notch, ip yo'nalishi (grain), razmer nisbatlari, mato
(paletta, eni, rangi), 3D fitting/manequin, tech-pack (ish varaqasi). Bu
**«o'zbek moda uchun IT»**, «kiyim haqida IT» emas — lekalo ishlab chiqarish o'zi.
**Kamchilik:** kollektsiya/brend/podacha qatlami yupqa (lookbook, line sheet yo'q).
**Taklif:** demo'da tayyor **ko'ylak lekalo to'plami** (old/orqa/yeng/yoqa) bilan
chiqish — «ta'm» ko'zga ko'rinadi; kelajakda kollektsiya ko'rinishi.

### F4. Jarayonga singish (7 → 8)

**Zanjir:** Ideya → Lekalo → O'lchov → Ishlab chiqarish → Kontent → Savdo
**Bizniki:** Lekalo · O'lchov · Ishlab chiqarish (3/6 — lekin aynan eng og'riqli).
**Qachon:** konstruktor — har kuni lekalo bosqichida; topshirish — dizayn
tayyor bo'lgan kuni; texnolog — ishlab chiqarishdan oldin.
**Qilindi:** Workspace'da zanjir ko'rinishi (bizniki bosqichlar yoritilgan).
**Taklif:** scope'ni kengaytirmaslik — deck «hamma moda uchun platforma» xatosidan
ogohlantiradi. Chekka bosqichlarni (kontent/savdo) ochiqchasiga «bizniki emas» deb
yozish — bu ball yo'qotmaydi, aksincha ishonch beradi.

### F5. Moda uchun maqsadga muvofiqlik (9 → 9)

Moda olib tashlansa — mahsulot qolmaydi: hamma narsa lekalo/mato/marker/sex atrofida.
Norma (chiqindi <8%), sarf/dona, marker uzunligi — sanoat mezonlari, «tech-hayp» emas.
Bu eng kuchli kriteriyamiz.

---

## 2-tasma · IT / AI (50)

### T1. Chinakam AI/IT (6 → 8)

**Excel + Canva qila olmaydigan ishlar:**
- Haqiqiy CAD yadrosi: Bezier konturlar, transform, **DXF R12 / HPGL / PDF / EPS / PSD**
  generatorlari — hammasi kodda yozilgan (kutubxona/convertor yo'q)
- **AI tahlil** (yangi): geometriyadan sarf hisobi, chok/notch/norma/marker tekshiruvi,
  ish tayyorlik balli (0–100) — Excel bunday qilmaydi
- API validatsiyasi: preview+cut majburiy — «yuborib yuboraver» emas, «qabul qilinmaydi»
- ML hisob: mato sarfi, chiqindi, tannarx (so'm), norma nazorati

**Halol zaif joy:** «AI» deganda haqiqiy neyron tarmoq yo'q — bu **ekspert tizimi +
geometriya analitikasi**. Buni yashirmaslik kerak: demo'da «AI tahlil» — aniq
ishlaydigan analitika, «dekorativ ChatGPT» emas.
**Taklif:** pitch'da aynan shu jumla: *«Biz AI'ni bezatish uchun emas, ishni
qabul qilish darvozasida qo'llaymiz.»*

### T2. Ishlaydigan demo (8 → 9)

Live ishlaydi: Studio → eksport → API → Workspace. 60 soniyalik skript pastda.
**Taklif:** bo'sh sahnadan emas, tayyor ko'ylak lekalosidan boshlash.

### T3. Realizatsiya sifati (8 → 8)

TypeScript, 150+ assert (tsc + 6 ta test to'plami + 11 API testi), xato chegaralari,
mock fallback, klaviatura yorliqlari, toza dark UI. Muallifsiz ishlatish mumkin —
lekin birinchi marta kirgan uchun qo'llanma (onboarding) yo'q. Kichik taklif: bir
marta ko'rsatuvchi hint.

### T4. Ma'lumot va arxitektura (7 → 8)

**Kirish:** lekalo (chizma yoki import SVG/DXF) + ish varaqasi (JSON)
**Qayta ishlash:** geometriya yadrosi · AI tahlil · ML hisob
**Chiqish:** preview PDF · cut DXF/HPGL · job sheet · API → Workspace
**AI qayerda:** aiTahlil.ts (geometriya ekspert tizimi) + api.ts (ML hisob modeli)
**MVP chegarasi:** ideya/kontent/savdo bosqichlari — qoplanmagan (ochiq yozilgan).
Hujjatlar: openapi.yaml (7 path) · ARCHITECTURE · BACKEND_HANDOFF.

### T5. Texnik maqsadga muvofiqlik (6 → 8)

**Test (deck mezonlari):** «AI olib tashlansa — mahsulot ishlashda davom etsa, minus.»
Avval bu xavf bor edi. **Endi:** AI tahlil — ish paketining sifat darvozasi
(tahlilsiz paket «ko'rib chiqish» holatida qoladi, Workspace'da ogohlantirish chiqadi).
IT'ni olib tashlasa — mahsulot butunlay yo'qoladi (generatorlar, API, CAD).

---

## Deck ogohlantirgan xatolar — bizda qanday

| Xato (deck) | Bizda |
|---|---|
| «AI ради AI», fashion sszenariysiz | ✅ Yo'q — AI tahlil aynan ishlab chiqarish bo'roniga ulangan |
| Faqat moodboard, demosiz | ✅ Yo'q — hammasi live (tugma bosiladi, fayl chiqadi) |
| Keng scope («hamma moda uchun platforma») | ⚠️ Xavf bor — «Lekalo→Ishlab chiqarish» chegarasini pitch'da ochiq ayting |
| Foydalanuvchi va foyda nomalum | ✅ Workspace «Kim birinchi bosadi?» paneli + birinchi pitch personasi |

---

## 60 soniyalik demo (live)

1. **(5s)** Studio — tayyor ko'ylak lekalo to'plami ochiq. «Konstruktor Dilnoza, ertalab.»
2. **(15s)** Chok paylayi/notch ko'rsatish → «Ish paketi» → **AI tahlil paneli** (ball, topilmalar).
3. **(15s)** «Ish paketi yaratish» — 4 fayl yuklanadi: preview.pdf · marker.dxf · job.json · (plt).
4. **(15s)** API qabul: curl → 201; cut'siz urinib ko'rish → **422** («PDF'dan kesib bo'lmaydi»).
5. **(10s)** Workspace — ish tushdi: preview ✓ cut ✓, ogohlantirishlar, zanjirdagi o'rni.

## Pitch formulasi (30 soniya)

> **Kim:** konstruktor va sex texnologi (kundalik).
> **Bo'ron:** dizayn topshirishda fayllar tartibsiz — PDF'dan kesib bo'lmaydi, sex to'xtaydi, mato chiqadi.
> **Nima qilamiz:** Studio'da lekalo → 1 tugmada ish paketi (preview PDF + cut DXF aniq mm + job sheet) → API qabul darvozasi (majburiy fayllarni tekshiradi) → Workspace.
> **AI nima qiladi:** geometriyadan sarf/chiqindi/marker tahlili — paket sifatini ishlab chiqarishga topshirishdan oldin aniqlaydi.
> **Natija:** topshirish 10 daqiqa, xato — nol, chiqindi norma ichida (8%).
> **Test:** AI'siz paket sifatsiz chiqadi, moda'siz esa mahsulot umuman yo'q.

---

## Adaptatsiya rejasidagi amallar (shu commitda qilingan)

| Amal | Kriteriya | Joy |
|---|---|---|
| AI tahlil motori (sarf/notch/chok/norma/marker, ball 0–100) | T1, T5, T4 | `src/studio/lib/aiTahlil.ts` |
| AI tahlil paneli — eksport oynasida | T1, T2 | `ExportOynasi.tsx` |
| API qabul tahlili (chiqindi normasi, razmerlar, garmentType) | T1, T4 | `api/app/main.py` |
| «Kim birinchi bosadi» + jarayon zanjiri paneli | F2, F4 | `src/modules/workspace/Workspace.tsx` |
| Testlar: aiTahlil (20 assert) | T3 | `scripts/test-ai.mjs` |

## Keyingi qadamlar (demo oldidan)

1. **Raqamlarni yig'ish** — 1 ta real sex misoli: «avval/qiyn» vaqtlari (F1 ball ko'taradi)
2. **Namuna lekalo** — ko'ylak to'plami bilan demo boshlash (T2, F3)
3. **Onboarding hint** — birinchi kirishda 3 qadamli ko'rsatma (T3)
4. Pitch'da «hamma moda uchun platforma» demaslik — «lekalo topshirish darvozasi» (F4)
