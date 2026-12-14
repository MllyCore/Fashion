/**
 * ATELIER.OS — haqiqiy 3D modellar (GLB)
 * ======================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Avval 3D manequin faqat procedural geometriyadan qurilardi — ya'ni
 * matematik formulalar bilan "yasama" kiyim. Foydalanuvchi Drive'dan
 * yuklagan **haqiqiy Sketchfab modellari** ishlatilmasdi.
 *
 * Endi ilova ikkala manbani ham biladi, ustuvorlik tartibi bilan:
 *
 *   1. **GLB model** (`public/models/*.glb`) — haqiqiy, tayyor model.
 *      Foydalanuvchi yuklagan fayllardan optimallashtirilgan:
 *        • v_neck_sweater.glb   850 kB · 26 439 uchburchak · 7 panelli
 *        • puffer_jacket.glb  1 283 kB · 60 578 uchburchak (faqat jaket)
 *        • t_shirt.glb        2 627 kB · 145 762 uchburchak (8 panelli)
 *        • denim_jacket.glb     977 kB ·  42 084 uchburchak (denim jaket)
 *        • evening_dress.glb  4 317 kB · 120 076 uchburchak (kechki libos)
 *   2. **Chizilgan andoza** (`andozadan3D`) — foydalanuvchi 2D da
 *      chizgan konturdan qurilgan qobiq.
 *   3. **Procedural** (`kiyimYasa`) — zaxira, hech narsa bo'lmasa.
 *
 * GLB bir marta yuklanadi va keshlanadi (`Map`) — qayta-qayta yuklab
 * trafik sarflanmaydi.
 */

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { GarmentType } from "../../shared/types.ts";

/* ─────────────────────── Model reyestri ─────────────────────── */

/**
 * Qaysi kiyimda qaysi GLB bor.
 *
 * `v_neck_sweater` — Drive'dan `v_neck_sweater_gltf.zip` (18 MB) →
 *   9 ta ortiqcha TEXCOORD to'plami olib tashlandi, normal map tashlandi,
 *   baseColor 512px JPEG ga kichraytirildi → **850 kB**.
 *   Asl model 26 439 uchburchak (7 panel) — hammasi saqlangan.
 *
 * `puffer_jacket` — Drive'dan `puffer_jacket.zip` (92 MB, FBX).
 *   Eslatma: eski hujjatda "FBX geometriyasi buzilgan" deb yozilgan edi —
 *   **noto'g'ri**. Fayl butun; 64-bitli ofset parseri bilan o'qiladi.
 *   Ichida TO'LIQ TANA (bosh, qo'l, oyoq). Faqat jaket kesib olindi
 *   (balandlikning 53%–94%) → 60 578 uchburchak. UV yo'q, shuning uchun
 *   tekstura ishlatilmaydi — ilova o'z rangini beradi (bo'yash mumkin).
 *
 * `t_shirt` — foydalanuvchi yuklagan `t_shirt.glb` (6.8 MB, 10 panel).
 *   Uchta optimallashtirish qilingan (`tools/glb-optimallash.py`):
 *     1. **Ichki qatlam olib tashlandi.** `Object_3` — `Object_2` ning
 *        aynan nusxasi, faqat normallari teskari (0.2 mm farq). Ikkalasi
 *        chizilsa z-fighting (kulrang dog'lar) paydo bo'lardi. Xuddi
 *        shunday `Object_6` — `Object_5` ning ichki qatlami. Ikkalasi
 *        ham tashlandi → 237 938 → 145 762 uchburchak.
 *     2. **Normallar saqlanib qoldi** (qayta hisoblanmadi — panellar turli
 *        winding tartibida, qayta hisoblash ularni teskari qilardi).
 *     3. **Har panel alohida primitive**, uint16 indeks + int8 normallar.
 *   6.8 MB → **2.6 MB**, sifat piksel-bir xil.
 *
 * `jacket` — foydalanuvchi yuklagan `jeans_denim_jacket.glb` (1.5 MB).
 *   Ichida jaket + TO'LIQ TANA (`G2M_LOW2`, 3 523 vertex). Tana mesh'i
 *   butunlay tashlandi (kesish emas — kesish etakda teshik qoldirardi).
 *   Faqat `Jeans_Denim_Jacket` qoldi → 42 084 uchburchak, 977 kB.
 */
/*
 * FAQAT DRIVE'DAN YUKLANGAN MODELLAR.
 *
 * Drive (`search_files` bilan tekshirilgan) da 4 ta kiyim fayli bor:
 *   t_shirt.glb           6.8 MB  → optimallashtirilgan 2.6 MB
 *   jeans_denim_jacket.glb 1.5 MB → 0.98 MB
 *   evening_dress_1894.glb 55 MB  → 4.3 MB
 *   sewing_mannequin.glb   5.5 MB → 0.49 MB
 *
 * `puffer_jacket` va `v_neck_sweater` Drive'da YO'Q — ular eski,
 * avvalgi sessiyalarda boshqa manbadan kelgan. Foydalanuvchi talabi:
 * «faqat Drive'dan yuklanganlari qolsin». Shu sababli ular ro'yxatdan
 * olib tashlandi: procedural zaxira model bilan ko'rsatiladi.
 */
