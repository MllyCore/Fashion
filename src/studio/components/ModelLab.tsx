/**
 * ATELIER.OS — 3D Model Lab
 * =========================
 *
 * Studio'dagi kichik 3D oynani **to'liq ekranda** ochadigan laboratoriya.
 * Blender uslubidagi boshqaruv:
 *
 *   • chap tugma + sudrash        → aylantirish (orbit)
 *   • g'ildirak                   → yaqinlashtirish
 *   • o'rta tugma / Shift+sudrash → panorama (pan)
 *   • `F`                         → kadrga joylash
 *   • `1`…`6`                     → ko'rinish presetlari
 *   • `W`                         → sim (wireframe)
 *   • `G`                         → to'r (grid)
 *   • `Esc`                       → yopish
 *
 * Model **chizilgan andozadan** quriladi (`andozadan3D`): foydalanuvchi
 * 2D da nima chizsa, 3D manequinda o'sha ko'rinadi.
 */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { GarmentType, PatternPiece } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import { Icon } from "../../shared/ui.tsx";
import { andozadan3D } from "../lib/kiyim2d.ts";
import { kiyimYasa } from "../lib/kiyimlar.ts";
import { glbYukla, glbManzil, glbTayyorla, glbBalandlik, manekenUla } from "../lib/glb.ts";

/* ─────────────────────── Ko'rinish presetlari ─────────────────────── */

interface Preset { nom: string; y: number; x: number; zoom: number }

const KORINISHLAR: Preset[] = [
  { nom: "Old", y: 0, x: 0.08, zoom: 3.4 },
  { nom: "Yon", y: Math.PI / 2, x: 0.08, zoom: 3.4 },
  { nom: "Orqa", y: Math.PI, x: 0.08, zoom: 3.4 },
  { nom: "3/4", y: -0.7, x: 0.14, zoom: 3.5 },
  { nom: "Tepa", y: 0, x: 1.1, zoom: 3.7 },
  { nom: "Past", y: 0, x: -0.5, zoom: 3.4 },
];

/** Render halqasi o'qiydigan boshqaruv holati */
interface Holat {
  ry: number; rx: number; ty: number; tx: number;
  zoom: number; tz: number;
  panX: number; panY: number; tPanX: number; tPanY: number;
  drag: 0 | 1 | 2;
  auto: boolean;
}

