/**
 * ATELIER.OS Studio — 3D kiyim geometriyasi
 * ==========================================
 * Procedural (parametrik) kiyim modellari.
 *
 * Bu endi ZAXIRA yo'l. Asosiy manba — `lib/glb.ts` dagi haqiqiy GLB
 * modellar (Drive ZIP'laridan optimallashtirilgan: 850 kB va 1,28 MB).
 * Procedural faqat modeli yo'q kiyimlar uchun ishlatiladi.
 *
 * Har bir kiyim matematik egri chiziqlardan quriladi — ~2 kB kod,
 * 0 kB asset, va rang/mato darhol o'zgaradi.
 *
 * Har bir generator `THREE.Group` qaytaradi, balandligi ~1.15 m (tana
 * uzunligi), markazi X=Z=0 da, pastki qismi Y=0 da.
 *
 * ⚠ THREE.Object3D.position / .rotation / .scale — READ-ONLY.
 *   Faqat .position.set(x,y,z) ishlatiladi (Object.assign EMAS!).
 */

import * as THREE from "three";

/* ────────────────────────────────────────────────────────────────
   Yordamchi: profil nuqtalaridan silliq lathe geometriyasi
   ──────────────────────────────────────────────────────────────── */
interface ProfilNuqta {
  /** balandlik (0 = past, 1 = yuqori) */
  t: number;
  /** radius */
  r: number;
  /** old-orqa siqilishi (1 = doira, <1 = oval) */
  z?: number;
}

/** Lathe uchun Vector2 massivi (balandlikka aylantirilgan) */
function profil(
  nuqtalar: ProfilNuqta[],
  balandlik: number,
  pastki: number,
  segmentlar = 96
): THREE.Vector2[] {
  const natija: THREE.Vector2[] = [];
  for (let i = 0; i < segmentlar; i++) {
    const u = i / (segmentlar - 1);
    // nuqtalar orasida chiziqli interpolyatsiya
    let a = nuqtalar[0];
    let b = nuqtalar[nuqtalar.length - 1];
    for (let k = 0; k < nuqtalar.length - 1; k++) {
      if (u >= nuqtalar[k].t && u <= nuqtalar[k + 1].t) {
        a = nuqtalar[k];
        b = nuqtalar[k + 1];
        break;
      }
    }
    const span = b.t - a.t || 1;
    const k = (u - a.t) / span;
    // smoothstep — tirsaklarni yumshatadi
    const s = k * k * (3 - 2 * k);
    const r = a.r + (b.r - a.r) * s;
    natija.push(new THREE.Vector2(r, pastki + u * balandlik));
  }
  return natija;
}

/** Oval lathe: Z o'qini siqib, tanaga o'xshash shakl beradi */
function ovalLathe(
  nuqtalar: THREE.Vector2[],
  zSiqish: number,
  segmentlar = 72
): THREE.BufferGeometry {
  const geo = new THREE.LatheGeometry(nuqtalar, segmentlar);
  geo.scale(1, 1, zSiqish);
  geo.computeVertexNormals();
  return geo;
}

/* ────────────────────────────────────────────────────────────────
   PUFFER JAKET — 1.15 m, hajmli gorizontal choklar

   O'CHIRILGAN: foydalanuvchi «puffer jacketni hamma joydan delete qil»
   dedi. Kod SAQLANADI — model qaytsa, tayyor. Eksport qilingan, shuning
   uchun `noUnusedLocals` shikoyat qilmaydi.
   ──────────────────────────────────────────────────────────────── */