export const GLB_MODELLAR: Partial<Record<GarmentType, string>> = {
  tshirt: "/models/t_shirt.glb",
  jacket: "/models/denim_jacket.glb",
  evening_dress: "/models/evening_dress.glb",
  /* V-bo'yinli sviter — Drive'dan `men_chest_printed_raglan_sweatshirt`.
     Model Sketchfab eksporti: qo'llar yoyilgan pozada, o'lchov
     birliklari santimetrga yaqin (yelka 45.9, bo'yin→etak 24.8).
     `glbTayyorla` uni avtomatik taniydi (pastga qarang). */
  v_neck_sweater: "/models/v_neck_sweater.glb",
};

/**
 * Model turi — tana bilan birga kelganmi?
 *
 * `true` bo'lsa manequin qo'shilmaydi (model o'zi to'liq odam).
 * Hozircha hammasi `false`: puffer FBX dan faqat jaket kesib olindi,
 * qolgan tana tashlandi. Kelajakda to'liq tana modeli qo'shilsa — shu
 * yerga yoziladi.
 */
export const TOLIQ_TANA: Partial<Record<GarmentType, boolean>> = {
  /* Hozircha hammasi kiyim-only: puffer FBX dan faqat jaket kesib olindi
     (53%–94% balandlik), qolgan tana tashlandi. */
};

/** Kiyim balandligi (m). To'liq tana modellari uchun — inson bo'yi. */
const NISHON_BALANDLIK: Partial<Record<GarmentType, number>> = {
  /* v_neck_sweater va puffer_jacket — eski, Drive'da yo'q (yuqoriga qarang).
     Ular procedural zaxira bilan ko'rsatiladi, shuning uchun bu yerda
     balandlik kerak emas. */
  tshirt: 0.72,          // futbolka: yelka–etak (optimizer --balandlik=0.72)
  jacket: 1.05,          // denim jaket: model o'zida 86.9→156.1 birlik
  /* Kechki libos: yubka tayanch ustuni ustida to'xtaydi.
     Maneken balandligi 1.15 m, tayanch 35% dan boshlanadi = 0.40 m.
     Yubka undan uzun bo'lsa poydevorga kirib ketadi — 1.05 m optimal:
     yelka (0.99) dan polga (0.13) qadar yetadi, ustun ko'rinmaydi. */
  evening_dress: 1.05,
  /* Sviter: yelka–etak 0.72 m (futbolka bilan bir xil kesim oilasi:
     ikkalasi ham qo'llar yoyilgan pozada, faqat yoqa va mato farq qiladi). */
  v_neck_sweater: 0.72,
};

/* ─────────────────────── Yuklagich ─────────────────────── */

const yuklagich = new GLTFLoader();
const kesh = new Map<string, THREE.Group>();
const kutayotgan = new Map<string, Promise<THREE.Group | null>>();

/**
 * GLB modelni yuklaydi (kesh bilan).
 *
 * Xato bo'lsa `null` qaytaradi — chaqiruvchi zaxira modelga o'tadi.
 * Sahna hech qachon "bo'sh" qolmaydi.
 */
export function glbYukla(url: string): Promise<THREE.Group | null> {
  const bor = kesh.get(url);
  if (bor) return Promise.resolve(bor.clone(true));

  const kutilmoqda = kutayotgan.get(url);
  if (kutilmoqda) {
    return kutilmoqda.then((g) => (g ? (g.clone(true) as THREE.Group) : null));
  }

  const vada = new Promise<THREE.Group | null>((hal) => {
    yuklagich.load(
      url,
      (gltf) => {
        kesh.set(url, gltf.scene);
        hal(gltf.scene.clone(true));
      },
      undefined,
      () => hal(null)
    );
  });

  kutayotgan.set(url, vada);
  vada.finally(() => kutayotgan.delete(url));
  return vada;
}

/** Kiyim turi uchun GLB manzili (bo'lmasa `null`) */
export function glbManzil(tur: GarmentType): string | null {
  return GLB_MODELLAR[tur] ?? null;
}

/** Model to'liq tana bilan kelganmi (manequin kerak emas) */
export function glbToliqTana(tur: GarmentType): boolean {
  return TOLIQ_TANA[tur] === true;
}

/** Shu kiyim uchun nishon balandlik (m) */
export function glbBalandlik(tur: GarmentType): number {
  return NISHON_BALANDLIK[tur] ?? 1.18;
}

/** Keshdagi model bormi (sinxron tekshiruv — UI uchun) */
export function glbTayyormi(url: string): boolean {
  return kesh.has(url);
}


/* ─────────────────── Orientatsiya tuzatish ─────────────────── */

/**
 * MODEL QAYSI O'QDA TURGAN — AVTOMATIK ANIQLASH.
 *
 * Sketchfab'dan chiqqan modellar ko'pincha **yotgan** holda keladi:
 * eksport qiluvchi DCC dasturida Z yuqoriga qaratilgan bo'ladi, glTF
 * esa Y yuqoriga ishlaydi. Natijada kiyim sahna'da yonboshlab yotadi.
 *
 * Belgisi: eng katta o'q Y EMAS. Kiyim uchun balandlik (bo'yin→etak)
 * eng katta o'lcham bo'lishi shart.
 *
 * Tuzatish: eng katta o'q Y ga aylantiriladi (qolgan ikki o'q — eni va
 * chuqurlik; ular o'zaro almashtiriladi, bu tashqi ko'rinishga ta'sir
 * qilmaydi).
 */
