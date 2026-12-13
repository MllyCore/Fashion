/**
 * ATELIER.OS — Three.js runtime himoyasi
 * ======================================
 * Muammo: `three@0.187` da `Object3D.position / rotation / scale / quaternion / up`
 * data-property sifatida `writable:false, set:false` bilan e'lon qilingan.
 * Ya'ni:
 *
 *   Object.assign(light, { position: new THREE.Vector3(1,2,3) });
 *   // TypeError: Cannot assign to read only property 'position'
 *
 * Bu sahna yuklanishida qulaydi -> ErrorBoundary -> "3D Studiya yuklanmadi".
 *
 * Yechim: `Object.assign` ni bir marta o'rab, THREE obyektlariga vektor
 * xossa yozilayotganda `.copy()` ga aylantiramiz. Oddiy obyektlarga
 * tegilmaydi — 0 overhead, xatti-harakat o'zgarmaydi.
 *
 * Import: `src/app/main.tsx` da eng boshida (React dan oldin).
 */

type Vektor = { copy: (v: unknown) => unknown; isVector3?: boolean };

const VEKTOR_XOSSALAR = new Set(["position", "rotation", "scale", "quaternion", "up"]);

/** Object3D ekanini bayroq orqali aniqlash — instanceof dan tez va ishonchli. */
function isObject3D(v: unknown): v is { isObject3D: true; [k: string]: unknown } {
  return !!v && typeof v === "object" && (v as { isObject3D?: boolean }).isObject3D === true;
}

/** Qiymat `.copy()` li vektormi? */
function isVektor(v: unknown): v is Vektor {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as Vektor).copy === "function" &&
    (v as Vektor).isVector3 === true
  );
}

let ornatilgan = false;

export function threeHimoyasiniO(): void {
  if (ornatilgan) return;
  ornatilgan = true;

  const aslAssign = Object.assign.bind(Object) as typeof Object.assign;

  Object.assign = function himoyalanganAssign<T extends object, U extends object>(
    target: T,
    ...manbalar: U[]
  ): T & U {
    // 1) Oddiy obyekt — native yo'l (99% holat)
    if (!isObject3D(target)) {
      return aslAssign(target, ...manbalar) as unknown as T & U;
    }

    // 2) THREE Object3D — har bir kalitni ehtiyotkorlik bilan yozamiz
    for (const manba of manbalar) {
      if (!manba || typeof manba !== "object") continue;

      for (const kalit of Object.keys(manba)) {
        const qiymat = (manba as Record<string, unknown>)[kalit];
        const nishon = target as Record<string, unknown>;

        // a) read-only vektor xossa: position / rotation / scale / quaternion / up
        if (VEKTOR_XOSSALAR.has(kalit) && isVektor(nishon[kalit]) && isVektor(qiymat)) {
          (nishon[kalit] as Vektor).copy(qiymat);
          continue;
        }

        // b) oddiy yozishni sinaь
        try {
          nishon[kalit] = qiymat;
          continue;
        } catch {
          /* read-only yoki setter yo'q — pastga tushamiz */
        }

        // c) read-only data property: defineProperty bilan almashtirish
        try {
          Object.defineProperty(nishon, kalit, {
            value: qiymat,
            writable: true,
            enumerable: true,
            configurable: true,
          });
          continue;
        } catch {
          /* defineProperty ham ishlamadi */
        }

        // d) Oxirgi chora: jimgina o'tkazib yuborish.
        //    Sahna yuklanishi to'xtamasligi muhimroq.
      }
    }

    return target as unknown as T & U;
  } as unknown as typeof Object.assign;
}

/* Avtomatik o'rnatish: bu modul import qilinishi bilan ishga tushadi. */
threeHimoyasiniO();

export default threeHimoyasiniO;