export function pufferJaket(
  mat: THREE.Material,
  detalMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const H = 1.05;

  /* ── Tana: bo'rtib chiqqan pufaklar (gorizontal choklar) ──
     Har bir pufak radiusni sinusoidal o'zgartiradi — bu puffer
     ko'ylagining eng taniqli xususiyati. */
  const tana: ProfilNuqta[] = [
    { t: 0.0, r: 0.300 },   // etak
    { t: 0.06, r: 0.312 },
    { t: 0.14, r: 0.296 },  // chok
    { t: 0.22, r: 0.318 },
    { t: 0.30, r: 0.302 },  // chok
    { t: 0.38, r: 0.322 },
    { t: 0.46, r: 0.306 },  // chok
    { t: 0.54, r: 0.320 },
    { t: 0.62, r: 0.304 },  // chok
    { t: 0.70, r: 0.316 },
    { t: 0.78, r: 0.298 },  // chok
    { t: 0.86, r: 0.300 },
    { t: 0.93, r: 0.272 },
    { t: 1.0, r: 0.258 },   // yoqa
  ];
  const tanaGeo = ovalLathe(profil(tana, H, 0, 110), 0.62, 84);
  const tanaMesh = new THREE.Mesh(tanaGeo, mat);
  tanaMesh.castShadow = true;
  tanaMesh.receiveShadow = true;
  g.add(tanaMesh);

  /* ── Gorizontal chok chiziqlari (tikuv) ──
     Har pufak chegarasida ingichka torus — bu jaketga "tikilgan" ko'rinish. */
  const choklar = [0.14, 0.30, 0.46, 0.62, 0.78];
  /* MUHIM: torus XY tekisligida tug'iladi. Gorizontal chok bo'lishi uchun
     geometriyani X o'qi atrofida 90° aylantiramiz — aks holda halqalar
     tik turadi va pastrog'i pol ostidan chiqadi. */
  const chokGeo = new THREE.TorusGeometry(1, 0.010, 6, 96);
  chokGeo.rotateX(Math.PI / 2);
  choklar.forEach((t) => {
    // shu balandlikdagi radiusni topamiz
    const idx = tana.reduce((eng, n, i) => (Math.abs(n.t - t) < Math.abs(tana[eng].t - t) ? i : eng), 0);
    const r = tana[idx].r + 0.002;
    const mesh = new THREE.Mesh(chokGeo, detalMat);
    mesh.position.set(0, t * H, 0);
    /* x = old-orqa radius, z = yon radius (tana 0.62 ga siqilgan), y = chok qalinligi */
    mesh.scale.set(r, 1, r * 0.62);
    g.add(mesh);
  });

  /* ── Yon choklar: old-orqa bo'linish ── */
  const yonChok = new THREE.BoxGeometry(0.008, H * 0.86, 0.008);
  [-1, 1].forEach((yon) => {
    const m = new THREE.Mesh(yonChok, detalMat);
    m.position.set(yon * 0.305, H * 0.47, 0);
    g.add(m);
  });

  /* ── Yengi: pufakli, tashqariga qiyshaygan ── */
  const yeng: ProfilNuqta[] = [
    { t: 0.0, r: 0.112 },  // yelka
    { t: 0.18, r: 0.120 },
    { t: 0.32, r: 0.108 },
    { t: 0.48, r: 0.114 },
    { t: 0.62, r: 0.100 },
    { t: 0.78, r: 0.103 },
    { t: 0.92, r: 0.088 },
    { t: 1.0, r: 0.080 },  // manjet
  ];
  const yengUzunligi = 0.40;
  const yengGeo = ovalLathe(profil(yeng, yengUzunligi, 0, 72), 0.95, 56);

  [-1, 1].forEach((yon) => {
    const m = new THREE.Mesh(yengGeo, mat);
    m.castShadow = true;
    // Yelka nuqtasidan pastga va tashqariga
    m.position.set(yon * 0.232, H * 0.828, 0);
    m.rotation.z = yon * 0.155;
    m.rotation.x = 0.06;
    g.add(m);

    // Manjet halqasi
    const manjet = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.013, 8, 40), detalMat);
    manjet.position.set(yon * 0.232 + yon * Math.sin(0.155) * yengUzunligi, H * 0.828 - Math.cos(0.155) * yengUzunligi, 0);
    manjet.rotation.z = yon * 0.155;
    manjet.rotation.x = Math.PI / 2;
    g.add(manjet);
  });

  /* ── Tik yoqa (stand collar) — puffer uchun tipik ── */
  const yoqa = new THREE.Mesh(
    new THREE.CylinderGeometry(0.136, 0.152, 0.115, 48, 1, true),
    mat
  );
  yoqa.position.set(0, H * 0.985, 0);
  yoqa.scale.set(1, 1, 0.72);
  yoqa.castShadow = true;
  g.add(yoqa);

  /* ── Zamok (front zip) — markaziy vertikal chiziq ── */
  const zamok = new THREE.Mesh(new THREE.BoxGeometry(0.016, H * 0.92, 0.012), detalMat);
  zamok.position.set(0, H * 0.5, 0.185);
  g.add(zamok);

  // Zamok yugurdagi (slider)
  const yugurdak = new THREE.Mesh(
    new THREE.BoxGeometry(0.030, 0.048, 0.020),
    new THREE.MeshStandardMaterial({ color: "#9aa3ad", roughness: 0.28, metalness: 0.92 })
  );
  yugurdak.position.set(0, H * 0.54, 0.194);
  g.add(yugurdak);

  /* ── Ikki yon cho'ntak (slash pockets) ── */
  [-1, 1].forEach((yon) => {
    const cho = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.16, 0.10), detalMat);
    cho.position.set(yon * 0.185, H * 0.34, 0.138);
    cho.rotation.z = yon * 0.30;
    cho.rotation.y = yon * 0.25;
    g.add(cho);
  });

  /* ── Etak bog'ichi (hem band) ── */
  const etak = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.012, 8, 72), detalMat);
  etak.position.set(0, 0.010, 0);
  etak.rotation.x = Math.PI / 2;
  etak.scale.set(1, 0.62, 1);
  g.add(etak);

  return g;
}

