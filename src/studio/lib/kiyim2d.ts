/**
 * ATELIER.OS — 2D andozadan 3D kiyim qurish
 * =========================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Avval 3D manequin faqat **kiyim turi** (`tshirt`, `puffer_jacket`, ...)
 * va **rang**dan qurilardi. Foydalanuvchi 2D maydonda qanday shakl
 * chizsa ham, 3D da har doim bir xil "zavod" modeli ko'rinardi — ya'ni
 * chizilgan loyiha bilan 3D o'rtasida aloqa umuman yo'q edi.
 *
 * Endi 3D **chizilgan andozadan** quriladi:
 *
 *   1. `yolKonturi()` — `PatternPiece.anchors` (Bezier bilan) tekis
 *      kontur nuqtalariga aylantiriladi;
 *   2. `siluetOlchamlari()` — konturning eng/kenglik/balandligi va
 *      yon profilidan kiyimning haqiqiy o'lchamlari olinadi;
 *   3. `qobiqQur()` — kontur XY tekisligida yotadi, so'ng **aylanma
 *      jism** sifatida tanaga o'raladi: har bir kontur nuqtasi tananing
 *      markazidan o'tuvchi ellipsga proyeksiya qilinadi. Natijada panel
 *      «yassi qog'oz» emas, tanaga kiyilgan mato bo'lib chiqadi.
 *
 * Shuning uchun: tor andoza — tor kiyim, keng andoza — keng kiyim,
 * uzun andoza — uzun kiyim. 2D nima chizilsa, 3D da o'sha.
 *
 * ⚠ THREE.Object3D.position / .rotation / .scale — READ-ONLY.
 *   Faqat `.position.set()` / `.rotation.set()` ishlatiladi.
 */

import * as THREE from "three";
import type { PatternPiece, Vec2 } from "../../shared/types.ts";

/* ─────────────────────────── Kontur ─────────────────────────── */

/** Kubik Bezier nuqtasi */
function bezier(
  p0: Vec2, c1: Vec2, c2: Vec2, p1: Vec2, t: number
): Vec2 {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  };
}

/**
 * Bo'lakning to'liq konturi — tekis nuqtalar massivi.
 *
 * `cpIn` / `cpOut` mavjud bo'lsa segment egri chiziq, aks holda to'g'ri
 * chiziq bo'ladi. Egri segmentlar 8 bo'lakka bo'linadi — ko'z uchun
 * silliq, hisoblash uchun arzon.
 */
export function yolKonturi(piece: PatternPiece, qadamlar = 8): Vec2[] {
  const a = piece.anchors;
  if (!Array.isArray(a) || a.length < 2) return [];

  const nuqtalar: Vec2[] = [];
  const soni = piece.closed ? a.length : a.length - 1;

  for (let i = 0; i < soni; i++) {
    const joriy = a[i];
    const keyingi = a[(i + 1) % a.length];

    const p0 = { x: joriy.x, y: joriy.y };
    const p1 = { x: keyingi.x, y: keyingi.y };

    /* Ikkala tomon ham nazorat nuqtasiga ega bo'lsa — egri chiziq.
       Aks holda to'g'ri chiziq (noto'g'ri "burilish" qilmasin). */
    const c1 = joriy.cpOut && keyingi.cpIn ? joriy.cpOut : p0;
    const c2 = joriy.cpOut && keyingi.cpIn ? keyingi.cpIn : p1;

    const egri = joriy.cpOut || keyingi.cpIn;

    if (egri) {
      for (let k = 0; k < qadamlar; k++) {
        nuqtalar.push(bezier(p0, c1, c2, p1, k / qadamlar));
      }
    } else {
      nuqtalar.push(p0);
    }
  }

  /* Yopiq kontur — birinchi nuqta oxiriga takrorlanmasin */
  return nuqtalar;
}

/** Konturning chegaralari (mm, sahna koordinatasida) */
export function konturBbox(nuqtalar: Vec2[]): {
  x0: number; x1: number; y0: number; y1: number;
  eng: number; balandlik: number;
} | null {
  if (!nuqtalar.length) return null;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of nuqtalar) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, x1, y0, y1, eng: x1 - x0, balandlik: y1 - y0 };
}