function yOqigaTogrilash(g: THREE.Group): void {
  const quti = new THREE.Box3().setFromObject(g);
  const o = quti.getSize(new THREE.Vector3());

  /* Y allaqachon eng katta — tegmiz */
  if (o.y >= o.x && o.y >= o.z) return;

  /* ── ROTATSIYA ICHKI GURUHGA ──
     Agar `g.rotation` o'rnatilsa, `glbTayyorla` keyin `g.scale` va
     `g.position` ni yozadi — ular BIR XIL transformda aralashib,
     natijada markaz noto'g'ri chiqadi (model yon tomonga surilib
     qoladi). Shuning uchun aylantirish alohida ichki guruhga
     qo'llanadi: tashqi guruhning scale/position hisobi toza qoladi. */
  const ichki = new THREE.Group();
  /* Mavjud bolalarni ichkariga ko'chiramiz */
  while (g.children.length) ichki.add(g.children[0]);

  if (o.x >= o.z) {
    /* X eng katta → X ni Y ga aylantiramiz (Z o'qi atrofida -90°) */
    ichki.rotation.z = -Math.PI / 2;
  } else {
    /* Z eng katta → Z ni Y ga aylantiramiz (X o'qi atrofida 90°) */
    ichki.rotation.x = Math.PI / 2;
  }
  g.add(ichki);
  g.updateMatrixWorld(true);
}

/**
 * Bo'laklarni TANIB, `userData.qism` yozish.
 *
 * NEGA KERAK: qo'llar yoyilgan pozadagi modelda yenglar tana
 * o'rtasidan uzoqda (|X| katta). Bu ma'lumot 3D ko'rinishda yengni
 * ajratish va DXF'dagi bo'lak nomlarini bog'lash uchun kerak.
 *
 * Aniqlash qutining (bbox) nisbatlariga tayanadi — model nomlariga
 * EMAS, chunki eksport nomlari (`Object_6`, `P10_1`) ma'nosiz.
 */
export interface GlbQism {
  nom: string;
  mesh: THREE.Mesh;
  markaz: THREE.Vector3;
  olcham: THREE.Vector3;
}

export function glbQismlar(g: THREE.Group): GlbQism[] {
  const natija: GlbQism[] = [];
  /* MATRITSANI YANGILASH SHART: `setFromObject` ota-onalarning
     transformini (scale, position, rotation) hisobga olishi uchun
     `matrixWorld` dolzarb bo'lishi kerak. Aks holda barcha bbox
     modelning xom koordinatalarida qoladi va qismlar noto'g'ri
     aniqlanadi (yeng/yoqa chegaralari buziladi). */
  g.updateMatrixWorld(true);
  const quti = new THREE.Box3().setFromObject(g);
  const umumiy = quti.getSize(new THREE.Vector3());
  const umumiyMarkaz = quti.getCenter(new THREE.Vector3());

  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const b = new THREE.Box3().setFromObject(m);
    const olcham = b.getSize(new THREE.Vector3());
    const markaz = b.getCenter(new THREE.Vector3());

    /* Markaziy o'qqa nisbatan joylashuv (normalizatsiya) */
    const dx = (markaz.x - umumiyMarkaz.x) / Math.max(umumiy.x, 0.001);
    const dy = (markaz.y - quti.min.y) / Math.max(umumiy.y, 0.001);

    /* ── CHEGARALAR MODELDAN O'LCHANGAN ──
       Bu sviterda (men_chest_printed_raglan) haqiqiy markazlar:
         mesh1 dx=0.023 dy=0.499 cz=+0.034  → OLD TANA
         mesh2 dx=0.037 dy=0.501 cz=-0.040  → ORQA TANA
         mesh3 dx=0.057 dy=0.763 cz=-0.016  → YUQORI (yoqa/raglan)
         mesh4 dx=0.056 dy=0.238 cz=-0.016  → PASTKI (etak)
         mesh0 dy=0.034  mesh5 dx=-0.451  mesh6 dy=0.966
         mesh7 dx=+0.456 mesh8 dx=+0.458   → yeng/manjet bo'laklari

       Ilgari |dx| > 0.20 edi va tana bo'laklari (dx=0.06) hamda
       yengning ichki qismi (dx=0.45) chegaraga tushib qolardi.
       Endi yeng chegarasi 0.35 — model yengi tanadan 0.37–0.46 da. */
    let nom = "tana";
    if (Math.abs(dx) > 0.35) nom = dx < 0 ? "yeng-chap" : "yeng-ong";
    else if (dy > 0.72) nom = "yoqa";
    else if (dy < 0.30) nom = "etak";
    else if (markaz.z < umumiyMarkaz.z) nom = "orqa";
    else nom = "old";

    m.userData.qism = nom;
    natija.push({ nom, mesh: m, markaz, olcham });
  });

  return natija;
}

/* ─────────────────────── Tayyorlash ─────────────────────── */

/**
 * Yuklangan GLB ni sahnaga tayyorlaydi:
 *   • markazga va polga tekislaydi (model pastdan Y=0 da turishi kerak);
 *   • standart o'lchamga keltiradi (`glbBalandlik()` bo'yicha);
 *   • soyalarni yoqadi;
 *   • rangni qo'llaydi (matoni bo'yash uchun).
 */
