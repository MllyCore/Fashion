# Tikuv simulyatsiyasi — chuqur tadqiqot (due diligence)

> **Holat: TADQIQOT. Kod o'zgartirilmagan.**
> Sana: 2026-12-13 · Muallif: tadqiqot sessiyasi
> Manba: 12 ta akademik maqola, ASTM D6673 standarti, 8 ta sanoat tizimi
> Maqsad: sanoat qanday ishlashini o'rganish, bizdagi hozirgi holat bilan
> solishtirish va **zaifliklarni ochiq ko'rsatish** — keyingi ishlar uchun asos.

---

## 0. Qisqa xulosa (executive summary)

Foydalanuvchi to'g'ri sezgan: **teri (tailor) 3D modelni tekshirtirmaydi —
2D andozani tekshiradi.** 3D faqat *natijani ko'rsatish* uchun; qaror 2D da
qabul qilinadi va aynan 2D da xato topiladi.

Tadqiqotdan uchta asosiy xulosa:

1. **Andoza — bu graf, shakl emas.** Sanoatda andoza bo'laklardan (panel)
   va ular orasidagi **chok juftliklaridan** iborat. Bizda faqat bo'laklar
   bor, chok juftliklari **yo'q** — shuning uchun "bu yeng qo'ltiq teshigiga
   to'g'ri keladimi?" degan savolga javob berib bo'lmaydi.