/* ─────────────────────── O'lchamlar ─────────────────────── */

export interface KiyimOlchamlari {
  /** Ko'krak kengligi (m) — andozaning eng keng qismidan */
  kokrak: number;
  /** Etak kengligi (m) */
  etak: number;
  /** Kiyim uzunligi (m) */
  uzunlik: number;
  /** Yonlar orasidagi masofa — tanaga o'ralish darajasi */
  oraliq: number;
  /** Old/orqa aniqlanganmi */
  oldBormi: boolean;
  orqaBormi: boolean;
  /** Chizilgan yenglarning eng uzuni (m), 0 — yeng yo'q */
  yeng: number;
}

/** Panel id sini tanish: old / orqa / yeng / boshqa */
export function panelTuri(id: string): "old" | "orqa" | "yeng" | "boshqa" {
  const s = id.toLowerCase();
  if (s.startsWith("front")) return "old";
  if (s.startsWith("back") || s.startsWith("orqa")) return "orqa";
  if (s.startsWith("sleeve") || s.startsWith("yeng")) return "yeng";
  return "boshqa";
}

/**
 * Chizilgan andozadan kiyim o'lchamlarini hisoblash.
 *
 * O'lchov birligi: sahna mm. Tana bo'yi ~1.15 m deb olinadi va andoza
 * shunga nisbatan masshtablanadi, lekin **nisbatlar saqlanadi** —
 * asosiy ma'lumot shu.
 */
export function siluetOlchamlari(pieces: PatternPiece[]): KiyimOlchamlari {
  const yaroqli = pieces.filter(
    (p) => p && Array.isArray(p.anchors) && p.anchors.length >= 2
  );

  let oldBormi = false, orqaBormi = false;
  let engKattaBalandlik = 0;
  let kokrakMm = 0;
  let etakMm = 0;
  let yengMm = 0;

  /* KOKRAK faqat old/orqa paneldan olinadi — bu tana aylanasi.
     Ilgari barcha panellar ichida eng kengi olinardi va yon cho'ntak
     yoki kvolt paneli "kokrak" bo'lib qolardi. Endi tana paneli
     bo'lmasa — zaxira sifatida eng katta panel ishlatiladi. */
  let tanaEng = 0;

  for (const p of yaroqli) {
    const bb = konturBbox(yolKonturi(p, 6));
    if (!bb || bb.eng <= 0 || bb.balandlik <= 0) continue;

    const turi = panelTuri(p.id);

    if (turi === "old") {
      oldBormi = true;
      tanaEng = Math.max(tanaEng, bb.eng);
      etakMm = Math.max(etakMm, bb.eng);
      engKattaBalandlik = Math.max(engKattaBalandlik, bb.balandlik);
    } else if (turi === "orqa") {
      orqaBormi = true;
      tanaEng = Math.max(tanaEng, bb.eng);
      engKattaBalandlik = Math.max(engKattaBalandlik, bb.balandlik);
    } else if (turi === "yeng") {
      yengMm = Math.max(yengMm, Math.max(bb.balandlik, bb.eng));
    }
  }

  kokrakMm = tanaEng;

  /* Faqat yeng chizilgan bo'lsa — tana uchun zaxira o'lcham */
  if (kokrakMm === 0) {
    const barcha = yaroqli
      .map((p) => konturBbox(yolKonturi(p, 6)))
      .filter((b): b is NonNullable<typeof b> => !!b);
    kokrakMm = barcha.reduce((s, b) => Math.max(s, b.eng), 400);
    etakMm = kokrakMm;
    engKattaBalandlik = barcha.reduce((s, b) => Math.max(s, b.balandlik), 600);
  }

  /* mm → m.
     Masshtab: 1 mm andozada = 1 mm haqiqiy tana. Ilgari butun andoza
     "eng baland panel = 1.15 m" qilib cho'zilardi va natijada short ham,
     jaket ham, futbolka ham bir xil uzunlikda chiqardi. Endi andozaning
     o'z nisbati saqlanadi — short 420 mm, jaket 800 mm. */
  const MM = 0.001;
  /* Zaxira: panel balandligi 0 bo'lsa (faqat yeng chizilgan) — tana bo'yi */
  const balandMm = engKattaBalandlik > 0 ? engKattaBalandlik : 1150;

  return {
    kokrak: Math.max(0.16, kokrakMm * MM),
    etak: Math.max(0.16, etakMm * MM),
    /* Kiyim uzunligi — eng baland panelning haqiqiy balandligi */
    uzunlik: Math.max(0.2, balandMm * MM),
    oraliq: Math.max(0.1, kokrakMm * MM),
    oldBormi,
    orqaBormi,
    yeng: yengMm * MM,
  };
}