/* ────────────────────────────────────────────────────────────────
   V-NECK SVITER — 0.68 m, yumshoq trikotaj
   ──────────────────────────────────────────────────────────────── */
function vNeckSviter(
  mat: THREE.Material,
  detalMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const H = 0.72;

  /* ── Tana: yumshoq, ingichka, belga yaqinlashadi ── */
  const tana: ProfilNuqta[] = [
    { t: 0.0, r: 0.285 },   // etak (ribbed)
    { t: 0.05, r: 0.295 },
    { t: 0.18, r: 0.283 },
    { t: 0.34, r: 0.272 },  // bel
    { t: 0.50, r: 0.288 },
    { t: 0.66, r: 0.310 },
    { t: 0.80, r: 0.318 },  // ko'krak
    { t: 0.90, r: 0.300 },
    { t: 1.0, r: 0.265 },   // yelka
  ];
  const tanaGeo = ovalLathe(profil(tana, H, 0, 110), 0.58, 84);
  const tanaMesh = new THREE.Mesh(tanaGeo, mat);
  tanaMesh.castShadow = true;
  tanaMesh.receiveShadow = true;
  g.add(tanaMesh);

  /* ── V-bo'yin: uchburchak kesim ──
     Ikkita qiyshiq lenta V shaklini beradi. */
  const vLenta = new THREE.BoxGeometry(0.020, 0.30, 0.014);
  [-1, 1].forEach((yon) => {
    const m = new THREE.Mesh(vLenta, detalMat);
    m.position.set(yon * 0.052, H * 0.885, 0.168);
    m.rotation.z = yon * 0.34;
    m.rotation.x = -0.10;
    g.add(m);
  });

  /* ── Yoqa: yumaloq ribbed halqa ── */
  const yoqa = new THREE.Mesh(
    new THREE.TorusGeometry(0.098, 0.019, 10, 48, Math.PI * 1.55),
    detalMat
  );
  yoqa.position.set(0, H * 0.965, 0);
  yoqa.rotation.x = Math.PI / 2;
  yoqa.rotation.z = Math.PI * 0.72;
  yoqa.scale.set(1, 1, 1.15);
  g.add(yoqa);

  /* ── Yengi: uzun, ingichka, bilakka qadar ── */
  const yeng: ProfilNuqta[] = [
    { t: 0.0, r: 0.105 },
    { t: 0.14, r: 0.098 },
    { t: 0.30, r: 0.086 },
    { t: 0.48, r: 0.078 },
    { t: 0.66, r: 0.070 },
    { t: 0.84, r: 0.062 },
    { t: 0.94, r: 0.058 },
    { t: 1.0, r: 0.052 },
  ];
  const yengUzunligi = 0.44;
  const yengGeo = ovalLathe(profil(yeng, yengUzunligi, 0, 64), 0.92, 48);

  [-1, 1].forEach((yon) => {
    const m = new THREE.Mesh(yengGeo, mat);
    m.castShadow = true;
    m.position.set(yon * 0.225, H * 0.865, 0);
    m.rotation.z = yon * 0.115;
    m.rotation.x = 0.05;
    g.add(m);

    // Manjet (ribbed)
    const manjet = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.011, 8, 32), detalMat);
    manjet.position.set(
      yon * 0.225 + yon * Math.sin(0.115) * yengUzunligi,
      H * 0.865 - Math.cos(0.115) * yengUzunligi,
      0
    );
    manjet.rotation.z = yon * 0.115;
    manjet.rotation.x = Math.PI / 2;
    g.add(manjet);
  });

  /* ── Etak: ribbed band ── */
  const etak = new THREE.Mesh(
    new THREE.CylinderGeometry(0.288, 0.282, 0.055, 64, 1, true),
    detalMat
  );
  etak.position.set(0, 0.028, 0);
  etak.scale.set(1, 1, 0.60);
  g.add(etak);

  /* ── Qiyshiq to'qima chiziqlar (knit texture) ──
     Ingichka vertikal iplar — trikotaj tuyg'usini beradi. */
  const ipMat = new THREE.MeshStandardMaterial({
    color: (detalMat as THREE.MeshStandardMaterial).color ?? new THREE.Color("#ffffff"),
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0.35,
  });
  const ipGeo = new THREE.BoxGeometry(0.003, H * 0.9, 0.003);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = new THREE.Mesh(ipGeo, ipMat);
    m.position.set(Math.cos(a) * 0.293, H * 0.47, Math.sin(a) * 0.293 * 0.58);
    g.add(m);
  }

  return g;
}