2. **Tekshiruv = "walking the seams" + truing.** Sanoatning asosiy sifat
   nazorati shu. U uzunlik solishtirishdan ko'ra ko'proq: egri chiziq shakli,
   chok yo'nalishi, notch joylashuvi va e'lon qilingan *ease* (bo'shliq).
3. **Sensorli ekransiz qalam — hal bo'ladigan muammo.** Sanoatda ikki yo'l
   bor: **digitizer planshet** (qog'oz andozani nuqtama-nuqta ko'chirish) va
   **bevosita CAD chizish** (nuqta + parametrik cheklovlar). Bizda na
   digitizer, na yetarli qalam yordami bor — bu **eng katta UX zaifligimiz**.

---

## 1. Tikuv simulyatsiyasi qanday ishlaydi (texnik zanjir)

Sanoat va akademik manbalarda zanjir bir xil:

### 1.1. Kirish: andoza + chok ma'lumoti

```
2D bo'laklar (poligon/Bezier)  +  chok juftliklari  +  tana modeli
         ↓                              ↓                  ↓
    triangulyatsiya              vertex-to-vertex            kolliziya
                                  cheklovlar                  to'siq
```

**Muhim:** chok ma'lumoti *bo'laklardan alohida* saqlanadi. U "qaysi
chekka qaysi chekka bilan tikiladi" ni aytadi. Busiz simulyatsiya umuman
ishlamaydi — bo'laklar bo'sh holda yonma-yon uchib yuradi.

Manba: *Sewing Clothes from Patterns* (ACM, Algorithm 1) — har bir chok
juftligi uchun ikki vertex yarim yo'lda uchrashadi, keyin ular bitta
vertex sifatida birlashtiriladi.

### 1.2. Triangulyatsiya va namuna olish

Chok chekkalarida **bir xil sondagi nuqtalar** bo'lishi shart
(arc-length parametrizatsiya). Aks holda juftlikni bog'lab bo'lmaydi.
Ichki qism Delaunay triangulyatsiya bilan to'ldiriladi.

Zichlik: C-IPC asosidagi ishlar **20 000 uchburchak/m²** dan foydalanadi
(qisqa yengli futbolka ≈ 10 000 uchburchak).

### 1.3. Simulyatsiya yadrosi (uch avlod)

| Yondashuv | Nima qiladi | Afzalligi | Kamchiligi |
|---|---|---|---|
| **Mass-spring** (klassik) | Har chekkaga prujina | Sodda, tez | Notekis, tikuv "cho'ziladi" |
| **FEM / PBD / XPBD** | Fizik jihatdan to'g'ri deformatsiya | Barqaror, real | Sozlash qiyin |
| **C-IPC / IPC** (hozirgi eng yaxshi) | To'siq energiyasi + uzluksiz kolliziya | **Kirishish (penetratsiya) kafolatlangan yo'q** | Qimmat, GPU talab qiladi |

C-IPC — bugungi eng ishonchli: u *intersection-free* natija beradi
(log-barrier + continuous collision detection). Lekin hisoblash qimmat:
bir simulyatsiya daqiqalar/tens daqiqalar.

**Bizning vaziyat:** uch o'lchamda mass-spring ham, FEM ham yo'q —
bizda faqat **qattiq (rigid) model + masshtab** bor. Ya'ni biz
*simulyatsiya qilmayapmiz*, *joylashtiryapmiz*.

### 1.4. Natijani baholash

Simulyatsiyadan keyin tekshiriladi:
- **kirishish** (tana ichiga o'tish) — C-IPC da kafolatlangan, boshqalarda emas;
- **chok bo'ylab siljish xatosi** (seam-alignment error);
- **matoning cho'zilishi** — andozadan 3D ga o'tishda ruxsat etilgan chegara;
- **burmalar** — ortiqcha burma = yomon o'lcham.

---

## 2. Sanoat qanday TEKSHIRADI (asosiy qism — sizning savolingiz)

Teri 2D andozani tekshiradi. Tekshiruv qatlamlarga bo'linadi:

### 2.1. Geometriya (struktura) tekshiruvi

| Tekshiruv | Nima uchun | Buzilsa nima bo'ladi |
|---|---|---|
| **Yopiq kontur** | Har bo'lak yopiq poligon bo'lishi shart | Kesish mashinasi ishlamaydi yoki o'zi "yopadi" — noto'g'ri kesadi |
| **O'z-o'zini kesish** (self-intersection) | Kontur o'zini kesmasligi kerak | Noto'g'ri yuza, kesish xatosi |
| **Nuqta zichligi** | Egri chiziq yetarli nuqta bilan | Burchakli, "siniq" chok |
| **Birlik va masshtab** | mm / sm / dyuym bir xil | 10× xato (mm ni sm deb o'qish) |

**Chegara:** hatto **0.1 mm** ochiq nuqta CAD kesish tizimini yiqitadi
yoki avtomatik noto'g'ri yopadi.

Manba: fashionINSTA texnik hujjati, ASTM D6673 bo'yicha amaliyot.

### 2.2. Chok juftliklari — "walking the seams" (eng muhim)

Bu sanoatning **asosiy** tekshiruvi. Ikki bo'lakning tikuv chizig'i
bo'ylab yurib chiqiladi va solishtiriladi.

**Nima tekshiriladi:**

```
1. Uzunlik tengmi?          → farq bo'lsa, tikishda burma yoki cho'zilish
2. Farq ATAYIN mi?          → yeng boshi (sleeve cap) makon 2-3 sm ortiq
                               bo'lishi NORMAL — bu "ease"
3. Egri chiziq shakli mos?  → uzunlik teng bo'lsa ham, faqat bir joyda
                               to'plangan bo'lsa — yomon
4. Chok yo'nalishi mos?     → ichki va tashqi chok boshqacha
5. Notch'lar to'g'ri keladimi? → juftlik nuqtalari mos bo'lishi shart
```

Mashhur qoida: **yeng boshi qo'ltiq teshigidan 3.2 sm (1.25") ortiq**
bo'lishi kerak — aynan shu ortiqcha "ease" yengni qulay qiladi.

**Muhim nuance:** dastur uzunliklarni **teng** deb ko'rsatishi mumkin, lekin
bo'laklar hali ham tikib bo'lmaydigan bo'lishi mumkin — agar egrilik,
notch yoki yo'nalish mos kelmasa. Ya'ni **avtomatik tekshiruv yetarli emas**,
u faqat *shubhani* ko'rsatadi.

### 2.3. Truing (chiziqlarni tozalash)

Sanoatda andoza tikilish **tartibida** tuzatiladi:

```
elka choki → yeng → yon chok → etak
```

Chunki har bir chok keyingisiga ta'sir qiladi. Dartni yopib, keyin chok
uzunligini o'lchash kerak — ochiq dart bilan o'lchov noto'g'ri.

### 2.4. Seam allowance (chok payi)

- Har bo'lakda **bir xil** kenglik (tikuv turiga mos);
- Burchakda to'g'ri kesilgan;
- **Notch chok payi ichida**, tikuv chizig'ida emas;
- Chok payi o'zgarganda, unga bog'liq o'lchovlar ham yangilanadi.

Xato turlari: bitta bo'lakda unutilgan; ikki juft chokda har xil kenglik;
chok chizig'i o'zgargandan keyin eskirgan qiymat.

### 2.5. Grainline (ip yo'nalishi)

- Bo'lak **ichida** bo'lishi shart, chetidan tashqarida emas;
- Matoning cheti (selvage) ga nisbatan parallel;
- To'quv (woven) matoda 2° og'ish ham yuvishdan keyin qiyshayish beradi.

### 2.6. O'lchov (POM — Point of Measurement) va ease

```
ease = tayyor kiyim o'lchovi − tana o'lchovi
```

Uch turi bor va ular aralashtiriladi:
- **Wearing ease** — harakat uchun;
- **Design ease** — siluet uchun (oversize futbolkada katta);
- **Negative ease** — stretch mato uchun (kiyim tanadan tor).

Tekshiruv: andozadan o'lchangan qiymat **tasdiqlangan spetsifikatsiya**
bilan mos kelishi shart. Nomuvofiqlik = xato.

### 2.7. Grading (razmer ko'paytirish)

Bizning holatga bevosita tegishli: **grading bitta bazadan barcha razmerlarni
hosil qiladi.**

- **Grade point** — andozadagi nuqta, unga X/Y siljish qoidasi beriladi;
- **Grade rule** — har razmer uchun siljish qiymati;
- Qoida: **bazadan ikki razmerdan ko'proq** uzoqlashmaslik (proporsiya buziladi);
- Har razmerda chok juftliklari **qayta tekshirilishi** shart —
  aks holda S da mos, XL da mos emas bo'lib qoladi.

Asosiy xato: *"bir qoidani hamma kiyimga ko'chirib qo'llash"*.

### 2.8. Import/eksport tekshiruvi (ASTM D6673)

Fayl ochilishi — sifat dalili **emas**. Importdan keyin tekshiriladi:

- umumiy o'lchamlar;
- kritik chok uzunliklari;
- grainline'lar;
- notch va ichki belgilar;
- bo'laklar soni (astar, cho'ntak, qoplama);
- razmer nomlari va gradatsiya;
- chok payi;
- kesish chizig'i vs tikuv chizig'i konvensiyasi.

---

## 3. Standart format: ASTM D6673 / AAMA

Sanoat andozalarni **DXF** orqali almashadi, lekin oddiy DXF emas —
**qatlamlar bo'yicha kelishilgan konvensiya** bilan.

### 3.1. Qatlamlar (ASTM D6673, 23 ta)

| Qatlam | Nomi | Maqsad |
|---|---|---|
| **1** | Piece boundary | Bo'lak tashqi cheti (yopiq poligon) — **majburiy** |
| 2 | Turn points | Burchak nuqtalari |
| 3 | Curve points | Egri chiziq nuqtalari |
| 4 | V-notch / slit notch | Kichik tirqish |
| 5 | Grade reference line | Gradatsiya bazasi |
| 6 | Mirror line | Buklash simmetriyasi |
| **7** | **Grainline** | Ip yo'nalishi (to'g'ri chiziq) |
| 8 | Internal lines | Ichki chizmalar (kesilmaydi) |
| 11 | Internal cutouts | Ichki kesimlar (dart, havo teshigi) |
| 13 | Drill holes | Teshik belgilari |
| **14** | **Sew lines** | Tikuv chizig'i |
| 15 | Annotation text | Yozuvlar |
| 80–83 | T / Castle / Check / U notch | Notch turlari |
| 84–87 | Validation curves | Eksport qiluvchi tizimning asl egri chizig'i |

**84–87 qatlamlar** — bu *aynan* sanoatning "tekshiruv izi": uchinchi tomon
tizimi egri chiziqni qayta chizganda, asl shakl bilan solishtirish uchun
saqlanadi.

### 3.2. Notch turlari

| Tur | Shakl | Ma'nosi |
|---|---|---|
| Slit | 0 kenglik | Oddiy belgi |
| **V** | Uchli | Old/orqa farqi |
| **T** | Tirqish + T shox | Maxsus moslik |
| **Castle** | To'rtburchak | Keng moslik |
| **Check** | Asimmetrik ✓ | Chap/o'ng farqi |
| **U** | Yarim doira | Yumshoq moslik |

Amalda: **bitta notch = old**, **ikki notch = orqa**. Bu tikuvchiga
qaysi tomon ekanini bir qarashda aytadi.

### 3.3. Bizning holat

Bizda DXF **import** bor (`import.ts` — LINE, LWPOLYLINE, POLYLINE, CIRCLE).
DXF **eksport yo'q**. Ya'ni andozani fabrikaga yuborib bo'lmaydi —
bu **kritik bo'shliq**.

---

## 4. Sensorli ekran / qalam muammosi

### 4.1. Sanoatda ikki yo'l

**A) Digitizer planshet** (Gerber Silhouette, Lectra digitizer)

- Qog'oz andoza planshetga yotqiziladi;
- Qalam bilan nuqta qo'yiladi (burchak, egri nuqta, notch);
- Tizim nuqtalarni raqamlaydi, egri chiziqni tiklaydi.

Bu **eng aniq** usul: mavjud qog'oz andozani 1:1 ko'chirish. Gerber
qo'llanmasida alohida bob: *"What's the Difference between a Mouse and a
Stylus Pen?"* — ya'ni bu sanoatda jiddiy mavzu.

**B) Bevosita CAD chizish**

