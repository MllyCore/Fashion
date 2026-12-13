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