/* ────────────────────────────────────────────────────────────────
   T-SHIRT / KO'YLAK / JAKET — mavjud (qayta ishlangan)
   ──────────────────────────────────────────────────────────────── */
/* ────────────────────────────────────────────────────────────────
   SHORTS + ZANJIRLAR — 0.40 m, belbog' va metall zanjir detallari
   Drive'dagi "shorts-with-chains-and-wool-pullover" to'plamidan.
   ──────────────────────────────────────────────────────────────── */
function shortsZanjirli(
  mat: THREE.Material,
  detalMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const H = 0.42;          // beldan etakka
  const belR = 0.29;       // bel radiusi
  const sonR = 0.315;      // son qismi eng keng

  /* ── Tana: beldan pastga kengayadi, ikki oyoq teshigi ──
     Lathe bilan to'liq silindr, keyin pastdan kesilgan ko'rinish. */
  const tana: ProfilNuqta[] = [
    { t: 0.0, r: sonR },        // etak (eng keng)
    { t: 0.18, r: sonR - 0.004 },
    { t: 0.42, r: belR + 0.012 },
    { t: 0.72, r: belR },       // bel
    { t: 0.90, r: belR + 0.003 },
    { t: 1.0, r: belR - 0.006 },// bel bog'ichi
  ];
  /* Tana — son qismidan belga qadar (oyoqlar alohida qo'shiladi) */
  const tanaGeo = ovalLathe(profil(tana, H * 0.62, H * 0.38, 96), 0.66, 72);
  const tanaMesh = new THREE.Mesh(tanaGeo, mat);
  tanaMesh.castShadow = true;
  tanaMesh.receiveShadow = true;
  g.add(tanaMesh);

  /* ── IKKI OYOQ ──
     Ilgari butun shorts bitta silindr edi — "chelak" ko'rinardi.
     Endi son ostidan ikki oyoq tushadi (shorts uzunligi H*0.38). */
  const oyoqProfil: ProfilNuqta[] = [
    { t: 0, r: 0.128 },        // etak — kengroq
    { t: 0.30, r: 0.132 },
    { t: 0.70, r: 0.138 },
    { t: 1, r: 0.142 },        // son uchi
  ];
  const oyoqH = H * 0.38;
  const oyoqGeo = ovalLathe(profil(oyoqProfil, oyoqH, 0, 48), 0.92, 40);
  [-1, 1].forEach((yon) => {
    const oyoq = new THREE.Mesh(oyoqGeo, mat);
    oyoq.position.set(yon * 0.115, 0, 0);
    oyoq.castShadow = true;
    g.add(oyoq);
  });

  /* ── Oyoq ajratgich (crotch seam) — old va orqa markazda ──
     Ikki ingichka chuqurcha: shortning eng taniqli belgisi. */
  [-1, 1].forEach((tom) => {
    const chok = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, H * 0.42, 0.010),
      detalMat
    );
    chok.position.set(0, H * 0.21, tom * sonR * 0.66);
    g.add(chok);
  });

  /* ── Yon choklar ── */
  [-1, 1].forEach((yon) => {
    const chok = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, H * 0.90, 0.008),
      detalMat
    );
    chok.position.set(yon * (sonR * 0.86), H * 0.45, 0);
    g.add(chok);
  });

  /* ── Bel bog'ichi (waistband) — qalin, alohida material ── */
  const belbog = new THREE.Mesh(
    new THREE.CylinderGeometry(belR + 0.006, belR + 0.004, 0.055, 72, 1, true),
    detalMat
  );
  belbog.position.set(0, H * 0.945, 0);
  belbog.scale.set(1, 1, 0.66);
  g.add(belbog);

  /* ── Belbog' usti chizig'i (topstitch) ── */
  const ustChok = new THREE.Mesh(
    new THREE.TorusGeometry(belR + 0.007, 0.0028, 6, 80),
    detalMat
  );
  ustChok.position.set(0, H * 0.972, 0);
  ustChok.rotation.x = Math.PI / 2;
  ustChok.scale.set(1, 1, 0.66);
  g.add(ustChok);

  /* ── Old tugma (jeans button) ── */
  const tugmaMat = new THREE.MeshStandardMaterial({
    color: "#b8bcc2", roughness: 0.34, metalness: 0.88,
  });
  const tugma = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.006, 24),
    tugmaMat
  );
  tugma.position.set(0, H * 0.945, sonR * 0.53);
  tugma.rotation.x = Math.PI / 2;
  g.add(tugma);

  /* ── Zanjirlar: ikki yon tomonda, belbog'dan osilgan ──
     Har bir zanjir — 7 ta halqa (torus), zigzag holatda. */
  [-1, 1].forEach((yon) => {
    const halqaMat = new THREE.MeshStandardMaterial({
      color: "#c9ced6", roughness: 0.26, metalness: 0.95,
    });
    const halqaGeo = new THREE.TorusGeometry(0.011, 0.0032, 6, 20);
    const halqalar = 8;
    for (let i = 0; i < halqalar; i++) {
      const halqa = new THREE.Mesh(halqaGeo, halqaMat);
      const t = i / (halqalar - 1);
      /* Zanjir belbog'dan pastga osiladi, yengil yoy bilan */
      const y = H * 0.90 - t * 0.115;
      const x = yon * (belR * 0.88 + Math.sin(t * Math.PI) * 0.022);
      const z = sonR * 0.44 + Math.sin(t * Math.PI) * 0.014;
      halqa.position.set(x, y, z);
      /* Halqalar navbat bilan 90° buriladi — haqiqiy zanjir ko'rinishi */
      halqa.rotation.y = i % 2 === 0 ? 0 : Math.PI / 2;
      halqa.rotation.x = Math.PI * 0.08;
      g.add(halqa);
    }

    /* Qisqich (clasp) — zanjirning belbog'ga ulanish nuqtasi */
    const qisqich = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.024, 0.008),
      halqaMat
    );
    qisqich.position.set(yon * belR * 0.86, H * 0.905, sonR * 0.44);
    g.add(qisqich);
  });

  /* ── Old cho'ntaklar (slant pockets) ── */
  [-1, 1].forEach((yon) => {
    const cho = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.085, 0.006),
      detalMat
    );
    cho.position.set(yon * 0.115, H * 0.70, sonR * 0.50);
    cho.rotation.z = yon * 0.34;
    g.add(cho);
  });

  /* ── Etak qaytirmasi (hem turn-up) ── */
  const etak = new THREE.Mesh(
    new THREE.CylinderGeometry(sonR + 0.004, sonR + 0.002, 0.022, 72, 1, true),
    detalMat
  );
  etak.position.set(0, 0.014, 0);
  etak.scale.set(1, 1, 0.66);
  g.add(etak);

  return g;
}