export function ModelLab({
  ochiq, yopish, pieces, ozChizgan, garment, rang, matoNomi, tex, manekenKorinadi = true,
}: {
  ochiq: boolean;
  yopish: () => void;
  pieces: PatternPiece[];
  /** Foydalanuvchi o'zi chizdimi? `false` — GLB model ustuvor */
  ozChizgan: boolean;
  /** Maneken ko'rinsinmi (3D dagi ikonka bilan almashadi) */
  manekenKorinadi?: boolean;
  garment: GarmentType;
  rang: string;
  matoNomi: string;
  /** Mato teksturasi (ixtiyoriy — berilmasa yaratiladi) */
  tex?: THREE.CanvasTexture;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [xato, setXato] = useState<string | null>(null);
  const [sim, setSim] = useState(false);
  const [tor, setTor] = useState(true);
  const [stat, setStat] = useState<{ panellar: number; kokrak: number; uzunlik: number; manba: string } | null>(null);

  /* Sim/to'r — effekt ichida o'qiladi, lekin o'zgarganda qayta qurilmaydi */
  const materiallarRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const simRef = useRef(sim);
  const torRef = useRef(tor);
  simRef.current = sim;
  torRef.current = tor;

  const S = useRef<Holat>({
    ry: -0.55, rx: 0.1, ty: -0.55, tx: 0.1,
    zoom: 3.5, tz: 3.5,
    panX: 0, panY: 0, tPanX: 0, tPanY: 0,
    drag: 0, auto: true,
  });

  /* ═══════════ Skript: renderer, scena, model — bitta effekt ═══════════
     Model ham shu yerda quriladi, chunki u scena'ga bog'liq.
     `pieces` / `rang` o'zgarsa — effekt qayta ishlaydi va model yangilanadi. */
  useEffect(() => {
    if (!ochiq) return;
    const el = host.current;
    if (!el) return;

    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setXato("Brauzerda WebGL mavjud emas — 3D ko'rinish ochilmadi.");
      return;
    }
    setXato(null);

    r.setPixelRatio(Math.min(2, devicePixelRatio));
    r.setSize(el.clientWidth, el.clientHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    el.appendChild(r.domElement);

    /* ── Scena ── */
    const sc = new THREE.Scene();
    sc.fog = new THREE.Fog("#0b0e13", 7, 16);

    const cam = new THREE.PerspectiveCamera(32, el.clientWidth / Math.max(el.clientHeight, 1), 0.05, 80);
    cam.position.set(0, 0.72, 3.5);
    cam.lookAt(0, 0.6, 0);

    /* ── Studiya yorug'ligi ── */
    sc.add(new THREE.HemisphereLight(0xdbeafe, 0x0b1220, 0.9));

    const kalit = new THREE.DirectionalLight(0xffffff, 3.1);
    kalit.position.set(2.4, 4.2, 3.2);
    kalit.castShadow = true;
    kalit.shadow.mapSize.set(1024, 1024);
    sc.add(kalit);

    const toldirish = new THREE.DirectionalLight(0xbfdbfe, 1.1);
    toldirish.position.set(-3.2, 1.6, 1.5);
    sc.add(toldirish);

    const kontur = new THREE.DirectionalLight(0x60a5fa, 1.9);
    kontur.position.set(-1.2, 2.2, -3.6);
    sc.add(kontur);

    /* ── Zamin ── */
    const zamin = new THREE.Mesh(
      new THREE.CircleGeometry(2.8, 64),
      new THREE.MeshStandardMaterial({ color: "#11151c", roughness: 0.96, metalness: 0.04 })
    );
    zamin.rotation.x = -Math.PI / 2;
    zamin.receiveShadow = true;
    sc.add(zamin);

    /* ── To'r ── */
    const grid = new THREE.GridHelper(6, 24, 0x3b4a5f, 0x1e293b);
    grid.position.y = 0.002;
    grid.visible = tor;
    sc.add(grid);

    /* ═══════════ MODEL ═══════════
       Ustuvorlik: chizilgan andoza → GLB haqiqiy model → procedural zaxira. */
    /* Tekstura berilmasa — 1×1 neytral, model baribir ko'rinadi */
    let tekstura = tex;
    if (!tekstura) {
      const c = document.createElement("canvas");
      c.width = c.height = 8;
      const ctx = c.getContext("2d");
      if (ctx) { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 8, 8); }
      tekstura = new THREE.CanvasTexture(c);
      tekstura.wrapS = tekstura.wrapT = THREE.RepeatWrapping;
    }

    const g = new THREE.Group();
    /* Andoza FAQAT o'z chizganida — shablon `defaultPieces` bilan 3D
       qurish "hamma joyda bir xil shakl" muammosini beradi. */
    const andoza = ozChizgan && pieces.length > 0 ? andozadan3D(pieces, rang, tekstura) : null;

    if (andoza) {
      g.add(andoza.group);
      /* Haqiqiy GLB maneken — bo'yin va bosh bilan */
      if (manekenKorinadi) manekenUla(g, garment, () => bekor);
      setStat({
        panellar: andoza.panellar,
        kokrak: Math.round(andoza.olcham.kokrak * 100),
        uzunlik: Math.round(andoza.olcham.uzunlik * 100),
        manba: "andoza",
      });
    } else {
      /* Zaxira: procedural kiyim + haqiqiy GLB maneken.
         ILGARI bu yerda `CapsuleGeometry` dan yasalgan "tana" bor edi —
         foydalanuvchi aynan shu o'yinchoq manekenni olib tashlashni
         so'ragan edi. Endi faqat haqiqiy model. */
      g.add(kiyimYasa(garment, rang, tekstura));
      if (manekenKorinadi) manekenUla(g, garment, () => bekor);
      setStat({ panellar: 0, kokrak: 0, uzunlik: 115, manba: "zaxira" });
    }

    sc.add(g);

    /* ── GLB: haqiqiy model (chizma bo'lmasa) ── */
    /* GLB — foydalanuvchi chizmagan bo'lsa (shablon andoza bloklamasin) */
    const glbUrl = ozChizgan ? null : glbManzil(garment);
    let bekor = false;
    if (glbUrl) {
      glbYukla(glbUrl).then((model) => {
        if (bekor || !model) return;
        /* Zaxirani olib tashlaymiz */
        sc.remove(g);
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        });

        const tayyor = glbTayyorla(model, rang, glbBalandlik(garment));
        /* Maneken: bo'yin va bosh bilan. To'liq tana modellari (puffer)
           o'z tanasini olib keladi — `manekenUla` ularni o'tkazib yuboradi. */
        if (manekenKorinadi) manekenUla(tayyor.group, garment, () => bekor);

        /* Yangi guruh — render halqasi `g` ni aylantiradi, shuning uchun
           uning ichiga qo'yamiz. */
        g.clear();
        g.add(tayyor.group);
        sc.add(g);

        /* Materiallarni sim uchun yangilaymiz */
        materiallarRef.current = [];
        g.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat && mat.wireframe !== undefined) {
              mat.wireframe = simRef.current;
              materiallarRef.current.push(mat);
            }
          }
        });

        const quti = new THREE.Box3().setFromObject(tayyor.group);
        const olcham = quti.getSize(new THREE.Vector3());
        setStat({
          panellar: 1,
          kokrak: Math.round(olcham.x * 100),
          uzunlik: Math.round(olcham.y * 100),
          manba: "glb",
        });
      });
    }

    /* ── Mesh materiallarini sim (wireframe) uchun saqlaymiz ── */
    const materiallar: THREE.MeshStandardMaterial[] = [];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat && mat.wireframe !== undefined) materiallar.push(mat);
      }
    });
    materiallarRef.current = materiallar;
    gridRef.current = grid;
    /* Joriy holatni qo'llaymiz */
    materiallar.forEach((m) => { m.wireframe = simRef.current; });
    grid.visible = torRef.current;

    /* ── Boshqaruv ── */
    const s = S.current;
    const dom = r.domElement;
    dom.style.cursor = "grab";
    dom.style.touchAction = "none";

    const bos = (e: PointerEvent) => {
      dom.setPointerCapture(e.pointerId);
      s.drag = e.button === 1 || e.shiftKey ? 2 : 1;
      s.auto = false;
      dom.style.cursor = s.drag === 2 ? "move" : "grabbing";
      e.preventDefault();
    };
    const harakat = (e: PointerEvent) => {
      if (!s.drag) return;
      if (s.drag === 1) {
        s.ty += e.movementX * 0.007;
        s.tx = Math.max(-1.35, Math.min(1.35, s.tx + e.movementY * 0.005));
      } else {
        s.tPanX = Math.max(-1.6, Math.min(1.6, s.tPanX - e.movementX * 0.0035));
        s.tPanY = Math.max(-1.0, Math.min(1.0, s.tPanY + e.movementY * 0.0035));
      }
    };
    const tugat = () => { s.drag = 0; dom.style.cursor = "grab"; };
    const gildirak = (e: WheelEvent) => {
      e.preventDefault();
      s.tz = Math.max(1.2, Math.min(9, s.tz + e.deltaY * 0.0022));
    };

    dom.addEventListener("pointerdown", bos);
    dom.addEventListener("pointermove", harakat);
    dom.addEventListener("pointerup", tugat);
    dom.addEventListener("pointercancel", tugat);
    dom.addEventListener("wheel", gildirak, { passive: false });

    /* ── O'lcham ── */
    const ro = new ResizeObserver(() => {
      r.setSize(el.clientWidth, el.clientHeight, false);
      cam.aspect = el.clientWidth / Math.max(el.clientHeight, 1);
      cam.updateProjectionMatrix();
    });
    ro.observe(el);

    /* ── Kadr ── */
    let raf = 0;
    const soat = new THREE.Clock();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = soat.getDelta();
      if (s.auto) s.ty += dt * 0.12;

      s.ry += (s.ty - s.ry) * 0.14;
      s.rx += (s.tx - s.rx) * 0.14;
      s.zoom += (s.tz - s.zoom) * 0.14;
      s.panX += (s.tPanX - s.panX) * 0.15;
      s.panY += (s.tPanY - s.panY) * 0.15;

      cam.position.set(s.panX, 0.72 + s.panY, s.zoom);
      cam.lookAt(0, 0.6, 0);

      g.rotation.y = s.ry;
      g.rotation.x = s.rx;
      r.render(sc, cam);
    };
    loop();

    /* ── Klaviatura ── */
    const klav = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "escape") { yopish(); return; }
      if (k === "f") {
        s.tz = 3.5; s.tPanX = 0; s.tPanY = 0;
        s.ty = -0.55; s.tx = 0.1; s.auto = true;
      }
      const i = ["1", "2", "3", "4", "5", "6"].indexOf(k);
      if (i >= 0) {
        const v = KORINISHLAR[i];
        s.ty = v.y; s.tx = v.x; s.tz = v.zoom; s.auto = false;
      }
      if (k === "w") setSim((x) => !x);
      if (k === "g") setTor((x) => !x);
    };
    window.addEventListener("keydown", klav);

    /* ── Tozalash ── */
    return () => {
      bekor = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener("pointerdown", bos);
      dom.removeEventListener("pointermove", harakat);
      dom.removeEventListener("pointerup", tugat);
      dom.removeEventListener("pointercancel", tugat);
      dom.removeEventListener("wheel", gildirak);
      window.removeEventListener("keydown", klav);

      sc.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      r.dispose();
      dom.remove();
    };
    /* `tor`/`sim` ataylab yo'q — ular alohida effektlarda. */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ochiq, pieces, ozChizgan, rang, garment, tex, yopish, manekenKorinadi]);

  /* Sim / to'r — alohida effekt, scena qayta qurilmaydi */
  useEffect(() => {
    materiallarRef.current.forEach((m) => { m.wireframe = sim; });
  }, [sim]);

  useEffect(() => {
    if (gridRef.current) gridRef.current.visible = tor;
  }, [tor]);

  if (!ochiq) return null;

  const kiyimNom = GARMENTS[garment]?.labelUz ?? garment;

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#0b0e13]">
      {/* ═══ Yuqori panel ═══ */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0e1218] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
            <Icon name="box" className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[12.5px] font-bold leading-tight text-white">Model Lab</div>
            <div className="text-[9.5px] leading-tight text-white/45">
              {kiyimNom} · {matoNomi} · {rang}
            </div>
          </div>
        </div>

        {/* Ko'rinish presetlari */}
        <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
          {KORINISHLAR.map((v, i) => (
            <button
              key={v.nom}
              onClick={() => {
                const s = S.current;
                s.ty = v.y; s.tx = v.x; s.tz = v.zoom; s.auto = false;
              }}
              className="smooth rounded px-2 py-1 text-[9.5px] font-semibold text-white/60 hover:bg-white/10 hover:text-white"
              title={`${v.nom} (${i + 1})`}
            >
              {v.nom}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSim((x) => !x)}
            className={`smooth flex h-7 items-center gap-1.5 rounded-md border px-2 text-[9.5px] font-semibold ${
              sim
                ? "border-accent-bright/50 bg-accent-bright/15 text-accent-bright"
                : "border-white/10 bg-white/5 text-white/60 hover:text-white"
            }`}
            title="Sim ko'rinishi (W)"
          >
            <Icon name="grid" className="h-3 w-3" />
            Sim
          </button>
          <button
            onClick={() => setTor((x) => !x)}
            className={`smooth flex h-7 items-center gap-1.5 rounded-md border px-2 text-[9.5px] font-semibold ${
              tor
                ? "border-accent-bright/50 bg-accent-bright/15 text-accent-bright"
                : "border-white/10 bg-white/5 text-white/60 hover:text-white"
            }`}
            title="To'r (G)"
          >
            <Icon name="layers" className="h-3 w-3" />
            To'r
          </button>
          <button
            onClick={yopish}
            className="smooth flex h-7 w-7 items-center justify-center rounded-md border border-white/10 bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
            title="Yopish (Esc)"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* ═══ 3D maydon ═══ */}
      <div className="relative min-h-0 flex-1">
        <div ref={host} className="h-full w-full" />

        {xato && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white">
              <Icon name="box" className="h-5 w-5" />
            </div>
            <div className="text-[13px] font-semibold text-white">3D ochilmadi</div>
            <p className="max-w-sm text-[11px] leading-relaxed text-white/50">{xato}</p>
          </div>
        )}

        {/* Chap pastki: ma'lumot */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-col gap-1.5">
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/10 bg-black/55 px-2.5 py-1.5 backdrop-blur">
            <span className={`h-1.5 w-1.5 rounded-full ${
              stat?.manba === "andoza" ? "bg-emerald-400" : stat?.manba === "glb" ? "bg-sky-400" : "bg-amber-400"
            }`} />
            <span className="text-[9.5px] font-semibold text-white/80">
              {stat?.manba === "andoza"
                ? `Chizilgan andoza · ${stat.panellar} panel`
                : stat?.manba === "glb"
                  ? "Haqiqiy 3D model (GLB)"
                  : "Andoza yo'q — zaxira model"}
            </span>
          </div>
          {stat && stat.manba !== "zaxira" && (
            <div className="pointer-events-auto flex gap-3 rounded-lg border border-white/10 bg-black/55 px-2.5 py-1.5 backdrop-blur">
              <span className="idx text-[9px] text-white/60">
                Qamrov <b className="text-white/90">{stat.kokrak} sm</b>
              </span>
              <span className="idx text-[9px] text-white/60">
                Uzunlik <b className="text-white/90">{stat.uzunlik} sm</b>
              </span>
            </div>
          )}
        </div>

        {/* O'ng pastki: boshqaruv yordami */}
        <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-white/10 bg-black/55 px-2.5 py-2 backdrop-blur">
          <div className="mb-1 text-[8px] font-bold uppercase tracking-[0.14em] text-white/35">Boshqaruv</div>
          <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[8.5px] text-white/50">
            <span className="idx text-white/70">Sudrash</span><span>Aylantirish</span>
            <span className="idx text-white/70">G'ildirak</span><span>Yaqinlashtirish</span>
            <span className="idx text-white/70">Shift+sudrash</span><span>Panorama</span>
            <span className="idx text-white/70">F</span><span>Kadrga joylash</span>
            <span className="idx text-white/70">1–6</span><span>Ko'rinishlar</span>
            <span className="idx text-white/70">W / G</span><span>Sim / to'r</span>
          </div>
        </div>
      </div>
    </div>
  );
}