export function glbTayyorla(
  g: THREE.Group,
  rang: string,
  nishonBalandlik = 1.15
): { group: THREE.Group; kokrak: number } {
  /* ── 1. ORIENTATSIYA ──
     Sketchfab eksporti yotgan holda kelishi mumkin (X yoki Z eng
     katta o'q). Kiyimda balandlik eng katta bo'lishi shart — aks
     holda model yonboshlab yotadi va `nishonBalandlik` hamma narsani
     buzadi. Ilgari bu tekshiruv yo'q edi. */
  yOqigaTogrilash(g);

  const quti = new THREE.Box3().setFromObject(g);
  const olcham = quti.getSize(new THREE.Vector3());
  const markaz = quti.getCenter(new THREE.Vector3());

  /* ── 2. O'LCHOV ── */
  const k = olcham.y > 0.001 ? nishonBalandlik / olcham.y : 1;
  g.scale.setScalar(k);
  g.position.set(-markaz.x * k, -quti.min.y * k, -markaz.z * k);

  /* ── 3. BO'LAKLARNI TANISH ──
     Yeng / yoqa / etak / old / orqa — bbox nisbati bo'yicha.
     Model nomlari (`Object_6`) ma'nosiz, shuning uchun geometriya. */
  glbQismlar(g);

  /* Materiallar: rang + soya */
  const asosiy = new THREE.Color(rang);
  const yorqin = asosiy.clone().multiplyScalar(1.05);
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;

    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat) return;
    /* Tekstura bo'lsa — uni rang bilan ko'paytiramiz (o'z rangini saqlaydi),
       bo'lmasa — to'g'ridan-to'g'ri rang beramiz. */
    mat.color = mat.map ? mat.color.clone().lerp(yorqin, 0.55) : yorqin;
    mat.roughness = Math.max(0.55, mat.roughness ?? 0.8);
    mat.metalness = 0.02;
    mat.side = THREE.DoubleSide;
    mat.needsUpdate = true;
  });

  /* Kokrak kengligi — orientatsiya tuzatilgandan keyingi X (yelka) */
  return { group: g, kokrak: olcham.x * k };
}

/* ─────────────────────── Maneken (haqiqiy GLB) ─────────────────────── */

/**
 * MANEKEN — haqiqiy tikuv manekeni (`public/models/mannequin.glb`).
 *
 * NEGA GLB: ilgari tana **procedural** qurilardi (`manequinQur()`):
 * kapsula + silindr + shar. Bu o'yinchoq ko'rinardi — professional
 * studiyaga o'xshamasdi.
 *
 * Endi maneken Sketchfab'dan olingan haqiqiy model:
 *   • tana (ko'krak, bel, qorin) — anatomik nisbatlarda;
 *   • **bo'yin**;
 *   • **bosh** (kalla) — kiyim bilan birga turadi;
 *   • tepa tugma va tayanch ustuni.
 *   4 343 vertex · 5 916 uchburchak · **489 kB** (5.3 MB dan siqilgan).
 *
 * MODELDA QO'L YO'Q — bu xato emas. Tikuv manekeni qo'lsiz bo'ladi,
 * kiyim yengini shunga kiyib ko'rishadi. Qo'l qo'shilsa, u kiyim
 * ichidan chiqib ketardi.
 *
 * Yuklash bir marta — `kesh` tufayli har kiyim almashtirishda qayta
 * yuklanmaydi, `clone()` ishlatiladi.
 */
export const MANEKEN_URL = "/models/mannequin.glb";

/** Maneken balandligi (m) — tana bo'yi standarti */
export const MANEKEN_BOYI = 1.15;

/**
 * MANEKEN NUSXALARI HIMOYASI.
 *
 * `manekenUla` asinxron: `manekenYukla()` keshdan `.clone(true)` qaytaradi.
 * Agar React effekti tez-tez qayta ishga tushsa (kiyim rangi, `sahnaKalit`,
 * `pieces` o'zgarsa), bir nechta `then()` bir vaqtda tugaydi va sahnaga
 * IKKI-TUCHTA maneken qo'shilib qoladi — foydalanuvchi aynan shuni ko'rgan.
 *
 * Shu sababli har bir maneken ob'ektiga belgi qo'yamiz va qo'shishdan oldin
 * ildizdan (sahna yoki guruh) barcha eski nusxalarni topib olib tashlaymiz.
 * Bu `userData` ga tayanmaydi: guruh almashsa ham ishlaydi.
 */
const MANEKEN_BELGISI = "__atelierManeken";

/** Ildiz ostidagi barcha maneken nusxalarini olib tashlash */
export function barchaManekenlarniOl(ildiz: THREE.Object3D): number {
  const topildi: THREE.Object3D[] = [];
  ildiz.traverse((o) => {
    if (o.userData?.[MANEKEN_BELGISI] === true) topildi.push(o);
  });
  for (const m of topildi) m.parent?.remove(m);
  return topildi.length;
}

/**
 * MANEKEN PROPORSIYALARI (o'lchangan, taxmin emas).
 *
 * Model 1.7026 birlik balandlikda. Balandlik bo'yicha eni o'lchandi:
 *
 *   0–35%   tayanch poydevori va ustun
 *   ~50%    BEL — eng keng nuqta (eni 0.388 = bo'yning 22.8%)
 *   ~65%    bo'yin (0.271)
 *   75–85%  yelka (0.39–0.40)
 *   90–100% bosh (0.11–0.08)
 *
 * Bu raqamlar `manekenKiyimMos()` da kiyimni manekenga o'tkazish uchun
 * kerak: kiyim yelkasi maneken yelkasiga tushishi shart.
 */