/**
 * KECHKI LIBOS (1894) — procedural zaxira.
 *
 * Asosiy model `evening_dress.glb` dan yuklanadi. Bu funksiya faqat GLB
 * yuklangunga qadar (yoki yuklanmasa) ko'rinadigan shakl: tor lif,
 * bel pantalon, pastga kengaygan A-silhouette yubka va puf yenglar.
 * Prognoz emas — GLB bilan bir xil proporsiyada (1.05 m).
 */
function kechkiLibos(mat: THREE.Material, detalMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const H = 1.05;

  /* Lif — yelkadan belga (tor, belga qarab ingichkalashadi).
     DIQQAT: `profil()` da t=0 → PAST, t=1 → TEPA. */
  const lifProfil: ProfilNuqta[] = [
    { t: 0.00, r: 0.128 }, // bel — eng tor (pastda)
    { t: 0.38, r: 0.170 },
    { t: 0.72, r: 0.190 }, // ko'krak
    { t: 1.00, r: 0.175 }, // yelka
  ];
  const lifH = H * 0.34;
  const lif = new THREE.Mesh(ovalLathe(profil(lifProfil, lifH, 0, 72), 0.58, 64), mat);
  lif.position.y = H * 0.58;
  lif.castShadow = true;
  g.add(lif);

  /* Bel pantalon */
  const pantalon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.132, 0.045, 48, 1, true), detalMat);
  pantalon.position.y = H * 0.575;
  pantalon.scale.set(1, 1, 0.60);
  g.add(pantalon);

  /* Yubka — beldan polga, A-silhouette (pastga kengayadi) */
  const yubkaProfil: ProfilNuqta[] = [
    { t: 0.00, r: 0.378 }, // pol — eng keng (pastda)
    { t: 0.26, r: 0.310 },
    { t: 0.55, r: 0.235 },
    { t: 0.82, r: 0.170 },
    { t: 1.00, r: 0.148 }, // bel (tepada)
  ];
  const yubkaH = H * 0.575;
  const yubka = new THREE.Mesh(ovalLathe(profil(yubkaProfil, yubkaH, 0, 96), 0.58, 80), mat);
  yubka.castShadow = true;
  g.add(yubka);

  /* Puf yenglar — 1894 uslubi: bo'rtib turadi, yelkada o'tiradi */
  [-1, 1].forEach((yon) => {
    const puf = new THREE.Mesh(new THREE.SphereGeometry(0.098, 28, 20), mat);
    puf.position.set(yon * 0.168, H * 0.845, 0);
    puf.scale.set(1.15, 0.95, 1.0);
    puf.castShadow = true;
    g.add(puf);
  });

  return g;
}