- Nuqta qo'yish + **parametrik cheklovlar** (uzunlik, burchak, teglik);
- Klaviatura + sichqoncha yetarli;
- Ko'pchilik zamonaviy patternmaker shu yo'lni tanlaydi.

### 4.2. Nega planshet qulay

| Omil | Sichqoncha | Qalam (stylus) |
|---|---|---|
| Egri chiziq | Ko'p urinish | Tabiiy harakat |
| Aniqlik | Past (qo'lni siljitish) | Yuqori (absolyut koordinata) |
| Charchoq | Bilak og'riydi | Qalam tutish odatiy |
| Nuqta qo'yish | Ikki marta bosish | Bir teginish |

**Absolyut koordinata** — eng muhim farq: planshetda qalam qayerda bo'lsa,
kursor o'sha yerda. Sichqonchada esa nisbiy harakat — aniq nuqta qo'yish
qiyin.

### 4.3. Bizda hozir nima bor

```
✗ pointerType (pen / mouse / touch) farqlanmaydi
✗ pressure (bosim) ishlatilmaydi
✗ palm rejection yo'q
✗ absolyut koordinata rejimi yo'q
✗ burchak/uzunlik cheklovlari (snap) yo'q — faqat 10 mm grid
```

Ya'ni **planshet bilan ishlash mumkin, lekin afzalligi yo'q** — u oddiy
sichqoncha kabi ishlaydi. Bu **eng katta UX zaifligimiz**.

### 4.4. Yechim yo'nalishlari (tadqiqotdan)

| Yondashuv | Nima kerak | Qiyinlik |
|---|---|---|
| **A. Parametrik cheklovlar** | Uzunlik/burchak/teglik cheklovlari, dimension tool | O'rta |
| **B. Stylus rejimi** | `pointerType === "pen"`, pressure → chiziq qalinligi, palm rejection | **Past** |
| **C. Digitizer rejimi** | Rasm ustidan nuqta qo'yish (kalibrlash bilan) | O'rta |
| **D. Planshet qo'llab-quvvatlash** | Absolyut koordinata, hover, tugmalar | O'rta |

**Tavsiya:** B + C birinchi (arzon, katta foyda), keyin A (katta foyda,
lekin ko'p ish).

---

## 5. Nima xato bo'ladi — xatolar taksonomiyasi

Sanoat manbalaridan yig'ilgan xato turlari (bizning kontekst uchun
filtrlangan):

### 5.1. Struktura xatolari (avtomatik topiladi)

```
E01  Kontur yopiq emas            → kesish ishlamaydi
E02  O'z-o'zini kesish            → noto'g'ri yuza
E03  Bo'lak 0 yuzali              → degeneratsiya
E04  Nuqta dublikati              → CAD import xatosi
E05  Notch chok payidan tashqarida → matoda ko'rinadigan tirqish
E06  Grainline bo'lakdan tashqarida → noto'g'ri kesish
E07  Manfiy chok payi             → geometriya buziladi
```

### 5.2. Chok xatolari (walking kerak)

```
E10  Juft chok uzunligi teng emas  → burma / cho'zilish
E11  Ease e'lon qilinmagan         → atayin farqni xato deb hisoblash
E12  Notch juftliklari mos emas    → noto'g'ri birlashtirish
E13  Egri chiziq shakli mos emas   → uzunlik teng, lekin chok yomon
E14  Chok yo'nalishi teskari       → ichki/tashqi
E15  Chok payi ikki tomonda har xil → tikishda qiynalish
```

### 5.3. O'lchov xatolari

```
E20  POM spetsifikatsiyaga mos emas → noto'g'ri razmer
E21  Ease hisoblanmagan            → kiyim o'tirmaydi
E22  Birlik aralash (mm/sm)        → 10× xato
E23  Razmerlar orasida sakrash     → gradatsiya xatosi
E24  Grading qoidasi noto'g'ri     → faqat bitta razmer to'g'ri
```

### 5.4. Hujjat xatolari

```
E30  Bo'lak nomi yo'q / kesilgan
E31  Kesish soni (quantity) yo'q
E32  Astar/qoplama bo'lagi unutilgan
E33  Razmer nomi yo'q
E34  Tikuv ko'rsatmasi yo'q
```

---

## 6. Bizning holat — hozir nima turgani (halol baho)

### 6.1. Bor (yaxshi)

| Narsa | Holat |
|---|---|
| Bo'lak geometriyasi (Bezier) | ✅ `PatternPiece` + `AnchorPoint` (cpIn/cpOut) |
| Yopiq/yopilmagan kontur | ✅ `closed` bayrog'i |
| Notch belgisi | ✅ `notch: boolean` |
| Ip yo'nalishi | ✅ `grainAngle` |
| Chok payi | ✅ `seamAllowance` (lekin faqat son, chekka bo'yicha emas) |
| Ko'p bo'lakli sahna | ✅ `pieces[]` |
| DXF/SVG import | ✅ `import.ts` (LINE, LWPOLYLINE, POLYLINE, CIRCLE) |
| Umumiy chizma | ✅ `UmumiyChizma.tsx` (grid, ip, mm o'lcham) |
| Har kiyimga alohida andoza | ✅ `defaultPieces()` — 6 tur |
| 2D → 3D o'tish | ✅ animatsiya bilan |
| Maneken + kiyim joylashuvi | ✅ (rigid, simulyatsiya emas) |

### 6.2. Yo'q (zaifliklar — muhimligi bo'yicha)

| # | Yo'q | Nega muhim | Og'irlik |
|---|---|---|---|
| **Z1** | **Chok juftliklari (seam graph)** | Andoza graf emas, shakl to'plami. "Yeng qo'ltiqqa mosmi?" javobsiz | 🔴 Kritik |
| **Z2** | **DXF eksport (ASTM/AAMA)** | Fabrikaga yuborib bo'lmaydi. Andoza "o'yinchoq" bo'lib qoladi | 🔴 Kritik |
| **Z3** | **Walking / chok tekshiruvi** | Eng asosiy sifat nazorati yo'q | 🔴 Kritik |
| **Z4** | **Razmerlar / grading** | `sizes` = **dona soni**, o'lcham emas! Faqat bitta razmer bor | 🔴 Kritik |
| **Z5** | **Qalam/stylus rejimi** | `pointerType` va `pressure` ishlatilmaydi. Planshet foydasiz | 🟠 Yuqori |
| **Z6** | **Parametrik cheklovlar** | Uzunlik/burchak/teglik snap yo'q — faqat 10 mm grid | 🟠 Yuqori |
| **Z7** | **Truing yordamchisi** | Chok tartibida tuzatish, dartni yopib o'lchash yo'q | 🟡 O'rta |
| **Z8** | **Ease e'lon qilish** | Juft chok orasidagi atayin farqni belgilash yo'q | 🟡 O'rta |
| **Z9** | **POM / spetsifikatsiya** | O'lchov jadvali va tolerantlik yo'q | 🟡 O'rta |
| **Z10** | **Haqiqiy 3D simulyatsiya** | Mass-spring/FEM yo'q — faqat rigid joylashtirish | 🟡 O'rta |
| **Z11** | **Digitizer rejimi** | Qog'oz andozani ko'chirish yo'q | 🟢 Past |
| **Z12** | **Marker/nesting** | Matoni tejash (fabric utilization) yo'q | 🟢 Past |

### 6.3. Jiddiy topilma: `sizes` — bu dona, o'lcham emas

```ts
// src/studio/store.ts
const STANDART_RAZMERLAR: SizeMap = {
  XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20,   // ← DONA SONI
};
```

Bu **ishlab chiqarish hajmi** (nechta dona tikish), andoza razmeri emas.
Ya'ni:

- Bitta andoza = bitta razmer (M, deb faraz qilaylik);
- "S uchun andoza" degan tushuncha **yo'q**;
- **Grading umuman yo'q**.

Sanoat andozasi esa har doim **razmerlar to'plami** (size nest) bilan
ishlaydi va bu majburiy. Bu — eng katta kontseptual bo'shliq.

### 6.4. Muhim: chok payi bitta son

```ts
seamAllowance: number;   // mm — butun bo'lak uchun bitta qiymat
```

Sanoatda esa **chekka bo'yicha** farqlanadi: yon chok 15 mm, etak 40 mm,
bo'yin 10 mm. Bitta son bilan bu ifodalanmaydi.

### 6.5. 3D qismi — halol gap

Bizda:

```
GLB kiyim  →  masshtab → manekenga joylashtirish → Z bo'yicha yassilash
```

Bu **simulyatsiya emas**. Bu "qo'g'irchoq kiyintirish". Natijada:

- Mato tanaga **yopishmaydi** (ko'krak muammosi shundan — Z yassilash bilan
  yechildi, lekin bu geometrik hiyla);
- Mato **cho'zilmaydi**, **burma hosil qilmaydi**;
- Ease **ko'rinmaydi** (kiyim qanday o'tirishini bilmaymiz).

Foydalanuvchi buni to'g'ri aytdi: kelajakda Higgsfield yoki boshqa
servis ulash kerak. Lekin **muhim**: simulyatsiya andozani tekshirmaydi —
u faqat natijani ko'rsatadi. Tekshiruv baribir 2D da bo'ladi.

---

## 7. Xulosa va tavsiya etilgan tartib

### 7.1. Eng muhim tushuncha

> **3D — ko'z uchun. 2D — qo'l uchun.**
>
> Teri andozani 2D da tekshiradi, chunki u yerda **o'lchov aniq va
> o'zgartirish oson**. 3D esa "mijozga ko'rsatish" uchun — u yerda hech
> narsani aniq o'lchab bo'lmaydi.

Shuning uchun investitsiya **2D tekshiruvga** ketishi kerak, 3D
chiroyiga emas.

### 7.2. Tavsiya etilgan tartib (muhimlik bo'yicha)

**1-bosqich — andozani "haqiqiy" qilish (Z1, Z2, Z4)**
- Chok juftliklari modeli (chekka ID + juftlik);
- DXF eksport (ASTM D6673 qatlamlari: 1, 7, 14, 4, 15);
- Razmerlar / grading: `sizes` ni **o'lchamlar to'plami** ga ajratish.

**2-bosqich — tekshiruv (Z3, Z7)**
- Walking: juft chok uzunliklari + notch mosligi;
- Struktura tekshiruvi (E01–E07);
- Truing yordamchisi (chok tartibida).

**3-bosqich — qalam/UX (Z5, Z6)**
- Stylus rejimi (`pointerType`, `pressure`, palm rejection);
- Parametrik cheklovlar (uzunlik, burchak, teglik);
- Digitizer rejimi (rasm ustidan nuqta).

**4-bosqich — 3D (Z10)**
- Haqiqiy simulyatsiya (mass-spring → C-IPC yoki tashqi servis);
- Faqat *namoyish* uchun, tekshiruv emas.

### 7.3. Nima qilish SHART EMAS

- ❌ To'liq C-IPC simulyatsiyasini o'zimiz yozish — juda qimmat, tashqi
  servis (CLO, Browzwear, Higgsfield) yaxshiroq;
- ❌ Grading'ni birdaniga to'liq qilish — avval bitta baza + ikki razmer;
- ❌ Marker/nesting — bu alohida kasb, keyin.

---

## 8. Manbalar

**Akademik**
- *Sewing Clothes from Patterns* — ACM, Algorithm 1 (chok algoritmi)
- *Computational Pattern Making from 3D Garment Models* — arXiv 2202.10272
- *Dress-1-to-3* — arXiv 2502.03449 (C-IPC + differensial simulyatsiya)
- *Inverse Garment and Pattern Modeling* — arXiv 2403.06841 (seam loss)
- *Generating Datasets of 3D Garments with Sewing Patterns* — arXiv 2109.05633
- *Computational Smocking* — arXiv 2401.05533 (C-IPC, 20K tri/m²)
- *Dress Anyone* — ETH Zürich, 2025 (pattern refitting)

**Standart**
- **ASTM D6673** — Sewn Products Pattern Data Interchange (DXF, 23 qatlam)
- **ANSI/AAMA-292** — AAMA DXF konvensiyasi
- AutoCAD R13 DXF spetsifikatsiyasi

**Sanoat amaliyoti**
- Gerber AccuMark — *Silhouette System* qo'llanmasi (digitizer vs stylus)
- Lectra Modaris — pattern drafting
- Optitex PDS — 2D/3D integratsiya
- CLO3D / Browzwear V-Stitcher — DXF-AAMA/ASTM import
- fashionINSTA — pattern validatsiya ro'yxati (yopilish, grainline, notch)
- Minerva Patterns — *Truing and Walking Seams*
- *5 Pattern Checks to Make Before Cutting Fabric*

---

## 9. Ochiq savollar (keyingi qadam uchun)

1. **Fokus:** qaysi biri avval — DXF eksport (fabrikaga chiqish) yoki
   grading (razmerlar)?
2. **Qalam:** foydalanuvchida planshet bormi? Qaysi marka (Wacom, XP-Pen)?
   Bu stylus rejimini rejalashtirishga ta'sir qiladi.
3. **3D:** simulyatsiyani o'zimiz qilamizmi yoki tashqi servis (Higgsfield /
   CLO API) ulaymizmi?
4. **Maqsad auditoriya:** havaskor tikuvchi yoki professional atelye?
   Bu tekshiruv qat'iyatiga ta'sir qiladi.

---

*Bu hujjat faqat tadqiqot. Kodga hech qanday o'zgartirish kiritilmagan.*