export const MANEKEN_PROPORSIYA = {
  /** Bosh uchi (model balandligining ulushi) */
  boshUchi: 1.0,
  /**
   * Kiyimning YUQORI nuqtasi (yoqa / yelka choki) qayerga tushadi.
   *
   * 0.86 emas, 0.91: modelning eng tepasi — yoqa, yelka chokidan
   * bir necha santimetr balandroq. 0.86 da futbolka yelka choki
   * maneken yelkasidan 0.108 m pastda qolib, manekenning yelka
   * uchlari kiyim ustida chiqib turardi.
   */
  yelka: 0.91,
  /** Bo'yin */
  boyin: 0.66,
  /** Bel — eng keng nuqta */
  bel: 0.50,
  /** Tayanch poydevori shu yerdan boshlanadi (kiyim etagi bundan tepada) */
  tayanch: 0.35,
} as const;

/**
 * Kiyim qayerga o'tirishini belgilaydi.
 *
 * Tepa kiyimlar (futbolka, jaket, sviter) YELKAGA osiladi. Pastki
 * kiyimlar (short) esa BELGA — yelkaga chiqarilsa, xuddi bolalar
 * bavlag'idek ko'rinardi.
 */
const OTIRISH_NUQTASI: Partial<Record<GarmentType, number>> = {
  shorts_chain: 0.52, // bel (MANEKEN_PROPORSIYA.bel = 0.50)
};

/** Shu kiyim manekenga qayerda o'tirishi (maneken balandligining ulushi) */
export function manekenOtirishNuqtasi(tur: GarmentType): number {
  return OTIRISH_NUQTASI[tur] ?? MANEKEN_PROPORSIYA.yelka;
}

/**
 * QAYSI MODELDA MANEKEN CHIQADI.
 *
 * Talab: 2 ta model kiyimi bilan manekenda, qolgan ikkitasida faqat
 * maneken (kiyimsiz). Sabab amaliy: `denim_jacket` A-pozada (qo'llari
 * yozilgan) va `puffer_jacket` ham hajmli — ular manekenga "kiygizilgan"
 * ko'rinmaydi, kiyim o'zi yetarli. Qolganlari manekenda chiroyli turadi.
 *
 *   tshirt          manekenda  ✓
 *   v_neck_sweater  manekenda  ✓
 *   evening_dress   manekenda  ✓
 *   jacket          faqat kiyim
 *   puffer_jacket   faqat kiyim
 */
const MANEKENDA_CHIQADI: Partial<Record<GarmentType, boolean>> = {
  tshirt: true,
  evening_dress: true,
  jacket: false,   // A-pozada — kiyim o'zi yetarli
  shirt: true,
  shorts_chain: true,
  /* v_neck_sweater — Drive'da yo'q, procedural zaxira.
     Zaxira kiyim manekenga kiymaydi: u o'z shakli bilan turadi. */
  v_neck_sweater: false,
};

/** Shu kiyim manekenda ko'rsatiladimi? */
export function manekendaChiqadi(tur: GarmentType): boolean {
  return MANEKENDA_CHIQADI[tur] !== false;
}

/**
 * HAR KIYIM UCHUN ALOHIDA SOZLAMA.
 *
 * Modellar turli manbadan, turli masshtabda va turli POZADA kelgan.
 * Ularni bitta umumiy formula bilan moslashtirib bo'lmaydi — har biri
 * o'z ehtiyojini talab qiladi. Bu jadval aynan shuning uchun: har
 * modelning o'lchangan haqiqiy xususiyatiga mos raqam.
 *
 *   kengMasshtab — enni yelka eniga keltirish (1 = tegilmaydi)
 *   balandOshir  — balandlikni qo'shimcha cho'zish (1 = tegilmaydi)
 *
 * NEGA ALOHIDA:
 *   • `jacket` — A-POZADA (qo'llar yon tomonga yozilgan), eni 1.64 m.
 *     Uni eniga qarab kichraytirsak, jaketning tanasi ham kichrayib
 *     yo'qoladi (tekshirildi). Shuning uchun eniga tegilmaydi — faqat
 *     balandlik bo'yicha. Foydalanuvchi bu holatni ma'qullagan.
 *   • `v_neck_sweater` — yelkalari keng (eni 1.10 m), lekin qo'llari
 *     pastga tushgan. 1.45 koeffitsiyent bilan to'g'ri o'tiradi.
 *   • `tshirt` — eni 0.67 m; qisqa yenglar yon tomonda.
 *   • `evening_dress` — tor (0.40 m), kengaytirish kerak emas.
 *   • `puffer_jacket` — A-pozaga yaqin, eni katta.
 */
const KIYIM_SOZLAMA: Partial<Record<GarmentType, { kengMasshtab?: number; balandOshir?: number }>> = {
  /* A-pozadagi modellar — eniga TEGILMAYDI */
  /* A-pozada (qo'llari yozilgan) — eni bo'yicha TEGILMAYDI, faqat
     balandlik chegarasi ishlaydi. */
  jacket:         { kengMasshtab: 0 },
  /* Qo'llari pastga tushgan modellar — yelka eniga 45% mato
     qo'shimcha (yeng uchlari + mato qalinligi). */
  tshirt:         { kengMasshtab: 1.45 },
  /* Kechki libos — tor, belga o'tiradi; ko'krak qismi ham yopiladi */
  evening_dress:  { kengMasshtab: 1.25 },
  v_neck_sweater: { kengMasshtab: 1.45 },
  shorts_chain:   { kengMasshtab: 1.10 },
  shirt:          { kengMasshtab: 1.45 },
};