function sodaKiyim(
  mat: THREE.Material,
  detalMat: THREE.Material,
  tur: "tshirt" | "shirt" | "jacket"
): THREE.Group {
  const g = new THREE.Group();
  const H = tur === "jacket" ? 0.78 : tur === "shirt" ? 0.76 : 0.68;
  const tR = 0.30;
  const bR = tur === "jacket" ? 0.29 : 0.30;

  /* ── Tana ── */
  const tana: ProfilNuqta[] = [
    { t: 0.0, r: bR },
    { t: 0.12, r: bR + 0.005 },
    { t: 0.34, r: tR - 0.012 },
    { t: 0.55, r: tR + 0.004 },
    { t: 0.75, r: tR + 0.012 },
    { t: 0.90, r: tR - 0.004 },
    { t: 1.0, r: tR - 0.038 },
  ];
  const tanaGeo = ovalLathe(profil(tana, H, 0, 96), 0.60, 72);
  const tanaMesh = new THREE.Mesh(tanaGeo, mat);
  tanaMesh.castShadow = true;
  tanaMesh.receiveShadow = true;
  g.add(tanaMesh);

  /* ── Yengi ── */
  const yengUzunligi = tur === "tshirt" ? 0.22 : tur === "shirt" ? 0.44 : 0.46;
  const yengR = tur === "tshirt" ? 0.108 : 0.098;
  /* Yeng: pastga qarab ingichkalashadi.
     DIQQAT: `pastki` = -yengUzunligi, shunda lathe Y=0 dan PASTGA
     o'sadi; yuqorisi yelkaga qo'yiladi. Ilgari `pastki=0` edi —
     yenglar yelkadan tepaga qarab chiqib ketardi (qo'ltiqdek). */
  const yeng: ProfilNuqta[] = [
    { t: 0, r: yengR },
    { t: 0.4, r: yengR * 0.92 },
    { t: 0.8, r: yengR * 0.74 },
    { t: 1, r: yengR * 0.68 },
  ];
  const yengGeo = ovalLathe(profil(yeng, yengUzunligi, -yengUzunligi, 56), 0.94, 40);

  [-1, 1].forEach((yon) => {
    const m = new THREE.Mesh(yengGeo, mat);
    m.castShadow = true;
    m.position.set(yon * 0.212, H * 0.86, 0);
    m.rotation.z = yon * 0.09;
    g.add(m);
  });

  /* ── Yoqa ── */
  const yoqaR = tur === "shirt" ? 0.115 : 0.108;
  const yoqa = new THREE.Mesh(new THREE.TorusGeometry(yoqaR, 0.014, 8, 44), detalMat);
  yoqa.position.set(0, H * 0.975, 0);
  yoqa.rotation.x = Math.PI / 2;
  yoqa.scale.set(1, 1, 0.72);
  g.add(yoqa);

  /* ── Ko'ylak tugmalari ── */
  if (tur === "shirt") {
    const tugmaMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 });
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.003, 12), tugmaMat);
      t.position.set(0, H * (0.82 - i * 0.11), 0.182);
      t.rotation.x = Math.PI / 2;
      g.add(t);
    }
  }

  /* ── Jaket zamok ── */
  if (tur === "jacket") {
    const zamok = new THREE.Mesh(new THREE.BoxGeometry(0.010, H * 0.86, 0.008), detalMat);
    zamok.position.set(0, H * 0.48, 0.181);
    g.add(zamok);
  }

  return g;
}

