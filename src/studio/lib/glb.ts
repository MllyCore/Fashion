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
export const GLB_MODELLAR: Partial<Record<GarmentType, string>> = {
  v_neck_sweater: "/models/v_neck_sweater.glb",
  puffer_jacket: "/models/puffer_jacket.glb",
  tshirt: "/models/t_shirt.glb",
  jacket: "/models/denim_jacket.glb",
  evening_dress: "/models/evening_dress.glb",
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
  v_neck_sweater: 1.18,
  puffer_jacket: 1.0,    // jaket (A-pozada, qo'li yozgan)
  tshirt: 0.72,          // futbolka: yelka–etak (optimizer --balandlik=0.72)
  jacket: 1.05,          // denim jaket: model o'zida 86.9→156.1 birlik
  /* Kechki libos: yubka tayanch ustuni ustida to'xtaydi.
     Maneken balandligi 1.15 m, tayanch 35% dan boshlanadi = 0.40 m.
     Yubka undan uzun bo'lsa poydevorga kirib ketadi — 1.05 m optimal:
     yelka (0.99) dan polga (0.13) qadar yetadi, ustun ko'rinmaydi. */
  evening_dress: 1.05,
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
  const quti = new THREE.Box3().setFromObject(g);
  const olcham = quti.getSize(new THREE.Vector3());
  const markaz = quti.getCenter(new THREE.Vector3());

  /* O'lchov: balandlikni nishonga keltiramiz */
  const k = olcham.y > 0.001 ? nishonBalandlik / olcham.y : 1;
  g.scale.setScalar(k);
  g.position.set(-markaz.x * k, -quti.min.y * k, -markaz.z * k);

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

  return { group: model, kokrak: olcham.x * k };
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

  const quti = new THREE.Box3().setFromObject(kiyim);
  if (quti.isEmpty()) {
    /* Geometriya yo'q — faqat ma'lum balandlik bilan suriladi */
    kiyim.position.y += nishon - (kiyimBoyi ?? 1.0);
    return;
  }

  /* 1) MASSHTAB — faqat pol uchun.
     Kiyim `glbTayyorla()` / `kiyimYasa()` dan keyin allaqachon kerakli
     balandlikda keladi, shuning uchun odatiy holatda masshtab 1.
     Yagona istisno: kiyim maneken yelkasidan polgacha bo'lgan masofadan
     UZUN bo'lsa (sviter 1.18 m — yelka 0.99 m) — etak pol ostiga tushib,
     "yerga sudralgan"dek ko'rinadi. Shunda proporsional kichraytiramiz.
     Eni bo'yicha masshtablash QILINMAYDI: jaketning yenglari yon tomonga
     yoyilgan (X 1.55 m) va u butun kiyimni kichraytirib yuborardi. */
  const baland = quti.max.y - quti.min.y;
  const k = baland > nishon && baland > 1e-6 ? nishon / baland : 1;

  /* 2) JOYLASHTIRISH. Masshtabdan keyin qutining tepasi `quti.max.y * k`
     da bo'ladi (guruh o'qiga nisbatan), uni `nishon` ga keltiramiz.
     Masshtabdan keyin qutining pastki nuqtasi ham siljiydi. */
  const siljish = nishon - quti.max.y * k;

  /* MUHIM: `kiyim.position` ni emas, BOLALARNI suramiz.
     `manekenUla` manekenni shu guruhning ICHIGA qo'shadi. Agar guruhning
     o'zi surilsa, maneken ham u bilan birga ketadi — natijada kiyim
     yelkada, maneken esa 0.33 m tepada qolib, ustma-ust tushmaydi
     (aynan shu xato topilgan edi). Bolalarni sursak, keyin qo'shilgan
     maneken tegilmaydi. */
  for (const bola of [...kiyim.children]) {
    if (k < 1) bola.scale.multiplyScalar(k);
    bola.position.y = bola.position.y * k + siljish;
  }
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
  if (glbToliqTana(tur)) return; // puffer: o'z tanasi bor
  manekenYukla().then((manq) => {
    if (bekor() || !manq) return;
    manq.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.renderOrder = 1;
    });
    manekenKiyimMos(guruh, glbBalandlik(tur), MANEKEN_BOYI, tur);
    guruh.add(manq.group);
  });
}