/**
 * Manekenni yuklaydi va sahnaga tayyorlaydi.
 *
 * @param boyi  nishon balandlik (m). Standart `MANEKEN_BOYI`.
 * @returns guruh + modelning haqiqiy kengligi (kokrak), yoki `null`.
 */
export async function manekenYukla(boyi = MANEKEN_BOYI): Promise<{
  group: THREE.Group;
  kokrak: number;
} | null> {
  const model = await glbYukla(MANEKEN_URL);
  if (!model) return null;

  const quti = new THREE.Box3().setFromObject(model);
  const olcham = quti.getSize(new THREE.Vector3());
  const markaz = quti.getCenter(new THREE.Vector3());

  const k = olcham.y > 0.001 ? boyi / olcham.y : 1;
  model.scale.setScalar(k);
  model.position.set(-markaz.x * k, -quti.min.y * k, -markaz.z * k);

  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (!mat) return;
    /* Teksturani SAQLAYMIZ — manekenning o'z mato rangi bor.
       Faqat yorug'lik sozlamalari. */
    mat.roughness = Math.max(0.5, mat.roughness ?? 0.8);
    mat.metalness = 0.04;
    mat.side = THREE.DoubleSide;
    mat.needsUpdate = true;
  });

  /*
   * KO'KRAK CHIQIB QOLISHI — GEOMETRIK YECHIM.
   *
   * Tikuv qolipi (dress form) ko'kragi haqiqiy tana kabi oldinga chiqadi,
   * kiyim esa GLB da TEKIS PANEL — ichida ko'krak shakli yo'q. Natijada
   * ko'krak uchlari matodan tashqariga chiqib qoladi.
   *
   * Material hiylasi (`depthWrite`) yaramaydi: u butun tanani mato
   * ostidan ko'rsatib qo'ydi.
   *
   * To'g'ri yechim — QOLIPNI CHUQURLIK BO'YICHA BIR OZ YASSILASH.
   * Tikuv qolipi allaqachon ideallashtirilgan silliq forma; uni Z da
   * 14% yassilasak, ko'krak mato ichiga kirib ketadi, old-orqa
   * proporsiya esa deyarli sezilmaydi. Bu eksport qilinadigan GLB ga
   * tegmaydi — faqat sahnadagi nusxaga.
   *
   * Yassi o'rash (wrapper) orqali: model allaqachon y=0 da, x/z markazi
   * 0 da. O'ramning Z masshtabi shu markazga nisbatan ishlaydi.
   */
  const orash = new THREE.Group();
  orash.add(model);
  orash.scale.z = 0.78;
  return { group: orash, kokrak: olcham.x * k };
}


/* ─────────────────── Kiyim ↔ maneken mosligi ─────────────────── */

/**
 * Kiyimni manekenga "kiydiradi".
 *
 * MUAMMO: `glbTayyorla()` kiyimni polga qo'yadi (pastdan Y=0) va uni
 * o'z balandligiga normallashtiradi. Maneken ham xuddi shunday. Natijada:
 *
 *   • futbolka 0.72 m balandlikda pol atrofida turadi;
 *   • maneken 1.15 m balandlikda turadi;
 *   • ular **ustma-ust tushmaydi** — kiyim manekendan pastda qoladi.
 *
 * YECHIM: kiyimni maneken tanasining YELKA–ETAK oralig'iga o'tkazamiz.
 *
 * @param kiyim      tayyorlangan kiyim guruhi (Y=0 da turadi)
 * @param kiyimBoyi  kiyimning haqiqiy balandligi (m)
 * @param manekenBoyi maneken balandligi (m)
 */