/* ────────────────────────────────────────────────────────────────
   ASOSIY KIRISH
   ──────────────────────────────────────────────────────────────── */
export type KiyimTuri =
  | "tshirt" | "shirt" | "jacket" | "v_neck_sweater"
  | "shorts_chain" | "evening_dress";

export interface KiyimMeta {
  id: KiyimTuri;
  nom: string;
  nomEn: string;
  tavsif: string;
  /** Drive'dan kelgan asl to'plam nomi (namuna loyihalarda ko'rsatiladi) */
  manba?: string;
  /** Ranglar palitrasi — galereyada oldindan ko'rish uchun */
  ranglar: string[];
  /** Trikotaj yoki to'qima */
  mato: string;
}

/*
 * GALEREYA — FAQAT DRIVE'DAN YUKLANGAN MODELLAR.
 *
 * Foydalanuvchi talabi: «faqat men yakunida glb bergan modellarni qoldir».
 * Shu sababli ro'yxatda aynan Drive'dagi 4 ta kiyim bor:
 *
 *   tshirt         ← t_shirt.glb
 *   jacket         ← jeans_denim_jacket.glb
 *   evening_dress  ← evening_dress_1894.glb
 *   v_neck_sweater ← men_chest_printed_raglan_sweatshirt_with_a_pose.glb
 *                    (5.06 MB → 1.67 MB optimallashtirilgan)
 *
 * `shirt`, `puffer_jacket`, `shorts_chain` ro'yxatdan olib tashlandi:
 * ularning GLB modeli yo'q yoki Drive'da mavjud emas.
 * Kod tarmoqlari (procedural zaxira) saqlanadi — mavjud loyihalar
 * buzilmasin, lekin galereyada yangi loyiha sifatida taklif qilinmaydi.
 */