/* ─────────────────── Kontur → 3D qobiq ─────────────────── */

/**
 * Bitta panelni **tanaga o'ralgan qobiq** sifatida qurish.
 *
 * Mantiq: kontur nuqtasi (x, y) → silindr yuzasidagi nuqta.
 *   • `y`  → balandlik (pastdan yuqoriga)
 *   • `x`  → aylana bo'ylab burchak (markazdan chap/o'ngga)
 *
 * Shuning uchun andozaning kengligi kiyimning **qamrovi**ni beradi:
 * keng andoza — keng kiyim, tor andoza — tor kiyim. Kontur markazi
 * esa tananing old (yoki orqa) tomoniga to'g'ri keladi.
 */
function qobiqQur(
  kontur: Vec2[],
  bb: { x0: number; x1: number; y0: number; y1: number; eng: number; balandlik: number },
  olcham: KiyimOlchamlari,
  yon: "old" | "orqa" | "yeng",
  zSiqish = 0.62
): THREE.BufferGeometry {
  const N = kontur.length;
  if (N < 3) return new THREE.BufferGeometry();

  /* Balandlik va qamrov */
  const H = olcham.uzunlik;
  const yarimQamrov = (yon === "yeng" ? olcham.kokrak * 0.34 : olcham.kokrak * 0.5);

  /* Yon tomon burchagi: old = 0, orqa = π */
  const boshBurchak = yon === "orqa" ? Math.PI : 0;

  /* Har bir kontur nuqtasi uchun 3D koordinata.
     Kontur yopiq bo'lsa ham, UV to'g'ri bo'lishi uchun chekka bo'ylab. */
  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  /* Kontur nuqtalarini normal holatga keltiramiz:
     x → -1..1 (kenglik), y → 0..1 (balandlik) */
  const nx = (x: number) => ((x - bb.x0) / (bb.eng || 1)) * 2 - 1;
  const ny = (y: number) => (y - bb.y0) / (bb.balandlik || 1);

  /* Ichki nuqtalar: kontur bo'ylab yurib, tanaga proyeksiya qilamiz.
     Radius kontur nuqtasining gorizontal holatiga bog'liq: kontur
     markazida (nx=0) eng uzoq, chekkalarda (|nx|=1) yon tomonda. */
  for (let i = 0; i < N; i++) {
    const p = kontur[i];
    const u = nx(p.x);          // -1..1
    const v = ny(p.y);          // 0..1

    /* Burchak: panel markazidan yon tomonga yoyilish */
    const burchak = boshBurchak + u * (Math.PI * 0.52);

    /* Radius — tananing ellipsi. Yon tomonda biroz torroq. */
    const rx = yarimQamrov;
    const rz = yarimQamrov * zSiqish;

    const px = Math.sin(burchak) * rx;
    const pz = Math.cos(burchak) * rz;
    const py = v * H;

    positions.push(px, py, pz);
    uvs.push((u + 1) * 0.5, v);
  }

  /* Triangulyatsiya: konturni «yelpig'ich» usulida markazga bog'lash.
     Bu yopiq kontur uchun eng barqaror usul (ear-clipping shart emas). */
  let cx = 0, cy = 0, cz = 0;
  for (let i = 0; i < N; i++) {
    cx += positions[i * 3];
    cy += positions[i * 3 + 1];
    cz += positions[i * 3 + 2];
  }
  cx /= N; cy /= N; cz /= N;

  const markazIndeks = N;
  positions.push(cx, cy, cz);
  uvs.push(0.5, 0.5);

  for (let i = 0; i < N; i++) {
    const keyingi = (i + 1) % N;
    indices.push(markazIndeks, i, keyingi);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ─────────────────── Asosiy kirish ─────────────────── */

export interface AndozaNatijasi {
  group: THREE.Group;
  /** Hisoblangan o'lchamlar (UI da ko'rsatish uchun) */
  olcham: KiyimOlchamlari;
  /** Nechta panel 3D ga aylandi */
  panellar: number;
}

/**
 * Chizilgan andozalardan 3D kiyim qurish.
 *
 * Hech qanday panel yaroqsiz bo'lsa `null` qaytaradi — chaqiruvchi
 * zaxira (procedural) modelga o'tadi.
 */
export function andozadan3D(
  pieces: PatternPiece[],
  rang: string,
  tex?: THREE.Texture
): AndozaNatijasi | null {
  const yaroqli = pieces.filter(
    (p) =>
      p &&
      !p.hidden &&
      Array.isArray(p.anchors) &&
      p.anchors.length >= 3 &&
      konturBbox(yolKonturi(p, 4)) !== null
  );
  if (yaroqli.length === 0) return null;

  const olcham = siluetOlchamlari(yaroqli);

  const asosiy = new THREE.MeshStandardMaterial({
    map: tex ?? null,
    color: new THREE.Color(rang).multiplyScalar(1.02),
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const g = new THREE.Group();
  let panellar = 0;

  for (const p of yaroqli) {
    const kontur = yolKonturi(p, 10);
    const bb = konturBbox(kontur);
    if (!bb || bb.eng <= 0 || bb.balandlik <= 0) continue;

    const turi = panelTuri(p.id);
    const geo = qobiqQur(kontur, bb, olcham, turi === "boshqa" ? "old" : turi);
    if (!geo.getAttribute("position")) continue;

    const mesh = new THREE.Mesh(geo, asosiy);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    /* Orqa panelni biroz orqaga surib, old bilan ustma-ust tushmasin */
    if (turi === "orqa") mesh.position.set(0, 0, 0);
    else if (turi === "yeng") {
      /* Yeng — yon tomonga siljitiladi */
      const yon = p.id.includes("_l") || p.id.includes("left") ? -1 : 1;
      mesh.position.set(yon * olcham.kokrak * 0.5, olcham.uzunlik * 0.55, 0);
    }

    g.add(mesh);
    panellar++;
  }

  if (panellar === 0) return null;
  return { group: g, olcham, panellar };
}

/* ─────────────────── 3D manequin (tana) ─────────────────── */

/**
 * Manequin tanasi — kiyim ostidagi sokin, neytral figura.
 * Chizilgan kiyim qanchalik keng bo'lsa, tana shunchalik ichkarida
 * qoladi va kiyim «kiyilgan» ko'rinadi.
 */
export function manequinQur(kokrakKengligi: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: "#cfd4dc",
    roughness: 0.42,
    metalness: 0.35,
  });

  /* Ko'krak — ellips kesimli, kiyimdan ichkarida */
  const r = Math.max(0.09, kokrakKengligi * 0.42);
  const tana = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.92, 0.52, 12, 24), mat);
  tana.position.set(0, 0.52, 0);
  tana.scale.set(1, 1, 0.68);
  tana.castShadow = true;
  g.add(tana);

  /* Bo'yin */
  const boyin = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.32, 0.1, 20), mat);
  boyin.position.set(0, 0.88, 0);
  g.add(boyin);

  /* Bosh */
  const bosh = new THREE.Mesh(new THREE.SphereGeometry(r * 0.44, 28, 20), mat);
  bosh.position.set(0, 1.0, 0);
  bosh.scale.set(0.92, 1.2, 0.95);
  bosh.castShadow = true;
  g.add(bosh);

  return g;
}