export function manekenKiyimMos(
  kiyim: THREE.Object3D,
  kiyimBoyi?: number,
  manekenBoyi = MANEKEN_BOYI,
  tur?: GarmentType
): void {
  /* Kiyim yuqori nuqtasi shu yerga o'tiradi: tepa kiyim — yelka,
     pastki kiyim (short) — bel. */
  const nuqta = tur ? manekenOtirishNuqtasi(tur) : MANEKEN_PROPORSIYA.yelka;
  const nishon = manekenBoyi * nuqta;

  /*
   * IDEMPOTENTLIK — ENG MUHIM QISM.
   *
   * Bu funksiya bir necha marta chaqirilishi mumkin (React effekti qayta
   * ishga tushadi, kiyim rangi o'zgaradi, `sahnaKalit` yangilanadi).
   *
   * Agar har safar JORIY qutini o'lchab, masshtab va siljish qo'llasak,
   * o'zgarishlar TO'PLANADI: 1.0 → 0.56 → 0.31 → 0.17 ... — kiyim va
   * maneken asta-sekin kichrayib, pastga cho'kib ketadi. Aynan shu
   * foydalanuvchi ko'rgan «crash» edi.
   *
   * Shuning uchun ASL (bazaviy) qutini `userData` da bir marta saqlaymiz
   * va har chaqiruvda o'shandan hisoblaymiz. Natija har doim bir xil.
   */
  const baza = kiyim.userData.bazaQuti as
    | { minY: number; maxY: number; eni: number }
    | undefined;
  if (!baza) {
    /* Joriy (allaqachon `glbTayyorla` masshtabini olgan) holatdagi quti.
       Keyingi chaqiruvlarda faqat shu baza ishlatiladi — to'planish yo'q. */
    const q = new THREE.Box3().setFromObject(kiyim);
    if (q.isEmpty()) {
      kiyim.position.y += nishon - (kiyimBoyi ?? 1.0);
      return;
    }
    kiyim.userData.bazaQuti = {
      minY: q.min.y,
      maxY: q.max.y,
      eni: Math.max(q.max.x - q.min.x, 1e-6),
      /* Joriy pozitsiya va masshtab — keyingi chaqiruvlar shu MUTLAQ
         holatdan qayta hisoblaydi, joriydan emas. */
      posY: kiyim.position.y,
      sc: kiyim.scale.x,
      scY: kiyim.scale.y,
      scZ: kiyim.scale.z,
    };
  }
  const asl = kiyim.userData.bazaQuti as {
    minY: number; maxY: number; eni: number;
    posY: number; sc: number; scY: number; scZ: number;
  };
  const baland = Math.max(asl.maxY - asl.minY, 1e-6);
  const eni = asl.eni;

  /*
   * MASSHTAB — YELKA KENGLIGI BO'YICHA.
   *
   * Modellar turli masshtabda keladi va eng muhimi — turli POZADA:
   *
   *   t_shirt        eni = bo'yining  93%  (yenglar yon tomonda)
   *   denim_jacket   eni = bo'yining 155%  (A-pozada, qo'llar yozilgan)
   *   evening_dress  eni = bo'yining  35%
   *
   * Maneken yelkasi esa ~23% (0.394 / 1.70). Kiyimni faqat balandlikka
   * qarab joylashtirsak, jaket manekenni butunlay yutib yuboradi va
   * futbolkaning yelkalari manekendan kengroq bo'lib, bo'yni ichida
   * qoladi — aynan foydalanuvchi ko'rgan muammo.
   *
   * Shuning uchun kiyim ENINI yelka eniga keltiramiz. Kiyim tanaga
   * o'tirishi uchun yelka eni manekennikidan bir oz keng bo'lishi
   * tabiiy (mato qalinligi).
   */
  /*
   * MANEKEN O'LCHAMLARI (haqiqiy, `sewing_mannequin.glb` dan o'lchangan).
   *
   *   0%    pol (tayanch)
   *   10%   tayanch ustuni
   *   35%   bel boshlanishi
   *   50%   BEL — eng keng nuqta
   *   65%   bo'yin
   *   82%   YELKA
   *   90%   bosh
   *
   * Kiyimning YELKA kengligi manekennikidan 8-12% keng bo'lishi kerak:
   * mato tanaga yopishib tursin, ko'krak choklari ostidan chiqib
   * ketmasin. 20%+ keng bo'lsa maneken ko'kragi mato ichida qoladi va
   * tashqaridan "chiqib turadi" — foydalanuvchi ko'rgan nuqson.
   */
  /*
   * NEGA 0.343, 0.233 EMAS.
   *
   * Maneken — TIKUV qolipi (dress form), tor: haqiqiy yelka 0.268 m.
   * Kiyim esa haqiqiy odam o'lchamida tikilgan model (futbolka eni
   * 0.67 m — yeng uchlari bilan). Kiyimni qolipning yelka suyagiga
   * (0.268) tenglashtirsak, u proporsional ravishda qisqaradi va
   * «krop-top» bo'lib qoladi (balandligi 0.72 → 0.32 m).
   *
   * Shuning uchun nisbat QOLIP EMAS, TANA o'lchamidan olinadi:
   * yelka ~0.394 m (1.15 m bo'yning 34%i) — bu haqiqiy odam
   * proporsiyasiga yaqin va kiyim o'z shaklini saqlaydi.
   */
  const MANEKEN_YELKA = manekenBoyi * 0.343; // 1.15 m da ~0.394 m

  /* Chegaralar: kiyim juda tor bo'lsa uni KATTALASHTIRMAYMIZ —
     bu proporsiyani buzadi. Faqat juda keng bo'lsa kichraytiramiz. */
  const sozlama = tur ? KIYIM_SOZLAMA[tur] : undefined;
  const kengK = sozlama?.kengMasshtab ?? 1.45;
  const kerak = MANEKEN_YELKA * kengK;

  let k = 1;
  /*
   * `kengK > 0` — kenglikni nishonga keltiramiz: kichraytirish HAM,
   * kattalashtirish HAM. A-pozadagi jaketda `kengK = 0` — qo'llari
   * yozilgan model tor manekenga siqilsa proporsiya buziladi, shuning
   * uchun eni tegilmaydi (faqat balandlik chegarasi ishlaydi).
   */
  if (kengK > 0) k = kerak / eni;

  /* Qo'shimcha: etak pol ostiga tushmasin */
  if (baland * k > nishon) k = Math.min(k, nishon / baland);

  /*
   * QO'LLASH — MUTLAQ holatdan (idempotent).
   *
   * `bazaQuti` da kiyimning BIRINCHI chaqiruvdagi holati saqlangan:
   * pozitsiyasi (`posY`), masshtabi (`sc…`) va jahon qutisi.
   *
   * Har chaqiruvda masshtab va joyni shu BAZADAN qayta hisoblaymiz —
   * `multiplyScalar` yoki `+=` ishlatmaymiz, aks holda effekt bir necha
   * marta ishlaganda o'zgarish to'planib, kiyim kichrayib cho'kib ketadi.
   *
   * Geometriya formulasi: bazadagi jahon tepasi
   *     tepa = posY + (qMaxY − posY)
   * Masshtabni `sc·k` ga o'zgartirsak, lokal tepa `k` marta bo'ladi:
   *     tepa' = P + (qMaxY − posY)·k  =  nishon
   *   ⇒ P = nishon − (qMaxY − posY)·k
   */
  kiyim.scale.set(asl.sc * k, asl.scY * k, asl.scZ * k);
  kiyim.position.y = nishon - (asl.maxY - asl.posY) * k;

  /* DIAGNOSTIKA — keyingi sessiyada tekshirish uchun */
  kiyim.userData.moslangan = {
    k: Number(k.toFixed(4)),
    tepa: Number((nishon).toFixed(3)),
    manekenYelka: Number((manekenBoyi * 0.82).toFixed(3)),
  };
}