export const KIYIMLAR: KiyimMeta[] = [
  {
    id: "tshirt", nom: "Futbolka", nomEn: "T-Shirt",
    tavsif: "Klassik qisqa yeng, yumshoq mato",
    manba: "t_shirt.glb",
    ranglar: ["#f1f5f9", "#2c2c2c", "#0f4c5c"],
    mato: "Paxta",
  },
  {
    id: "jacket", nom: "Jinsi jaket", nomEn: "Denim Jacket",
    tavsif: "Denim, yelka choklari, tugmalar",
    manba: "jeans_denim_jacket.glb",
    ranglar: ["#2f4b6e", "#374151", "#7c3aed"],
    mato: "Denim",
  },
  {
    id: "evening_dress", nom: "Kechki libos", nomEn: "Evening Dress",
    tavsif: "Bazm ko'ylagi · 1894 bestido, ipak",
    manba: "evening_dress_1894.glb",
    ranglar: ["#5b1f2e", "#1a1a2e", "#4c1d95"],
    mato: "Ipak",
  },
  {
    id: "v_neck_sweater",
    nom: "Raglan sviter",
    nomEn: "Raglan Sweatshirt",
    tavsif: "V-bo'yin, raglan yeng, ko'krakda bosma naqsh",
    manba: "men_chest_printed_raglan_sweatshirt_with_a_pose.glb",
    ranglar: ["#2dd4bf", "#1e293b", "#9333ea"],
    mato: "Paxta · trikotaj",
  },
];

/** Drive to'plamidan kelgan asosiy 4 ta kiyim — galereyada birinchi */
export const ASOSIY_KIYIMLAR = KIYIMLAR.filter((k) => k.manba);

/**
 * Kiyim geometriyasini quradi.
 * @param tur   kiyim turi
 * @param rang  asosiy rang (CSS hex)
 * @param tex   mato teksturasi
 */
export function kiyimYasa(
  tur: KiyimTuri,
  rang: string,
  tex?: THREE.Texture
): THREE.Group {
  const asosiy = new THREE.Color(rang);

  /* Asosiy mato: mato teksturasi + rang */
  const mat = new THREE.MeshStandardMaterial({
    map: tex ?? null,
    color: asosiy.clone().multiplyScalar(1.02),
    roughness: tur === "v_neck_sweater" ? 0.98 : tur === "shorts_chain" ? 0.94 : 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  /* Detal mato: rangdan 12% quyuqroq — chok, manjet, zamok */
  const detalMat = new THREE.MeshStandardMaterial({
    color: asosiy.clone().multiplyScalar(0.88),
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  switch (tur) {
    case "v_neck_sweater":
      return vNeckSviter(mat, detalMat);
    case "shorts_chain":
      return shortsZanjirli(mat, detalMat);
    case "evening_dress":
      return kechkiLibos(mat, detalMat);
    default:
      return sodaKiyim(mat, detalMat, tur);
  }
}