/**
 * Manekenni kiyim guruhiga ulaydi va kiyimni manekenga moslashtiradi.
 *
 * HAR QANDAY kiyim uchun ishlaydi: GLB, procedural (`shirt`,
 * `shorts_chain`), foydalanuvchi chizgan andoza. Ilgari maneken faqat
 * GLB tarmog'ida qo'shilib, qolgan kiyimlar yalang'och osilib turardi.
 *
 * @param guruh kiyim turgan guruh — maneken shu yerga qo'shiladi
 * @param tur   kiyim turi — to'liq tana modellari o'z tanasini olib keladi
 * @param bekor effekt tozalanganini bildiruvchi bayroq
 */
export function manekenUla(
  guruh: THREE.Object3D,
  tur: GarmentType,
  bekor: () => boolean
): void {
  if (glbToliqTana(tur)) return;       // puffer: o'z tanasi bor
  if (!manekendaChiqadi(tur)) return;  // A-pozadagi modellar — faqat kiyim
  manekenYukla().then((manq) => {
    if (bekor() || !manq) return;
    manq.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.renderOrder = 1;
    });
    /*
     * IKKI QATLAMLI GURUH MANTIG'I.
     *
     *   tashqi guruh (guruh)   — aylanish, tebranish. Maneken HAM shu yerda.
     *   └── ichki guruh        — masshtab va siljish. Faqat kiyim.
     *
     * Ilgari masshtab tashqi guruhga qo'llanardi va maneken undan
     * tashqariga chiqarilardi. Natijada sahna aylanganda kiyim aylanib,
     * maneken joyida qolardi — foydalanuvchi ko'rgan «crash».
     *
     * Endi masshtab faqat ichki guruhga tegadi, maneken esa tashqi
     * guruhga qo'shiladi: aylanish va tebranish ikkalasiga birdek
     * ta'sir qiladi, kiyim esa baribir manekenga o'tirib turadi.
     */
    /*
     * QATLAMLAR:
     *   `guruh`        — KIYIM modeli (masshtab va siljish shu yerga).
     *   `guruh.parent` — o'rab turuvchi guruh: aylanish va tebranish
     *                     (Studio'da `s.grp`, ModelLab'da ham shunday).
     *
     * Maneken TASHQI guruhga qo'shiladi, kiyim modeli ichiga EMAS.
     * Ichiga qo'shilsa, kiyimning masshtabi va siljishi manekenga ham
     * qo'llanib, u surilib ketardi. Tashqi guruhga qo'shilsa esa u
     * kiyim bilan birga aylanadi — sahna aylanganda ikkalasi birga
     * harakatlanadi, ajralib qolmaydi.
     */
    manekenKiyimMos(guruh, glbBalandlik(tur), MANEKEN_BOYI, tur);

    /*
     * BIR VAQTDA TUGAGAN YUKLASH — HIMOYA.
     *
     * `manekenYukla()` keshdan darhol `clone()` qaytaradi, shuning uchun
     * bir necha `then()` deyarli bir zumda ishga tushadi. Har biri
     * "eski nusxani olib tashla + yangisini qo'sh" qilsa ham, ular
     * BIR-BIRINI ko'rmaydi: 2-sonli `then()` ishlaganda 1-sonli maneken
     * hali `userData` ga yozilmagan bo'lishi mumkin.
     *
     * Shuning uchun `userData` ga tayanmaymiz: sahnaning ILDIZIDAN
     * barcha belgilangan manekenlarni topib olib tashlaymiz.
     */
    let ildiz: THREE.Object3D = guruh;
    while (ildiz.parent) ildiz = ildiz.parent;
    barchaManekenlarniOl(ildiz);

    /* `manekenYukla` pozitsiya va masshtabni ALLAQACHON normallashtirgan
       (polga qo'yilgan, markazi nolga keltirilgan). Ularga TEGMAYMIZ. */
    manq.group.userData[MANEKEN_BELGISI] = true;
    (guruh.parent ?? guruh).add(manq.group);
    guruh.userData.maneken = manq.group;
  });
}

/** Kiyim guruhiga ulangan manekenni olib tashlash */
export function manekenniOl(kiyim: THREE.Object3D): void {
  const manq = kiyim.userData.maneken as THREE.Object3D | undefined;
  if (manq) {
    manq.parent?.remove(manq);
    kiyim.userData.maneken = undefined;
  }
}
