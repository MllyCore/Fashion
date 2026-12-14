/**
 * ATELIER.OS Studio — Pro Station
 */

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useStudioStore, totalUnits } from './store.ts';
import { useUIStore } from '../shared/uiStore.ts';
import { calculate, generateProjectCode } from '../shared/api.ts';
import type { GarmentType, AnchorPoint, PatternPiece, Vec2 } from '../shared/types.ts';
import { GARMENTS, SIZE_KEYS } from '../shared/types.ts';
import { Icon, Logo } from '../shared/ui.tsx';
import fabricUrl from '../assets/fabric-weave.jpg';
import { MATO_PALITRASI, MATO_GURUHLARI } from './data/fabrics.ts';
import { CW, CH, SNAP, TX, TOOLS, DRAW_COLORS, type ToolId, type KorinishPreset } from './config.ts';
import { snap, polygonArea, totalPieceArea, bbox } from './lib/geometry.ts';
import { drawPiece } from './lib/draw.ts';
import { YorliqlarOynasi } from './components/YorliqlarOynasi.tsx';
import { KiyimSilueti } from '../shared/KiyimSilueti.tsx';
import { ExportOynasi } from './components/ExportOynasi.tsx';
import { ImportOynasi } from './components/ImportOynasi.tsx';
import { BUYRUQLAR, mosKeladi } from './lib/shortcuts.ts';
import { kiyimYasa, KIYIMLAR, ASOSIY_KIYIMLAR, type KiyimTuri } from './lib/kiyimlar.ts';
import { andozadan3D } from './lib/kiyim2d.ts';
import { ModelLab } from './components/ModelLab.tsx';
import { ModelYaratish } from './components/ModelYaratish.tsx';
import { UmumiyChizma } from './components/UmumiyChizma.tsx';
import { TekshiruvPanel } from './components/TekshiruvPanel.tsx';
import { GradatsiyaPaneli } from './components/GradatsiyaPaneli.tsx';
import { ZavodOynasi } from './components/ZavodOynasi.tsx';
import { AiYordamchi } from './components/AiYordamchi.tsx';
import { QalamKuzatuvchi, qalamAniqlash, snapQil, QALAM_SOZLAMA } from './lib/stylus.ts';
import { glbYukla, glbManzil, glbTayyorla, glbBalandlik, manekenUla, GLB_MODELLAR } from './lib/glb.ts';

/**
 * 3D kiyimni qurish.
 *
 * MUHIM: endi asosiy manba — **foydalanuvchi chizgan andoza** (`pieces`).
 * Ular `andozadan3D()` orqali tanaga o'ralgan qobiqqa aylantiriladi,
 * ya'ni 2D da chizilgan shakl 3D manequinda ko'rinadi.
 *
 * Andoza bo'sh yoki yaroqsiz bo'lsa — kiyim turiga mos procedural model
 * ishlatiladi (sahna hech qachon bo'sh qolmaydi).
 */
function build3D(
  type: GarmentType,
  color: string,
  tex: THREE.CanvasTexture,
  pieces?: PatternPiece[],
  ozChizgan = false
): THREE.Group {
  let g: THREE.Group;

  /* Andoza FAQAT foydalanuvchi o'zi chizganda. Shablon `defaultPieces`
     bilan 3D qurish — aynan "hamma joyda bir xil shakl" muammosi edi. */
  const andoza = ozChizgan && pieces && pieces.length > 0 ? andozadan3D(pieces, color, tex) : null;

  if (andoza) {
    /* 1-ustuvorlik: foydalanuvchi 2D da chizgan andoza — u ANIQ manba */
    g = andoza.group;
  } else {
    /* 2-ustuvorlik: chizma yo'q — procedural model (keyin GLB bilan
       almashtiriladi, pastdagi effektga qarang) */
    g = kiyimYasa(type as KiyimTuri, color, tex);
  }

  /* DIQQAT: procedural maneken BU YERDA qo'shilmaydi.
     Haqiqiy GLB maneken `Scene3D` effektida asinxron yuklanadi
     (`manekenYukla()`), chunki `build3D` sinxron funksiya.
     Ilgari bu yerda `manequinQur(kokrak)` chaqirilardi — kapsula +
     silindr + shar. U o'yinchoq ko'rinardi; foydalanuvchi aynan shu
     "maneken"ni olib tashlashni so'radi. */

  return g;
}

function Scene3D({
  canvas, garment, color, preset, sahnaKalit, pieces, ozChizgan, manekenKorinadi = true,
}: {
  canvas: HTMLCanvasElement;
  garment: GarmentType;
  color: string;
  preset?: KorinishPreset;
  /** Sahna identifikatori — o'zgarsa model majburan qayta quriladi */
  sahnaKalit?: string;
  /** Andoza bo'laklari (shablon yoki chizilgan) */
  pieces?: PatternPiece[];
  /** Foydalanuvchi o'zi chizdimi? `false` — GLB model ustuvor */
  ozChizgan?: boolean;
  /** Maneken ko'rinsinmi (3D dagi ikonka bilan almashadi) */
  manekenKorinadi?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  /* WebGL mavjud bo'lmasa — butun sahifa qulamasligi uchun holat */
  const [webglXato, setWebglXato] = useState<string | null>(null);
  const S = useRef<{ r?: THREE.WebGLRenderer; sc?: THREE.Scene; cam?: THREE.PerspectiveCamera; grp?: THREE.Group; tex?: THREE.CanvasTexture; raf?: number; ry: number; rx: number; ty: number; tx: number; drag: boolean; zoom: number; tz: number }>({ ry: -0.5, rx: 0.1, ty: -0.5, tx: 0.1, drag: false, zoom: 3.55, tz: 3.55 });
  useEffect(() => {
    const el = host.current; if (!el) return;
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglXato("Brauzeringizda WebGL (3D grafika) mavjud emas yoki o'chirilgan.");
      return;
    }
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(el.clientWidth, el.clientHeight);
    r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35; el.appendChild(r.domElement);
    /* Eng baland kiyim 1.44 m (puffer + bosh).
       fov 30, z=3.55 -> ko'rinadigan balandlik 2*tan(15°)*3.55 = 1.90 > 1.44 ✓ */
    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, el.clientWidth / Math.max(el.clientHeight, 1), 0.05, 60);
    cam.position.set(0, 0.70, 3.55);
    cam.lookAt(0, 0.70, 0);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.4));
    /* Yorug'liklar — position/rotation read-only, faqat .set() bilan */
    const keyLight = new THREE.DirectionalLight(0xffffff, 4.0);
    keyLight.position.set(5, 12, 8);
    keyLight.castShadow = true;
    sc.add(keyLight);

    const rimLight = new THREE.PointLight(0x3b82f6, 3, 20);
    rimLight.position.set(-8, 6, -8);
    sc.add(rimLight);

    const fillLight = new THREE.PointLight(0xffedd5, 1.8, 15);
    fillLight.position.set(-10, 4, 10);
    sc.add(fillLight);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = r.capabilities.getMaxAnisotropy();
    const s = S.current; s.r = r; s.sc = sc; s.cam = cam; s.tex = tex;
    const dom = r.domElement;
    const pd = (e: PointerEvent) => { s.drag = true; dom.setPointerCapture(e.pointerId); dom.style.cursor = "grabbing"; };
    const pm = (e: PointerEvent) => { if (!s.drag) return; s.ty += e.movementX * 0.006; s.tx = Math.max(-0.5, Math.min(0.5, s.tx + e.movementY * 0.004)); };
    const pu = () => { s.drag = false; dom.style.cursor = "grab"; };
    const wh = (e: WheelEvent) => { e.preventDefault(); s.tz = Math.max(2.0, Math.min(7.0, s.tz + e.deltaY * 0.0022)); };
    dom.addEventListener("pointerdown", pd); dom.addEventListener("pointermove", pm); dom.addEventListener("pointerup", pu); dom.addEventListener("wheel", wh, { passive: false });
    const ro = new ResizeObserver(() => { r.setSize(el.clientWidth, el.clientHeight, false); cam.aspect = el.clientWidth / Math.max(el.clientHeight, 1); cam.updateProjectionMatrix(); }); ro.observe(el);
    const clk = new THREE.Clock();
    const loop = () => { s.raf = requestAnimationFrame(loop); if (!s.drag) s.ty += clk.getDelta() * 0.1; s.ry += (s.ty - s.ry) * 0.08; s.rx += (s.tx - s.rx) * 0.08; s.zoom += (s.tz - s.zoom) * 0.08; if (s.grp) { s.grp.rotation.y = s.ry; s.grp.rotation.x = s.rx; s.grp.position.y = Math.sin(clk.getElapsedTime() * 0.6) * 0.03; } cam.position.z = s.zoom; r.render(sc, cam); };
    try {
      loop();
    } catch {
      setWebglXato("3D sahna ishga tushmadi. Sahifani yangilab ko'ring.");
      return;
    }
    return () => { cancelAnimationFrame(s.raf!); ro.disconnect(); tex.dispose(); r.dispose(); dom.remove(); };
  }, [canvas]);
  /**
   * 3D modelni qayta qurish.
   *
   * MUHIM: bu effekt `[garment, color]` ga bog'langan. Agar loyihalar
   * orasida o'tilganda `garment` o'zgarmasa (masalan ikkala loyiha ham
   * futbolka), effekt QAYTA ISHLAMAYDI va sahnada **oldingi loyihaning
   * modeli** qolib ketadi. Shu bilan birga `s.grp` ga havola yo'qoladi —
   * eski group sahnada osilib qoladi, rasmlar ustma-ust tushadi.
   *
   * Tuzatish:
   *   1) `sahnaKalit` — sahna almashganda model MAJBURAN qayta quriladi;
   *   2) eski group to'liq tozalanadi (geometry + material + texture) —
   *      aks holda har loyihada GPU xotirasi sizib chiqadi;
   *   3) unmount da ham tozalanadi.
   */
  useEffect(() => {
    const s = S.current;
    if (!s.sc || !s.tex) return;

    if (s.grp) {
      s.sc.remove(s.grp);
      s.grp.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      s.grp = undefined;
    }

    s.grp = build3D(garment, color, s.tex, pieces, ozChizgan);
    s.sc.add(s.grp);

    /* GLB — haqiqiy model (Drive ZIP'laridan optimallashtirilgan).
       FAQAT foydalanuvchi o'zi chizganda andoza ustuvor bo'ladi.
       `ozChizgan` muhim: `pieces` har loyihada `defaultPieces` shabloni
       bilan to'la bo'ladi, shuning uchun `pieces.length > 0` har doim
       rost bo'lib, GLB hech qachon yuklanmasdi. */
    const manzil = ozChizgan ? null : glbManzil(garment);
    let bekor = false;
    if (manzil) {
      glbYukla(manzil).then((model) => {
        if (bekor || !model || !s.sc) return;
        /* Zaxira modelni olib tashlaymiz, haqiqiy modelni qo'yamiz */
        if (s.grp) {
          s.sc.remove(s.grp);
          s.grp.traverse((o) => {
            const m = o as THREE.Mesh;
            m.geometry?.dispose();
            const mat = m.material as THREE.Material | THREE.Material[] | undefined;
            if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
            else mat?.dispose();
          });
        }
        const tayyor = glbTayyorla(model, color, glbBalandlik(garment));

        s.grp = new THREE.Group();
        s.grp.add(tayyor.group);
        s.sc.add(s.grp);

        /* ── HAQIQIY MANEKEN (GLB) ──
           Har qanday kiyim ostida turadi: bo'yin va bosh bilan.
           To'liq tana modellari (puffer) o'z tanasini olib keladi —
           ularga qo'shilsa ikki tana bo'lib qolardi.

           MUHIM: maneken kiyimdan KEYIN qo'shiladi va `renderOrder`
           yuqori — aks holda maneken matoning orqasidan ko'rinmay
           qolishi mumkin. Chuqurlik testi o'chiq EMAS (maneken kiyim
           ichida turadi, to'g'ri kesishadi). */
        if (manekenKorinadi) manekenUla(tayyor.group, garment, () => bekor);
      });
    } else {
      /* ── GLB YO'Q (procedural yoki chizilgan andoza) ──
         Ilgari bu tarmoqda maneken umuman qo'shilmasdi: `shirt` va
         `shorts_chain` yalang'och osilib qolardi. Endi bir xil
         yordamchi orqali ulanadi. */
      if (manekenKorinadi) manekenUla(s.grp, garment, () => bekor);
    }

    return () => { bekor = true; };
  }, [garment, color, sahnaKalit, pieces, ozChizgan, manekenKorinadi]);
  /* WebGL ishlamasa — chiroyli fallback (sahifa oq bo'lib qolmaydi) */
  /* Ko'rinish presetlari (old / yon / orqa) */
  useEffect(() => {
    if (!preset) return;
    const st = S.current as any;
    if (st && typeof st.ty === "number") {
      st.ty = preset.y;
      st.tx = preset.x;
    }
  }, [preset]);

  if (webglXato) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#12141a] to-[#1e2229] p-5 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cad-line-2 bg-neutral-900 text-white">
          <Icon name="box" className="h-5 w-5" />
        </div>
        <div>
          <div className="text-[12px] font-semibold text-cad-text">3D ko'rinish mavjud emas</div>
          <p className="mt-1 max-w-[240px] text-[10.5px] leading-relaxed text-cad-mute">{webglXato}</p>
        </div>
        <div className="idx rounded-md border border-cad-line-2 bg-neutral-900 px-2.5 py-1.5 text-[9.5px] leading-relaxed text-cad-mute">
          Chrome → Sozlamalar → Tizim → &quot;Hardware acceleration&quot; ni yoqing
        </div>
      </div>
    );
  }
  return <div ref={host} className="h-full w-full" />;
}

/** Saqlanadigan loyiha ma'lumoti (studio mustaqil bo'lishi uchun) */
export interface SaqlanadiganLoyiha {
  nom: string;
  kiyimTuri: string;
  matoRangNomi: string;
  matoRangHex: string;
  jami: number;
  bo_laklarSoni: number;
}

export function Studio({
  rejim = "yangi",
  loyihaNomi,
  loyihaId,
  loyihaSaqlash,
  yangiLoyiha,
  loyihalarOchish,
}: {
  /** yangi = bo'sh sahna · korish = faqat o'qish · tahrirlash = nusxa */
  rejim?: "yangi" | "korish" | "tahrirlash";
  /** Ochiq loyiha nomi (sarlavhada ko'rsatiladi) */
  loyihaNomi?: string;
  /** Ochiq loyiha ID si — autosave shu loyihaning kalitiga yozadi */
  loyihaId?: string;
  /** Saqlash — faqat nom beriladi, sahna Studio'ning o'zidan olinadi */
  loyihaSaqlash?: (nom: string) => void;
  /** Yangi bo'sh loyiha */
  yangiLoyiha?: () => void;
  /** Loyihalar bo'limini ochish */
  loyihalarOchish?: () => void;
} = {}) {
  const store = useStudioStore(); const ui = useUIStore();
  /* 2D ko'rinish: alohida bo'laklar (tahrirlash) yoki UMUMIY chizma (andoza) */
  const [chizmaKorinishi, setChizmaKorinishi] = useState<"bolaklar" | "umumiy">("bolaklar");
  const [tool, setTool] = useState<ToolId>("pointer"); const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]); const [drawSize, setDrawSize] = useState(4); const [cursor, setCursor] = useState<Vec2>({ x: 0, y: 0 });

  /* ── Undo / Redo tarixi ── */
  const historyRef = useRef<{ undo: string[]; redo: string[] }>({ undo: [], redo: [] });
  const skipHistoryRef = useRef(false);
  const lastSnapshotRef = useRef<string>(JSON.stringify(store.pieces));
  const [historyLen, setHistoryLen] = useState({ undo: 0, redo: 0 });

  /* ── Zoom ── */
  const [zoom, setZoom] = useState(1);
  /** 2D maydon butun ekranga (planshet/telefonda ishlash uchun) */
  const [tolikEkran, setTolikEkran] = useState(false);
  /** Ikki barmoq (pinch) holati — planshet uchun */
  const pinchRef = useRef<{ masofa: number; zoom: number } | null>(null);
  const barmoqlarRef = useRef<Map<number, { x: number; y: number }>>(new Map());

  /* Bo'laklar o'zgarganda tarixga yozish */
  useEffect(() => {
    const snap = JSON.stringify(store.pieces);
    if (snap === lastSnapshotRef.current) return;
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      lastSnapshotRef.current = snap;
      return;
    }
    const h = historyRef.current;
    h.undo.push(lastSnapshotRef.current);
    if (h.undo.length > 60) h.undo.shift();
    h.redo = [];
    lastSnapshotRef.current = snap;
    setHistoryLen({ undo: h.undo.length, redo: 0 });
  }, [store.pieces]);

  const orqaga = useCallback(() => {
    const h = historyRef.current;
    if (!h.undo.length) return;
    const prev = h.undo.pop()!;
    h.redo.push(lastSnapshotRef.current);
    skipHistoryRef.current = true;
    lastSnapshotRef.current = prev;
    store.setPieces(JSON.parse(prev));
    setHistoryLen({ undo: h.undo.length, redo: h.redo.length });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);

  const oldinga = useCallback(() => {
    const h = historyRef.current;
    if (!h.redo.length) return;
    const next = h.redo.pop()!;
    h.undo.push(lastSnapshotRef.current);
    skipHistoryRef.current = true;
    lastSnapshotRef.current = next;
    store.setPieces(JSON.parse(next));
    setHistoryLen({ undo: h.undo.length, redo: h.redo.length });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store]);
  const cvRef = useRef<HTMLCanvasElement>(null); const dragRef = useRef<{
    kind: "piece" | "anchor" | "cpIn" | "cpOut" | "penDrag" | "resize" | "rotate" | "marquee" | "pan";
    pieceId: string;
    anchorIdx: number;
    startMouse: Vec2;
    startVal: Vec2;
    handle?: string;
    startBbox?: { x0: number; y0: number; x1: number; y1: number };
    startAnchors?: AnchorPoint[];
  } | null>(null); const freeRef = useRef<{ pts: Vec2[] } | null>(null); const uidRef = useRef(Date.now());
  const olchovRef = useRef<{ boshi: Vec2 | null; oxiri: Vec2 | null }>({ boshi: null, oxiri: null });
  const [olchov, setOlchov] = useState<{ masofa: number; burchak: number } | null>(null);
  const [pan, setPan] = useState<Vec2>({ x: 0, y: 0 });
  const [spaceBasilgan, setSpaceBasilgan] = useState(false);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [snapChiziqlar, setSnapChiziqlar] = useState<{ x?: number; y?: number }>({});
  const [sharedCanvas] = useState(() => { const c = document.createElement("canvas"); c.width = TX; c.height = TX; return c; });
  const [fabricImg, setFabricImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (typeof Image === "undefined") return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setFabricImg(img);
    img.onerror = () => { /* mato yuklanmasa — rang bilan ishlaydi */ };
    img.src = fabricUrl;
  }, []);
  const bake = useCallback(() => {
    const ctx = sharedCanvas.getContext("2d")!; ctx.fillStyle = store.fabricColorHex; ctx.fillRect(0, 0, TX, TX);
    if (fabricImg) { ctx.save(); ctx.globalAlpha = 0.15; ctx.globalCompositeOperation = "multiply"; const tw = fabricImg.width * 2, th = fabricImg.height * 2; for (let x = 0; x < TX; x += tw) for (let y = 0; y < TX; y += th) ctx.drawImage(fabricImg, x, y, tw, th); ctx.restore(); }
    const cv = cvRef.current; if (cv) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, TX, TX); }
  }, [sharedCanvas, store.fabricColorHex, fabricImg]);
  /** Tanlangan bo'lak uchun 8 resize + 1 rotate tutqich */
  const tanlashTutqichlari = useCallback((p: PatternPiece) => {
    const b = bbox(p);
    const x0 = b.x0 + p.ox, y0 = b.y0 + p.oy, x1 = b.x1 + p.ox, y1 = b.y1 + p.oy;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    return [
      { id: "nw", x: x0, y: y0, cursor: "nwse-resize" },
      { id: "n",  x: mx, y: y0, cursor: "ns-resize" },
      { id: "ne", x: x1, y: y0, cursor: "nesw-resize" },
      { id: "e",  x: x1, y: my, cursor: "ew-resize" },
      { id: "se", x: x1, y: y1, cursor: "nwse-resize" },
      { id: "s",  x: mx, y: y1, cursor: "ns-resize" },
      { id: "sw", x: x0, y: y1, cursor: "nesw-resize" },
      { id: "w",  x: x0, y: my, cursor: "ew-resize" },
    ];
  }, []);

  const repaint = useCallback(() => {
    const cv = cvRef.current; if (!cv) return; const ctx = cv.getContext("2d")!; const dpr = window.devicePixelRatio || 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#f8f7f4"; ctx.fillRect(0, 0, CW, CH);
    if (store.showGrid) {
      /* mayda setka */
      ctx.strokeStyle = "rgba(20, 22, 26, 0.045)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= CW; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
      for (let y = 0; y <= CH; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }
      /* asosiy setka */
      ctx.strokeStyle = "rgba(20, 22, 26, 0.075)";
      for (let x = 0; x <= CW; x += 100) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); }
      for (let y = 0; y <= CH; y += 100) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); }
    }
    store.strokes.forEach(s => { if (s.points.length < 2) return; ctx.save(); ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(s.points[0].x, s.points[0].y); s.points.forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke(); ctx.restore(); });
    store.pieces.forEach(p => { if (!p.hidden) drawPiece(ctx, p, store.selectedPieceId === p.id, store.selectedPieceId === p.id ? store.selectedAnchorIdx : -1, store.showSeamAllowance); });

    /* Tanlangan bo'lak uchun chegara + tutqichlar */
    const tanlangan = store.pieces.find(p => p.id === store.selectedPieceId);
    if (tanlangan && !tanlangan.hidden && tool === "pointer") {
      const tut = tanlashTutqichlari(tanlangan);
      const b = bbox(tanlangan);
      const x0 = b.x0 + tanlangan.ox, y0 = b.y0 + tanlangan.oy;
      const x1 = b.x1 + tanlangan.ox, y1 = b.y1 + tanlangan.oy;
      const mx = (x0 + x1) / 2;

      ctx.save();
      ctx.strokeStyle = "#0f4c5c";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
      ctx.setLineDash([]);

      /* Tutqichlar */
      tut.forEach(t => {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#0f4c5c";
        ctx.lineWidth = 1.5;
        ctx.fillRect(t.x - 4, t.y - 4, 8, 8);
        ctx.strokeRect(t.x - 4, t.y - 4, 8, 8);
      });

      /* Aylantirish tutqichi */
      const ry = y0 - 28;
      ctx.beginPath();
      ctx.moveTo(mx, y0);
      ctx.lineTo(mx, ry);
      ctx.strokeStyle = "#0f4c5c";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, ry, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.stroke();

      /* O'lcham yorlig'i */
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      const matn = `${Math.round(b.w)} × ${Math.round(b.h)} mm`;
      const w = ctx.measureText(matn).width + 12;
      ctx.fillStyle = "#0f4c5c";
      ctx.fillRect(mx - w / 2, y1 + 6, w, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(matn, mx, y1 + 19);
      ctx.restore();
    }

    /* Marquee tanlash */
    if (marquee) {
      ctx.save();
      ctx.fillStyle = "rgba(15,76,92,0.08)";
      ctx.strokeStyle = "#0f4c5c";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      const mw = marquee.x1 - marquee.x0;
      const mh = marquee.y1 - marquee.y0;
      ctx.fillRect(marquee.x0, marquee.y0, mw, mh);
      ctx.strokeRect(marquee.x0, marquee.y0, mw, mh);
      ctx.restore();
    }

    /* Snap chiziqlar */
    if (snapChiziqlar.x !== undefined || snapChiziqlar.y !== undefined) {
      ctx.save();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 4]);
      if (snapChiziqlar.x !== undefined) {
        ctx.beginPath(); ctx.moveTo(snapChiziqlar.x, 0); ctx.lineTo(snapChiziqlar.x, CH); ctx.stroke();
      }
      if (snapChiziqlar.y !== undefined) {
        ctx.beginPath(); ctx.moveTo(0, snapChiziqlar.y); ctx.lineTo(CW, snapChiziqlar.y); ctx.stroke();
      }
      ctx.restore();
    }
  }, [store, tool, marquee, snapChiziqlar, tanlashTutqichlari]);
  useEffect(() => { repaint(); }, [repaint]); useEffect(() => { bake(); }, [bake, store.pieces, store.strokes, store.fabricColorHex]);

  /* ── Autosave: sahna localStorage ga har 1.5s da saqlanadi ── */
  const [oxirgiSaqlash, setOxirgiSaqlash] = useState<number | null>(null);
  const [importOchiq, setImportOchiq] = useState(false);
  const [eksportOchiq, setEksportOchiq] = useState(false);
  /* Eksport fayllarida ishlatiladigan loyiha kodi */
  const [loyihaKodi] = useState(() => generateProjectCode());
  /* ══════════════ AUTOSAVE — HAR LOYIHA O'Z KALITI BILAN ══════════════
     ILGARI: bitta global `atelier-os-sahna` kaliti butun ilova uchun edi.
     Natijada A loyihasini ochgan odam B ning eskisini ko'rardi — hamma
     loyihada «bitta model» ko'rinardi.

     ENDI — ikki xil qoralama, ikkisi ham **loyihaga bog'langan**:

       yangi loyiha                -> atelier-os-sahna
       ochilgan loyiha (tahrirlash) -> atelier-os-sahna:<loyihaId>

     «ko'rish» rejimida autosave UMUMAN ishlamaydi — boshqaning loyihasi
     o'zgarib ketmasligi kerak.

     Nega loyiha ochilganda ham yozamiz: foydalanuvchi tahrirlab, sahifani
     yangilab qo'ysa — ishi yo'qolmasin. Qoralama FAQAT sahifa yangilanganda
     (Studio qayta mount bo'lganda) «Tiklash» taklifi sifatida o'qiladi;
     loyihani qayta ochish esa doim saqlangan holatdan boshlanadi — shu
     sabab qoralamalar loyihalar orasida aralashmaydi. */
  const sahnaKaliti = loyihaId
    ? `atelier-os-sahna:${loyihaId}`
    : "atelier-os-sahna";

  useEffect(() => {
    if (rejim === "korish") return;   // faqat o'qish — yozmaymiz

    const t = setTimeout(() => {
      try {
        const data = {
          versiya: 1,
          pieces: store.pieces,
          strokes: store.strokes,
          sizes: store.sizes,
          garmentType: store.garmentType,
          fabricColorHex: store.fabricColorHex,
          fabricColorName: store.fabricColorName,
          loyihaId: loyihaId ?? null,
          vaqt: Date.now(),
        };
        localStorage.setItem(sahnaKaliti, JSON.stringify(data));
        setOxirgiSaqlash(Date.now());
      } catch { /* kvota to'lgan bo'lishi mumkin */ }
    }, 1500);
    return () => clearTimeout(t);
  }, [sahnaKaliti, loyihaId, rejim, store.pieces, store.strokes, store.sizes, store.garmentType, store.fabricColorHex, store.fabricColorName]);

  /* ══════════════ TIKLASH — loyihaga BOG'LANGAN ══════════════
     ILGARI: bu blok har safar global `atelier-os-sahna` ni o'qib, ochilgan
     loyihaning ustidan yozardi — shu sabab hamma loyihada bitta sahna
     ko'rinardi.

     ENDI: faqat **shu sessiya** uchun tegishli kalit o'qiladi:
       • yangi loyiha              -> `atelier-os-sahna`
       • ochilgan loyiha (tahrir)  -> `atelier-os-sahna:<loyihaId>`
     Qoralama ichidagi `loyihaId` ham tekshiriladi — boshqa loyihaning
     qoralamasi hech qanday holatda yuklanmaydi.

     «ko'rish» rejimida tiklash ishlamaydi — foydalanuvchi loyihani
     aynan saqlangandek ko'rishi kerak. */
  /**
   * Har bir `rejim` uchun BIR MARTA tiklash.
   *
   * ILGARI `useRef(false)` edi: butun komponent umri davomida tiklash
   * faqat bir marta ishlardi. `Studio` esa sahifalar orasida qayta mount
   * bo'lmaydi — faqat `rejim` prop o'zgaradi. Natijada foydalanuvchi
   * «Yangi loyiha» bosganda OLDINGI loyihaning sahnasi (kiyimi, rangi,
   * bo'laklari) sahnada qolib ketardi va yangi loyiha ham o'sha ko'rinishda
   * saqlanardi — hamma loyiha bir xil bo'lar edi.
   *
   * Endi kalit `rejim` + `loyihaId` dan iborat: har o'tishda qayta tiklanadi.
   */
  const tiklandiRef = useRef<string | null>(null);
  const rejimKaliti = `${rejim ?? "yangi"}:${loyihaId ?? ""}`;

  useEffect(() => {
    if (tiklandiRef.current === rejimKaliti) return;
    tiklandiRef.current = rejimKaliti;

    /* ── YANGI loyiha — sahna TOZALANADI ──
       Busiz yangi loyiha oldingi loyihaning kiyimi va rangi bilan
       boshlanadi (yuqoridagi izohga qarang). */
    if (rejim === "yangi") {
      /* `resetProject` endi turni, rangni, razmerlarni — HAMMASINI tiklaydi */
      store.resetProject();
      return;
    }

    if (rejim === "korish") return;

    /** Saqlangan ma'lumotni qat'iy tekshirish */
    const yaroqliBolak = (p: any): boolean =>
      p && typeof p === "object" &&
      typeof p.id === "string" &&
      Array.isArray(p.anchors) && p.anchors.length >= 2 &&
      p.anchors.every((a: any) => a && Number.isFinite(a.x) && Number.isFinite(a.y));

    const yaroqliChiziq = (c: any): boolean =>
      c && Array.isArray(c.points) && c.points.length >= 1 &&
      c.points.every((n: any) => Number.isFinite(n?.x) && Number.isFinite(n?.y));

    const tozala = () => {
      try { localStorage.removeItem(sahnaKaliti); } catch { /* noop */ }
    };

    try {
      const xom = localStorage.getItem(sahnaKaliti);
      if (!xom) return;
      const data = JSON.parse(xom);

      /* Versiya noto'g'ri — tozalaymiz (migratsiya yo'q) */
      if (data?.versiya !== 1) { tozala(); return; }

      /* Qoralama boshqa loyihaga tegishli — TEGMAYMIZ, o'chirmaymiz ham */
      const egasi: string | null = data.loyihaId ?? null;
      if (egasi !== (loyihaId ?? null)) return;

      const tozaBolaklar = Array.isArray(data.pieces) ? data.pieces.filter(yaroqliBolak) : [];
      const tozaChiziqlar = Array.isArray(data.strokes) ? data.strokes.filter(yaroqliChiziq) : [];
      if (!tozaBolaklar.length && !tozaChiziqlar.length) return;

      /* Kiyim turi birinchi (u standart bo'laklarni yuklaydi) */
      if ((Object.keys(GARMENTS) as string[]).includes(data.garmentType)) {
        store.setGarmentType(data.garmentType);
      }
      if (data.sizes && typeof data.sizes === "object") store.setSizes(data.sizes);
      if (typeof data.fabricColorHex === "string" && /^#[0-9a-fA-F]{6}$/.test(data.fabricColorHex)) {
        store.setFabricColor(data.fabricColorHex, typeof data.fabricColorName === "string" ? data.fabricColorName : "Mato");
      }
      /* Bo'laklar va chiziqlar — validatsiyadan keyin */
      store.setPieces(tozaBolaklar);
      tozaChiziqlar.forEach((st: any) => store.addStroke(st));

      ui.toast(
        "Saqlanmagan tahrir tiklandi",
        loyihaId ? "Bu loyihaning oxirgi qoralamasi yuklandi" : "Oxirgi holatingiz yuklandi",
        "info"
      );
    } catch {
      tozala();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* Ekran koordinatasini canvas koordinatasiga aylantirish.
     getBoundingClientRect transform (scale + translate) ni hisobga oladi. */
  const pos = (e: React.PointerEvent): Vec2 => {
    const r = cvRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * CW,
      y: ((e.clientY - r.top) / r.height) * CH,
    };
  };
  /* Qalam holatini yangilash — har pointer hodisasida */
  const qalamYangila = (e: React.PointerEvent): boolean => {
    const h = qalamAniqlash(e.nativeEvent as PointerEvent);
    const qabul = qalamRef.current.qabul(h);
    if (h.tur === "qalam" && !qalamFaol) setQalamFaol(true);
    return qabul;
  };

  /* Snap qo'llash — chizishda nuqta aniq joyga tushadi.
     `bosh` — segment boshlanishi (burchak/uzunlik snap uchun). */
  const snapNuqta = (pt: Vec2, bosh?: Vec2): Vec2 => {
    if (!qalamRejim && tool !== "pen" && tool !== "curve") return pt;
    const sozlama = qalamRejim
      ? { ...QALAM_SOZLAMA, grid: 0 }
      : { ...QALAM_SOZLAMA, grid: SNAP, ortogonal: false };
    const r = snapQil(pt, store.pieces, sozlama, bosh);
    setSnapInfo(r.tur === "yo'q" ? null : (r.info ?? r.tur));
    return r.nuqta;
  };

  /** Ikki barmoq orasidagi masofa */
  const masofaOl = () => {
    const b = [...barmoqlarRef.current.values()];
    return b.length < 2 ? 0 : Math.hypot(b[0].x - b[1].x, b[0].y - b[1].y);
  };

  const onDown = (e: React.PointerEvent) => {
    /* ── IKKI BARMOQ (PINCH ZOOM) ──
       Planshetda bu yagona qulay kattalashtirish usuli: sichqoncha
       g'ildiragi yo'q. Ilgari faqat `wheel` bor edi va planshetda
       chizma 100% da qotib qolardi. */
    barmoqlarRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (barmoqlarRef.current.size === 2) {
      pinchRef.current = { masofa: masofaOl(), zoom };
      dragRef.current = null;
      return;
    }

    /* Xurmo (palm) rad etish: qalamdan keyin sensor e'tiborsiz */
    if (!qalamYangila(e)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pos(e);

    /* ── Pan: space + drag yoki o'rta tugma ── */
    if (spaceBasilgan || e.button === 1) {
      dragRef.current = {
        kind: "pan", pieceId: "", anchorIdx: 0,
        startMouse: { x: e.clientX, y: e.clientY },
        startVal: { ...pan },
      };
      return;
    }

    if (tool === "draw") {
      freeRef.current = { pts: [pt] };
      store.addStroke({
        id: `s${uidRef.current++}`,
        color: drawColor,
        width: drawSize,
        opacity: 1,
        points: [pt],
      });
      return;
    }
    if (tool === "eraser") { store.deleteStrokesNear(pt.x, pt.y, drawSize * 3); return; }
    /* Shakl asboblari (Illustrator uslubi) */
    if (tool === "rect" || tool === "ellipse") {
      const olcham = 160;
      const cx = snap(pt.x - olcham / 2), cy = snap(pt.y - olcham / 2);
      const id = `shape_${uidRef.current++}`;
      const nom = tool === "rect" ? "To'rtburchak" : "Ellips";
      let nuqtalar: AnchorPoint[];
      if (tool === "rect") {
        nuqtalar = [
          { id: `${id}-1`, x: cx, y: cy },
          { id: `${id}-2`, x: cx + olcham, y: cy },
          { id: `${id}-3`, x: cx + olcham, y: cy + olcham },
          { id: `${id}-4`, x: cx, y: cy + olcham },
        ];
      } else {
        const r = olcham / 2;
        nuqtalar = [
          { id: `${id}-1`, x: cx + r, y: cy, cpIn: { x: cx, y: cy }, cpOut: { x: cx + olcham, y: cy } },
          { id: `${id}-2`, x: cx + olcham, y: cy + r, cpIn: { x: cx + olcham, y: cy }, cpOut: { x: cx + olcham, y: cy + olcham } },
          { id: `${id}-3`, x: cx + r, y: cy + olcham, cpIn: { x: cx + olcham, y: cy + olcham }, cpOut: { x: cx, y: cy + olcham } },
          { id: `${id}-4`, x: cx, y: cy + r, cpIn: { x: cx, y: cy + olcham }, cpOut: { x: cx, y: cy } },
        ];
      }
      store.setPieces([...store.pieces, {
        id, label: nom.toUpperCase(), closed: true, fill: "rgba(148,163,184,0.08)",
        ox: 0, oy: 0, rotation: 0, seamAllowance: 10, grainAngle: 0, anchors: nuqtalar,
      }]);
      store.belgilaChizilgan();
      store.selectPiece(id);
      ui.toast("Shakl qo'shildi", `${nom} · 160×160 mm`, "ok");
      return;
    }

    /* O'lchov asbobi */
    if (tool === "measure") {
      const o = olchovRef.current;
      if (!o.boshi || o.oxiri) { o.boshi = pt; o.oxiri = null; setOlchov(null); }
      else {
        o.oxiri = pt;
        const dx = pt.x - o.boshi.x, dy = pt.y - o.boshi.y;
        setOlchov({ masofa: Math.hypot(dx, dy), burchak: (Math.atan2(dy, dx) * 180) / Math.PI });
      }
      return;
    }

    if (tool === "pointer") {
      const pid = store.selectedPieceId;

      /* ── Tanlash tutqichlarini tekshirish ── */
      if (pid) {
        const p = store.pieces.find(x => x.id === pid);
        if (p && !p.hidden) {
          const b = bbox(p);
          const mx = (b.x0 + b.x1) / 2 + p.ox;
          const ry = b.y0 + p.oy - 28;
          if (Math.hypot(mx - pt.x, ry - pt.y) < 12) {
            dragRef.current = {
              kind: "rotate", pieceId: pid, anchorIdx: 0,
              startMouse: pt, startVal: { x: p.rotation, y: 0 },
              startBbox: { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 },
            };
            return;
          }
          for (const t of tanlashTutqichlari(p)) {
            if (Math.hypot(t.x - pt.x, t.y - pt.y) < 10) {
              dragRef.current = {
                kind: "resize", pieceId: pid, anchorIdx: 0,
                startMouse: pt, startVal: { x: 0, y: 0 },
                handle: t.id,
                startBbox: { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 },
                startAnchors: p.anchors.map(a => ({ ...a })),
              };
              return;
            }
          }
        }
      }

      if (pid) {
        const p = store.pieces.find(x => x.id === pid); if (p) {
          for (let i = 0; i < p.anchors.length; i++) {
            const a = p.anchors[i];
            if (a.cpIn && Math.hypot(a.cpIn.x + p.ox - pt.x, a.cpIn.y + p.oy - pt.y) < 8) { dragRef.current = { kind: "cpIn", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.cpIn.x, y: a.cpIn.y } }; return; }
            if (a.cpOut && Math.hypot(a.cpOut.x + p.ox - pt.x, a.cpOut.y + p.oy - pt.y) < 8) { dragRef.current = { kind: "cpOut", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.cpOut.x, y: a.cpOut.y } }; return; }
            if (Math.hypot(a.x + p.ox - pt.x, a.y + p.oy - pt.y) < 12) { store.selectAnchor(i); dragRef.current = { kind: "anchor", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.x, y: a.y } }; return; }
          }
        }
      }
      for (let i = store.pieces.length - 1; i >= 0; i--) { const p = store.pieces[i]; const b = bbox(p); if (pt.x >= p.ox + b.x0 - 10 && pt.x <= p.ox + b.x1 + 10 && pt.y >= p.oy + b.y0 - 10 && pt.y <= p.oy + b.y1 + 40) { store.selectPiece(p.id); dragRef.current = { kind: "piece", pieceId: p.id, anchorIdx: 0, startMouse: pt, startVal: { x: p.ox, y: p.oy } }; return; } }
      /* Bo'sh joy — marquee tanlash */
      dragRef.current = {
        kind: "marquee", pieceId: "", anchorIdx: 0,
        startMouse: pt, startVal: { ...pt },
      };
      setMarquee({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
      store.selectPiece(null);
      return;
    }
    if (tool === "pen" || tool === "curve") {
      const sel = store.selectedPieceId;
      const tanlangan = sel ? store.pieces.find((x) => x.id === sel) : null;

      /* ── Yangi kontur: tanlov yo'q yoki kontur allaqachon yopiq ── */
      if (!tanlangan || tanlangan.closed) {
        const id = `path_${uidRef.current++}`;
        const res = tool === "curve" ? 40 : 0;
        /* Qalam: yangi kontur boshi ham snap bilan */
        const sn = store.pieces.length ? snapNuqta(pt) : pt;
        const yangiKontur: PatternPiece = {
          id,
          label: "YANGI KONTUR",
          closed: false,
          fill: "rgba(148,163,184,0.08)",
          ox: snap(sn.x),
          oy: snap(sn.y),
          rotation: 0,
          seamAllowance: 10,
          grainAngle: 0,
          anchors: [{
            id: `a${uidRef.current++}`,
            x: 0,
            y: 0,
            ...(res ? { cpIn: { x: -res, y: 0 }, cpOut: { x: res, y: 0 } } : {}),
          }],
        };
        store.setPieces([...store.pieces, yangiKontur]); store.belgilaChizilgan();
        store.selectPiece(id);
        store.selectAnchor(0);
        ui.toast(
          "Yangi kontur boshlandi",
          "Nuqta qo'ying · Ikki marta bosing yoki ⌘Enter — konturni yopish",
          "info",
        );
        return;
      }

      /* ── Mavjud ochiq konturga nuqta qo'shish ──
         Qalam/pen rejimida oldingi nuqtaga nisbatan burchak va
         tekislash snap ishlaydi — «andoza aynan» bo'lishi uchun. */
      const oldingi = tanlangan.anchors[tanlangan.anchors.length - 1];
      const boshSahna = oldingi
        ? { x: oldingi.x + tanlangan.ox, y: oldingi.y + tanlangan.oy }
        : undefined;
      const sn = snapNuqta(pt, boshSahna);
      const nx = snap(sn.x - tanlangan.ox);
      const ny = snap(sn.y - tanlangan.oy);
      const yangiNuqta: AnchorPoint = {
        id: `a${uidRef.current++}`,
        x: nx,
        y: ny,
        ...(tool === "curve" ? { cpIn: { x: nx - 40, y: ny }, cpOut: { x: nx + 40, y: ny } } : {}),
      };
      store.addAnchor(tanlangan.id, yangiNuqta);
      store.selectAnchor(tanlangan.anchors.length);
      if (tool === "pen") {
        dragRef.current = {
          kind: "penDrag",
          pieceId: tanlangan.id,
          anchorIdx: tanlangan.anchors.length,
          startMouse: pt,
          startVal: { x: nx, y: ny },
        };
      }
      return;
    }
  };
  const onMove = useCallback((e: React.PointerEvent) => {
    /* ── PINCH ZOOM (ikki barmoq) ── */
    if (barmoqlarRef.current.has(e.pointerId)) {
      barmoqlarRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    const p = pinchRef.current;
    if (p && barmoqlarRef.current.size >= 2) {
      const yangi = masofaOl();
      if (p.masofa > 10 && yangi > 10) {
        const nisbat = yangi / p.masofa;
        const z = Math.max(0.4, Math.min(4, p.zoom * nisbat));
        setZoom(Math.round(z * 100) / 100);
      }
      return; /* pinch paytida chizish/ko'chirish bo'lmaydi */
    }

    const pt = pos(e);
    setCursor(pt);

    /* ── Erkin chizish: har harakatda segment chiziladi ── */
    if (tool === "draw" && freeRef.current) {
      freeRef.current.pts.push(pt);
      store.updateLastStrokePoint(pt);

      /* Darhol ko'rsatish: oxirgi segmentni chizamiz */
      const cv = cvRef.current;
      if (cv) {
        const ctx = cv.getContext("2d")!;
        const dpr = window.devicePixelRatio || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const pts = freeRef.current.pts;
        if (pts.length >= 2) {
          const a = pts[pts.length - 2];
          const b = pts[pts.length - 1];
          ctx.save();
          ctx.strokeStyle = drawColor;
          ctx.lineWidth = drawSize;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      bake();
      return;
    }
    const d = dragRef.current; if (!d || e.buttons === 0) return;
    const dx = pt.x - d.startMouse.x, dy = pt.y - d.startMouse.y;

    /* ── Pan ── */
    if (d.kind === "pan") {
      /* PAN CHEGARASI — chizma ekrandan butunlay chiqib ketmasin.
         Planshetda barmoq bilan surishda bu juda muhim: cheklovsiz
         pan chizmani ko'rinmas joyga olib ketardi va foydalanuvchi
         uni qaytarishning yo'lini topolmasdi. */
      const chekla = (v: number) => {
        const m = (window.innerWidth * 0.6) / Math.max(zoom, 0.4);
        return Math.max(-m, Math.min(m, v));
      };
      setPan({ x: chekla(d.startVal.x + (e.clientX - d.startMouse.x)), y: chekla(d.startVal.y + (e.clientY - d.startMouse.y)) });
      return;
    }

    /* ── Marquee ── */
    if (d.kind === "marquee") {
      setMarquee({ x0: d.startVal.x, y0: d.startVal.y, x1: pt.x, y1: pt.y });
      return;
    }

    /* ── Aylantirish ── */
    if (d.kind === "rotate") {
      const p = store.pieces.find(x => x.id === d.pieceId);
      if (!p) return;
      const b = d.startBbox!;
      const cx = (b.x0 + b.x1) / 2 + p.ox;
      const cy = (b.y0 + b.y1) / 2 + p.oy;
      const burchak = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90;
      store.updatePiece(d.pieceId, { rotation: Math.round(burchak) });
      setSnapChiziqlar({ x: snap(cx), y: snap(cy) });
      return;
    }

    /* ── O'lcham o'zgartirish (resize) ── */
    if (d.kind === "resize") {
      const p = store.pieces.find(x => x.id === d.pieceId);
      if (!p || !d.startBbox || !d.startAnchors) return;
      const b = d.startBbox;
      const h = d.handle!;
      const w0 = b.x1 - b.x0, h0 = b.y1 - b.y0;
      let sx = 1, sy = 1;
      if (h.includes("e")) sx = Math.max(0.05, (w0 + dx) / Math.max(w0, 1));
      if (h.includes("w")) sx = Math.max(0.05, (w0 - dx) / Math.max(w0, 1));
      if (h.includes("s")) sy = Math.max(0.05, (h0 + dy) / Math.max(h0, 1));
      if (h.includes("n")) sy = Math.max(0.05, (h0 - dy) / Math.max(h0, 1));

      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      const yangi = d.startAnchors.map((a) => ({
        ...a,
        x: cx + (a.x - cx) * sx,
        y: cy + (a.y - cy) * sy,
        cpIn: a.cpIn ? { x: cx + (a.cpIn.x - cx) * sx, y: cy + (a.cpIn.y - cy) * sy } : undefined,
        cpOut: a.cpOut ? { x: cx + (a.cpOut.x - cx) * sx, y: cy + (a.cpOut.y - cy) * sy } : undefined,
      }));
      store.updatePiece(d.pieceId, { anchors: yangi });

      let ox = p.ox, oy = p.oy;
      if (h.includes("w")) ox = p.ox + (w0 - w0 * sx) / 2;
      if (h.includes("e")) ox = p.ox - (w0 - w0 * sx) / 2;
      if (h.includes("n")) oy = p.oy + (h0 - h0 * sy) / 2;
      if (h.includes("s")) oy = p.oy - (h0 - h0 * sy) / 2;
      store.updatePiece(d.pieceId, { ox, oy });
      return;
    }
    if (d.kind === "piece") store.updatePiece(d.pieceId, { ox: snap(d.startVal.x + dx), oy: snap(d.startVal.y + dy) });
    else if (d.kind === "anchor") store.updateAnchor(d.pieceId, d.anchorIdx, { x: snap(d.startVal.x + dx), y: snap(d.startVal.y + dy) });
    else if (d.kind === "cpIn") store.updateAnchor(d.pieceId, d.anchorIdx, { cpIn: { x: d.startVal.x + dx, y: d.startVal.y + dy } });
    else if (d.kind === "cpOut") store.updateAnchor(d.pieceId, d.anchorIdx, { cpOut: { x: d.startVal.x + dx, y: d.startVal.y + dy } });
    else if (d.kind === "penDrag") { const piece = store.pieces.find(x => x.id === d.pieceId); if (piece) { const a = piece.anchors[d.anchorIdx]; if (a) store.updateAnchor(d.pieceId, d.anchorIdx, { cpOut: { x: a.x + dx, y: a.y + dy }, cpIn: { x: a.x - dx, y: a.y - dy } }); } }
  }, [tool, bake, store]);
  const onUp = (e?: React.PointerEvent) => {
    /* ── PINCH TUGASHI ── */
    if (e) barmoqlarRef.current.delete(e.pointerId);
    if (barmoqlarRef.current.size < 2) pinchRef.current = null;

    const d = dragRef.current;

    /* Marquee — ichidagi barcha bo'laklarni tanlash */
    if (d?.kind === "marquee" && marquee) {
      const x0 = Math.min(marquee.x0, marquee.x1);
      const x1 = Math.max(marquee.x0, marquee.x1);
      const y0 = Math.min(marquee.y0, marquee.y1);
      const y1 = Math.max(marquee.y0, marquee.y1);
      if (Math.abs(x1 - x0) > 8 && Math.abs(y1 - y0) > 8) {
        const ichida = store.pieces.filter((p) => {
          if (p.hidden) return false;
          const b = bbox(p);
          const mx = (b.x0 + b.x1) / 2 + p.ox;
          const my = (b.y0 + b.y1) / 2 + p.oy;
          return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        });
        if (ichida.length) {
          store.selectPiece(ichida[0].id);
          ui.toast("Tanlandi", `${ichida.length} obyekt`, "info");
        }
      }
      setMarquee(null);
    }

    dragRef.current = null;
    setSnapChiziqlar({});
    if (freeRef.current) {
      freeRef.current = null;
      repaint();
      bake();
      ui.toast("Eskiz qo'shildi", "3D mato yuzasida ko'rinadi", "ok");
    } else {
      bake();
    }
  };
  const onDblClick = () => {
    if ((tool !== "pen" && tool !== "curve") || !store.selectedPieceId) return;
    const p = store.pieces.find((x) => x.id === store.selectedPieceId);
    if (!p) return;

    /* Kamida 3 nuqta bo'lsa yopish */
    if (p.anchors.length < 3) {
      ui.toast("Nuqta yetarli emas", "Kontur uchun kamida 3 nuqta kerak", "warn");
      return;
    }

    /* Oxirgi ikki nuqta ustma-ust bo'lsa — olib tashlash */
    const oxirgi = p.anchors[p.anchors.length - 1];
    const oldingi = p.anchors[p.anchors.length - 2];
    if (Math.hypot(oxirgi.x - oldingi.x, oxirgi.y - oldingi.y) < 6) {
      store.deleteAnchor(p.id, p.anchors.length - 1);
    }

    store.closePiece(p.id);
    const yangi = store.pieces.find((x) => x.id === p.id);
    if (yangi) {
      const b = bbox(yangi);
      store.updatePiece(p.id, {
        label: `KONTUR ${store.pieces.length}`,
      });
      ui.toast(
        "Kontur yopildi",
        `${Math.round(b.w)}×${Math.round(b.h)} mm · yuza ${(polygonArea(yangi.anchors) / 100).toFixed(0)} sm²`,
        "ok",
      );
    }
  };

  /* Tanlangan bo'lak — handler uchun oldin e'lon qilinadi */
  const sp = store.pieces.find(p => p.id === store.selectedPieceId);

  /* Asbob almashganda: ochiq kontur bo'lsa — yopish */
  const asbobTanla = useCallback((yangi: ToolId) => {
    const joriy = store.pieces.find((p) => p.id === store.selectedPieceId);
    if (joriy && !joriy.closed && joriy.anchors.length >= 3 && (tool === "pen" || tool === "curve")) {
      store.closePiece(joriy.id);
      ui.toast("Kontur yopildi", `${joriy.anchors.length} nuqta`, "ok");
    }
    setTool(yangi);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, tool, ui]);

  /* ── Klaviatura buyruqlari — Illustrator/Photoshop uslubi ── */
  const buyruqBajar = useCallback((id: string): boolean => {
    switch (id) {
      /* Fayl */
      case "saqlash": saqla(); return true;
      case "yangi":
        if (!window.confirm("Yangi loyiha boshlanadi. Saqlanmagan o'zgarishlar yo'qoladi.")) return true;
        try { localStorage.removeItem("atelier-os-sahna"); } catch { /* noop */ }
        store.resetProject();
        ui.toast("Yangi loyiha", "Sahna tozalandi", "info");
        return true;
      case "png": eksportPNG(); return true;
      case "svg": eksportSVG(); return true;
      case "json": eksportJSON(); return true;

      /* Tahrir */
      case "orqaga": orqaga(); return true;
      case "oldinga": oldinga(); return true;
      case "nusxa": if (sp) nusxaOl(); return true;
      case "ochirish":
        if (sp && store.selectedAnchorIdx >= 0) {
          store.deleteAnchor(sp.id, store.selectedAnchorIdx);
        } else if (sp) {
          obyektOchir();
        }
        return true;
      case "hammasi": {
        if (store.pieces.length) {
          store.selectPiece(store.pieces[0].id);
          ui.toast("Tanlandi", `${store.pieces.length} obyekt`, "info");
        }
        return true;
      }
      case "bekor": {
        /* Ochiq kontur bo'lsa — uni o'chirish */
        const ochiq = store.pieces.find((x) => x.id === store.selectedPieceId && !x.closed);
        if (ochiq && ochiq.anchors.length <= 2) {
          store.setPieces(store.pieces.filter((x) => x.id !== ochiq.id));
          ui.toast("Kontur bekor qilindi", ochiq.label, "info");
        }
        store.selectPiece(null);
        setOlchov(null);
        olchovRef.current = { boshi: null, oxiri: null };
        setMarquee(null);
        setYorliqlarOchiq(false);
        return true;
      }

      /* Obyekt */
      case "yopish": if (sp) store.closePiece(sp.id); return true;
      case "akslantirish": if (sp) akslantir(); return true;
      case "oldinga-surish": if (sp) tartib(1); return true;
      case "orqaga-surish": if (sp) tartib(-1); return true;
      case "notch":
        if (sp && store.selectedAnchorIdx >= 0) {
          const a = sp.anchors[store.selectedAnchorIdx];
          store.updateAnchor(sp.id, store.selectedAnchorIdx, { notch: !a.notch });
        }
        return true;

      /* Asboblar */
      case "tool-pointer": asbobTanla("pointer" as ToolId); return true;
      case "tool-pen": asbobTanla("pen" as ToolId); return true;
      case "tool-curve": asbobTanla("curve" as ToolId); return true;
      case "tool-rect": asbobTanla("rect" as ToolId); return true;
      case "tool-ellipse": asbobTanla("ellipse" as ToolId); return true;
      case "tool-draw": asbobTanla("draw" as ToolId); return true;
      case "tool-notch": asbobTanla("notch" as ToolId); return true;
      case "tool-measure": asbobTanla("measure" as ToolId); return true;
      case "tool-eraser": asbobTanla("eraser" as ToolId); return true;

      /* Ko'rinish */
      case "seam": store.toggleSeam(); return true;
      case "grain": store.toggleGrain(); return true;
      case "grid": store.toggleGrid(); return true;

      /* Navigatsiya */
      case "zoom-in": setZoom((z) => Math.min(3, Math.round((z + 0.1) * 10) / 10)); return true;
      case "zoom-out": setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 10) / 10)); return true;
      case "zoom-100": setZoom(1); setPan({ x: 0, y: 0 }); return true;
      case "markaz": setPan({ x: 0, y: 0 }); return true;
      case "yordam": setYorliqlarOchiq((v) => !v); return true;

      default: return false;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, ui, sp, tool]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable) return;

      /* Esc — birinchi navbatda oynani yopish */
      if (e.key === "Escape") {
        if (yorliqlarOchiq) { setYorliqlarOchiq(false); e.preventDefault(); return; }
      }

      /* Space — pan (keydown) */
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setSpaceBasilgan(true);
        return;
      }

      /* Klavishlar reestri bo'yicha tekshirish */
      for (const buyruq of BUYRUQLAR) {
        for (const k of buyruq.klavishlar) {
          if (!mosKeladi(e, k)) continue;

          /* Faqat modifier talab qiladigan buyruqlar uchun oldini olish */
          const modifierBor = e.ctrlKey || e.metaKey || e.altKey;
          if (!k.mod && modifierBor) continue;

          /* Qo'shimcha himoya: noto'g'ri Shift bilan asbob almashmasin */
          if (k.mod === null && e.shiftKey && k.key && k.key.length === 1) continue;

          if (buyruqBajar(buyruq.id)) {
            e.preventDefault();
            return;
          }
        }
      }

      /* Strelkalar — nudge (reestrdan keyin, maxsus) */
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        if (!sp) return;
        const nudge = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -nudge : e.key === "ArrowRight" ? nudge : 0;
        const dy = e.key === "ArrowUp" ? -nudge : e.key === "ArrowDown" ? nudge : 0;
        store.updatePiece(sp.id, { ox: sp.ox + dx, oy: sp.oy + dy });
        return;
      }
    };

    const upHandler = (ev: KeyboardEvent) => {
      if (ev.code === "Space") setSpaceBasilgan(false);
    };

    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", upHandler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", upHandler);
    };
  });

  useEffect(() => { store.setCalcResult(null, true); const t = setTimeout(() => { const area = totalPieceArea(store.pieces); calculate({ garmentType: store.garmentType, sizes: store.sizes, pieceCount: store.pieces.length, complexity: Math.min(1, area * 20 + store.strokes.length / 15) }).then(r => store.setCalcResult(r, false)); }, 400); return () => clearTimeout(t); }, [store.garmentType, store.sizes, store.pieces, store.strokes.length]);
  const { calcResult: ml, calcBusy } = store;
  const total = totalUnits(store.sizes);
  const maydon = totalPieceArea(store.pieces) * 10000;
  const chiqindiNormada = !ml || ml.wastePct < 8;

  /* ── Ko'rinish presetlari ── */
  const [preset, setPreset] = useState<KorinishPreset>(null);
  const presetId = useRef(0);
  const korinishTanla = (nom: string, y: number, x: number) => {
    presetId.current += 1;
    setPreset({ nom, y, x, id: presetId.current });
  };


  /* ═══════════ DOCKERLAR ═══════════ */
  type DockerId = "layers" | "props" | "color" | "calc" | "history" | "check" | "grade";
  const [docker, setDocker] = useState<DockerId>("layers");
  const [zavodOchiq, setZavodOchiq] = useState(false);
  const [yorliqlarOchiq, setYorliqlarOchiq] = useState(false);
  const [kontekst, setKontekst] = useState<{ x: number; y: number } | null>(null);

  /* ══════════ QALAM (STYLUS) ══════════
     Sensorli ekran bo'lmasa planshet qalami sichqonchadan farq qilishi
     kerak: bosim, xurmo rad etish (palm rejection), aniq snap.
     `QalamKuzatuvchi` — ref: render'ni qo'zg'atmaydi. */
  const qalamRef = useRef<QalamKuzatuvchi>(new QalamKuzatuvchi());
  const [qalamFaol, setQalamFaol] = useState(false);
  const [snapInfo, setSnapInfo] = useState<string | null>(null);
  /** Qalam rejimi: nuqta qo'yishda kuchliroq snap */
  const [qalamRejim, setQalamRejim] = useState(true);

  /* ═══════════ OBYEKT AMALLARI ═══════════ */
  const joyOzgartir = (tur: "x" | "y", qiymat: number) => {
    if (!sp) return;
    store.updatePiece(sp.id, tur === "x" ? { ox: qiymat } : { oy: qiymat });
  };

  const olchamOzgartir = (tur: "w" | "h", qiymat: number) => {
    if (!sp || qiymat <= 0) return;
    const b = bbox(sp);
    const joriy = tur === "w" ? b.w : b.h;
    if (joriy <= 0) return;
    const k = Math.max(0.05, qiymat / joriy);
    const yangi = sp.anchors.map((a) => ({
      ...a,
      x: tur === "w" ? b.cx + (a.x - b.cx) * k : a.x,
      y: tur === "h" ? b.cy + (a.y - b.cy) * k : a.y,
      cpIn: a.cpIn ? {
        x: tur === "w" ? b.cx + (a.cpIn.x - b.cx) * k : a.cpIn.x,
        y: tur === "h" ? b.cy + (a.cpIn.y - b.cy) * k : a.cpIn.y,
      } : undefined,
      cpOut: a.cpOut ? {
        x: tur === "w" ? b.cx + (a.cpOut.x - b.cx) * k : a.cpOut.x,
        y: tur === "h" ? b.cy + (a.cpOut.y - b.cy) * k : a.cpOut.y,
      } : undefined,
    }));
    store.updatePiece(sp.id, { anchors: yangi });
  };

  const akslantir = () => {
    if (!sp) return;
    const b = bbox(sp);
    store.updatePiece(sp.id, {
      anchors: sp.anchors.map((a) => ({
        ...a,
        x: 2 * b.cx - a.x,
        cpIn: a.cpIn ? { x: 2 * b.cx - a.cpIn.x, y: a.cpIn.y } : undefined,
        cpOut: a.cpOut ? { x: 2 * b.cx - a.cpOut.x, y: a.cpOut.y } : undefined,
      })),
    });
    ui.toast("Akslantirildi", `${sp.label} · gorizontal`, "ok");
  };

  const tartib = (yonalish: 1 | -1) => {
    if (!sp) return;
    const i = store.pieces.findIndex((x) => x.id === sp.id);
    const j = i + yonalish;
    if (i < 0 || j < 0 || j >= store.pieces.length) return;
    const n = [...store.pieces];
    [n[i], n[j]] = [n[j], n[i]];
    store.setPieces(n);
  };

  const nusxaOl = () => {
    if (!sp) return;
    const id = `copy_${uidRef.current++}`;
    const yangi: PatternPiece = {
      ...sp,
      id,
      label: `${sp.label} nusxa`,
      ox: sp.ox + 30,
      oy: sp.oy + 30,
      anchors: sp.anchors.map((a, i) => ({ ...a, id: `${id}_${i}` })),
    };
    store.setPieces([...store.pieces, yangi]); store.belgilaChizilgan();
    store.selectPiece(id);
    ui.toast("Nusxa yaratildi", yangi.label, "ok");
  };

  const obyektOchir = () => {
    if (!sp) return;
    const nom = sp.label;
    store.setPieces(store.pieces.filter((x) => x.id !== sp.id));
    store.selectPiece(null);
    ui.toast("O'chirildi", nom, "info");
  };

  const eksportPNG = () => {
    const cv = cvRef.current;
    if (!cv) return;
    const a = document.createElement("a");
    a.download = `atelier-lekalo-${Date.now()}.png`;
    a.href = cv.toDataURL("image/png");
    a.click();
    ui.toast("PNG eksport", "Lekalo yuklab olindi", "ok");
  };

  const eksportSVG = () => {
    const paths = store.pieces
      .filter((x) => !x.hidden)
      .map((x) => {
        const d = x.anchors
          .map((a, i) => `${i === 0 ? "M" : "L"}${Math.round(a.x + x.ox)},${Math.round(a.y + x.oy)}`)
          .join(" ") + (x.closed ? " Z" : "");
        return `<path d="${d}" fill="none" stroke="#6ed0e0" stroke-width="1.5"/>`;
      })
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}"><rect width="100%" height="100%" fill="#12141a"/>${paths}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `atelier-lekalo-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    ui.toast("SVG eksport", "Vektor fayl yuklab olindi", "ok");
  };

  /** Butun sahna JSON sifatida */
  const eksportJSON = () => {
    const data = {
      versiya: "1.0",
      platforma: "ATELIER.OS AI Studio",
      yaratilgan: new Date().toISOString(),
      kiyimTuri: store.garmentType,
      mato: { nom: store.fabricColorName, hex: store.fabricColorHex },
      razmerlar: store.sizes,
      bo_laklar: store.pieces.map((p) => ({
        id: p.id, nom: p.label, yopiq: p.closed,
        x: p.ox, y: p.oy, aylantirish: p.rotation,
        chokPaylayi: p.seamAllowance, ipYonalishi: p.grainAngle,
        korinadi: !p.hidden,
        nuqtalar: p.anchors.map((a) => ({
          x: Math.round(a.x), y: Math.round(a.y),
          cpIn: a.cpIn, cpOut: a.cpOut, notch: a.notch ?? false,
        })),
      })),
      chiziqlar: store.strokes,
      hisob: store.calcResult,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `atelier-loyiha-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    ui.toast("JSON eksport", "Loyiha fayli yuklab olindi", "ok");
  };

  /** Sahna holatini tozalash */
  const sahnaTozala = () => {
    if (!window.confirm("Sahna tozalanadi. Davom etasizmi?")) return;
    try { localStorage.removeItem("atelier-os-sahna"); } catch { /* noop */ }
    store.resetProject();
    setOlchov(null);
    olchovRef.current = { boshi: null, oxiri: null };
    setMarquee(null);
    setSnapChiziqlar({});
    ui.toast("Sahna tozalandi", "Yangi loyiha boshlandi", "info");
  };

  /* ── Saqlash: nom modal orqali ──
     «ko'rish» rejimida saqlash bloklanadi — foydalanuvchi avval
     nusxa yaratishi kerak (aks holda boshqaning loyihasi o'zgarardi). */
  const [galereyaOchiq, setGalereyaOchiq] = useState(false);
  /* Model Lab — 3D ni to'liq ekranda ko'rish */
  const [labOchiq, setLabOchiq] = useState(false);
  const [saqlaOchiq, setSaqlaOchiq] = useState(false);
  const [saqlaNom, setSaqlaNom] = useState("");

  const saqla = () => {
    if (rejim === "korish") {
      ui.toast(
        "Faqat ko'rish rejimi",
        "Tahrirlash uchun Loyihalar bo'limida «Nusxalash» ni bosing",
        "warn"
      );
      return;
    }
    if (!total) {
      ui.toast("Razmer tanlanmagan", "Kamida bitta razmer kiriting", "warn");
      return;
    }
    setSaqlaNom(loyihaNomi ?? `${GARMENTS[store.garmentType].labelUz} · ${generateProjectCode()}`);
    setSaqlaOchiq(true);
  };

  const saqlashniTasdiqla = () => {
    const nom = saqlaNom.trim();
    if (!nom) {
      ui.toast("Nom kiriting", "Loyiha nomi bo'sh bo'lmasin", "warn");
      return;
    }
    loyihaSaqlash?.(nom);
    setSaqlaOchiq(false);
  };


  /* ── Import: bo'laklarni sahnaga qo'shish (DXF/SVG/JSON) ── */
  const importQabul = useCallback((yangiBolaklar: PatternPiece[]) => {
    if (!yangiBolaklar.length) return;
    store.setPieces([...store.pieces, ...yangiBolaklar]); store.belgilaChizilgan();
    if (yangiBolaklar[0]) store.selectPiece(yangiBolaklar[0].id);
    ui.toast(
      "Import yakunlandi",
      `${yangiBolaklar.length} ta kontur artboardga qo'shildi`,
      "ok"
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, ui]);

  /* ═══════════ MENYULAR ═══════════ */
  const MENYULAR: { nom: string; bandlar: MenyuBand[] }[] = [
    {
      nom: "Fayl",
      bandlar: [
        { nom: "Yangi loyiha", belgi: "⌘N", amal: () => { store.resetProject(); ui.toast("Yangi loyiha", "Sahna tozalandi", "info"); } },
        { nom: "Loyihani saqlash", belgi: "⌘S", amal: saqla },
        { ajratgich: true },
        { nom: "Fayl import qilish…", belgi: "⌘O", amal: () => setImportOchiq(true) },
        { ajratgich: true },
        { nom: "Eksport… (SVG · PDF · EPS · AI · PSD)", belgi: "⇧⌘E", amal: () => setEksportOchiq(true) },
        { nom: "PNG eksport", amal: eksportPNG },
        { nom: "SVG eksport", belgi: "⌘E", amal: eksportSVG },
        { nom: "JSON loyiha", belgi: "⌘J", amal: eksportJSON },
        { ajratgich: true },
        { nom: "Zavodga yuborish…", belgi: "⇧⌘F", amal: () => setZavodOchiq(true) },
      ],
    },
    {
      nom: "Tahrir",
      bandlar: [
        { nom: "Orqaga", belgi: "⌘Z", amal: orqaga, ochiq: historyLen.undo > 0 },
        { nom: "Oldinga", belgi: "⇧⌘Z", amal: oldinga, ochiq: historyLen.redo > 0 },
        { ajratgich: true },
        { nom: "Nusxa olish", belgi: "⌘D", amal: nusxaOl, ochiq: !!sp },
        { nom: "O'chirish", belgi: "Del", amal: obyektOchir, ochiq: !!sp },
      ],
    },
    {
      nom: "Obyekt",
      bandlar: [
        { nom: "Konturni yopish", belgi: "⌘↵", amal: () => { if (sp) store.closePiece(sp.id); }, ochiq: !!sp },
        { nom: "Gorizontal akslantirish", belgi: "⇧⌘H", amal: akslantir, ochiq: !!sp },
        { ajratgich: true },
        { nom: "Oldinga surish", belgi: "⌘]", amal: () => tartib(1), ochiq: !!sp },
        { nom: "Orqaga surish", belgi: "⌘[", amal: () => tartib(-1), ochiq: !!sp },
      ],
    },
    {
      nom: "Ko'rinish",
      bandlar: [
        { nom: "100% ga qaytish", belgi: "⌘0", amal: () => { setZoom(1); setPan({ x: 0, y: 0 }); } },
        { nom: "Markazga qaytarish", amal: () => setPan({ x: 0, y: 0 }) },
        { nom: "Kattalashtirish", belgi: "⌘+", amal: () => setZoom((z) => Math.min(3, Math.round((z + 0.1) * 10) / 10)) },
        { nom: "Kichraytirish", belgi: "⌘−", amal: () => setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 10) / 10)) },
        { ajratgich: true },
        { nom: "Chok paylayi", belgi: "⇧⌘S", amal: store.toggleSeam },
        { nom: "Ip yo'nalishi", belgi: "⇧⌘G", amal: store.toggleGrain },
        { nom: "Setka", belgi: "⇧⌘K", amal: store.toggleGrid },
      ],
    },
    {
      nom: "Oyna",
      bandlar: [
        { nom: "Qatlamlar", belgi: "F7", amal: () => setDocker("layers") },
        { nom: "Xususiyatlar", amal: () => setDocker("props") },
        { nom: "Rang paneli", belgi: "F6", amal: () => setDocker("color") },
        { nom: "Hisob-kitob", amal: () => setDocker("calc") },
        { nom: "Tarix", amal: () => setDocker("history") },
      ],
    },
    {
      nom: "Yordam",
      bandlar: [
        { nom: "Klaviatura yorliqlari", belgi: "?", amal: () => setYorliqlarOchiq(true) },
        { nom: "ATELIER.OS haqida", amal: () => ui.toast("ATELIER.OS", "AI Studio v2 · professional CAD", "info") },
      ],
    },
  ];

  const TOOL_GURUHLARI: ToolId[][] = [
    ["pointer", "pen", "curve"],
    ["rect", "ellipse"],
    ["draw", "notch", "measure"],
    ["eraser"],
  ];

  const DOCKERLAR: { id: DockerId; nom: string; ikon: string }[] = [
    { id: "layers", nom: "Qatlam", ikon: "layers" },
    { id: "props", nom: "Xususiyat", ikon: "settings" },
    { id: "color", nom: "Rang", ikon: "palette" },
    { id: "calc", nom: "Hisob", ikon: "chart" },
    { id: "check", nom: "Tekshiruv", ikon: "check" },
    { id: "grade", nom: "Gradatsiya", ikon: "layers" },
    { id: "history", nom: "Tarix", ikon: "clock" },
  ];

  const joriyTool = TOOLS.find((t) => t.id === tool);
  const tanlanganlar = store.pieces.filter((x) => !x.hidden).length;

  return (
    <>
    <div className="flex h-[calc(100vh-116px)] min-h-[600px] flex-col overflow-hidden rounded-xl border border-cad-line bg-cad-bg text-cad-text shadow-[0_24px_64px_-24px_rgba(20,22,26,0.5)]">

      {/* ══════════════ REJIM BANNERI ══════════════
          Foydalanuvchi qaysi rejimda ekanini doim biladi:
          «ko'rish» da saqlash bloklangan, «tahrirlash» da ruxsat etilgan. */}
      {rejim !== "yangi" && (
        <div
          className={`flex h-8 shrink-0 items-center gap-2 border-b px-3 text-[10px] ${
            rejim === "korish"
              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          <Icon name={rejim === "korish" ? "eye" : "edit"} className="h-3 w-3 shrink-0" />
          <span className="font-semibold">
            {rejim === "korish" ? "Faqat ko'rish" : "Tahrirlash"}
          </span>
          <span className="truncate opacity-75">{loyihaNomi}</span>
          {rejim === "korish" && (
            <span className="ml-auto shrink-0 opacity-75">
              Saqlash uchun nusxa yarating
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {loyihalarOchish && (
              <button
                onClick={loyihalarOchish}
                className="smooth rounded px-1.5 py-0.5 text-[9.5px] font-semibold underline-offset-2 hover:underline"
              >
                Loyihalar
              </button>
            )}
            {yangiLoyiha && (
              <button
                onClick={yangiLoyiha}
                className="smooth rounded bg-black/20 px-1.5 py-0.5 text-[9.5px] font-semibold hover:bg-black/30"
              >
                + Yangi
              </button>
            )}
          </div>
        </div>
      )}

      {/* ══════════════ MENUBAR ══════════════ */}
      <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-cad-line bg-cad-surface px-2">
        <div className="flex shrink-0 items-center gap-1.5 pr-2">
          <Logo size={17} />
          <span className="text-[10.5px] font-bold tracking-tight text-white">
            ATELIER<span className="text-accent-bright">.OS</span>
          </span>
          <span className="idx rounded bg-accent-bright/15 px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-[0.12em] text-accent-bright">
            Studio
          </span>
        </div>
        <div className="mx-1 h-4 w-px bg-neutral-800" />
        {MENYULAR.map((m) => (
          <Menyu key={m.nom} nom={m.nom} bandlar={m.bandlar} />
        ))}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span className="idx hidden text-[9px] text-cad-mute lg:block">
            {GARMENTS[store.garmentType].labelUz} · {CW}×{CH} mm
          </span>
          <button
            onClick={saqla}
            className="smooth flex items-center gap-1.5 rounded-md bg-accent-bright px-2.5 py-1 text-[10.5px] font-semibold text-cad-deep hover:bg-accent-bright/85"
          >
            <Icon name="save" className="h-3 w-3" />
            Saqlash
          </button>
        </div>
      </div>

      {/* ══════════════ CONTROL BAR ══════════════ */}
      <div className="flex h-10 shrink-0 items-center gap-2 overflow-x-auto border-b border-cad-line bg-cad-panel px-2.5">
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="flex h-5 w-5 items-center justify-center rounded bg-accent-bright/15 text-accent-bright">
            <Icon name={tool === "pointer" ? "arrow" : tool === "measure" ? "ruler" : "pencil"} className="h-3 w-3" />
          </span>
          <span className="text-[10.5px] font-semibold text-cad-text">{joriyTool?.label}</span>
        </div>
        {tool === "draw" && (
          <>
            <div className="flex shrink-0 items-center gap-1">
              {DRAW_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setDrawColor(c)}
                  title={c}
                  aria-label={`Rang ${c}`}
                  className={`h-4 w-4 rounded-full border smooth ${
                    drawColor === c ? "border-white scale-110" : "border-cad-line-2 hover:border-neutral-500"
                  }`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="idx text-[8px] text-cad-mute">QALINLIK</span>
              <input type="range" min={1} max={40} value={drawSize}
                onChange={(e) => setDrawSize(+e.target.value)}
                className="h-1 w-16 cursor-pointer" />
              <span className="idx w-5 text-right text-[9.5px] font-semibold text-accent-bright tnum">{drawSize}</span>
            </div>
            <div className="h-5 w-px shrink-0 bg-neutral-800" />
          </>
        )}

        {sp ? (
          <>
            <Raqam label="X" value={sp.ox} onChange={(v) => joyOzgartir("x", v)} />
            <Raqam label="Y" value={sp.oy} onChange={(v) => joyOzgartir("y", v)} />
            <div className="h-5 w-px shrink-0 bg-neutral-800" />
            <Raqam label="W" value={Math.round(bbox(sp).w)} onChange={(v) => olchamOzgartir("w", v)} min={10} />
            <Raqam label="H" value={Math.round(bbox(sp).h)} onChange={(v) => olchamOzgartir("h", v)} min={10} />
            <div className="h-5 w-px shrink-0 bg-neutral-800" />
            <Raqam label="↻" value={sp.rotation} onChange={(v) => store.updatePiece(sp.id, { rotation: v })} min={-180} max={180} />
            <div className="ml-1 flex items-center gap-0.5">
              <button onClick={() => tartib(1)} title="Oldinga surish"
                className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
                <Icon name="arrowUp" className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => tartib(-1)} title="Orqaga surish"
                className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
                <Icon name="chevronDown" className="h-3.5 w-3.5" />
              </button>
              <button onClick={akslantir} title="Gorizontal akslantirish"
                className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
                <Icon name="flip" className="h-3.5 w-3.5" />
              </button>
              <button onClick={nusxaOl} title="Nusxa olish"
                className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
                <Icon name="copy" className="h-3.5 w-3.5" />
              </button>
              <button onClick={obyektOchir} title="O'chirish"
                className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-red-500/15 hover:text-red-400">
                <Icon name="trash" className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        ) : (
          <span className="shrink-0 text-[10.5px] text-cad-mute">
            Obyekt tanlanmagan — chap maydonda bo'lakka bosing
          </span>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {/* Kontur / to'ldirish */}
          <div className="relative flex h-7 w-9 items-center justify-center" title={store.fabricColorName}>
            <span className="absolute left-0 top-0 h-4 w-4 rounded-sm border border-neutral-600" style={{ background: store.fabricColorHex }} />
            <span className="absolute bottom-0 right-0 h-4 w-4 rounded-sm border-2 border-[#191c22] outline outline-1 outline-cad-line-2" style={{ background: "transparent" }} />
          </div>
          <div className="h-5 w-px bg-neutral-800" />
          {/* Ko'rsatish togglelari */}
          {[
            { nom: "SA", on: store.showSeamAllowance, fn: store.toggleSeam },
            { nom: "Ip", on: store.showGrainlines, fn: store.toggleGrain },
            { nom: "Setka", on: store.showGrid, fn: store.toggleGrid },
          ].map((t) => (
            <button key={t.nom} onClick={t.fn} title={t.nom}
              className={`h-7 rounded px-2 text-[9.5px] font-semibold smooth ${
                t.on ? "bg-cad-active text-accent-bright" : "text-cad-mute hover:bg-neutral-800 hover:text-cad-text"
              }`}>
              {t.nom}
            </button>
          ))}
          <div className="h-5 w-px bg-neutral-800" />
          {/* Zoom */}
          <button onClick={() => setZoom((z) => Math.max(0.4, Math.round((z - 0.1) * 10) / 10))} title="Kichraytirish"
            className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
            <Icon name="minus" className="h-3 w-3" />
          </button>
          <button onClick={() => setZoom(1)} title="100%"
            className="idx h-7 min-w-10 rounded px-1 text-[10px] font-semibold text-cad-text smooth hover:bg-neutral-800">
            {Math.round(zoom * 100)}%
          </button>
          <button onClick={() => setZoom((z) => Math.min(3, Math.round((z + 0.1) * 10) / 10))} title="Kattalashtirish"
            className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white">
            <Icon name="plus" className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* ══════════════ ASOSIY MAYDON ══════════════ */}
      <div className="flex flex-1 overflow-hidden">

        {/* ───────── TOOLBOX ───────── */}
        <div className="flex w-[52px] shrink-0 flex-col items-center gap-1 border-r border-cad-line bg-cad-panel py-2.5">
          {TOOL_GURUHLARI.map((guruh, gi) => (
            <div key={gi} className="flex flex-col items-center gap-0.5">
              {guruh.map((id) => {
                const t = TOOLS.find((x) => x.id === id);
                if (!t) return null;
                const faol = tool === id;
                return (
                  <button
                    key={id}
                    onClick={() => asbobTanla(id)}
                    title={`${t.label} (${t.key})`}
                    className={`group relative flex h-9 w-9 items-center justify-center rounded-lg smooth ${
                      faol
                        ? "bg-accent-bright text-cad-deep shadow-[0_2px_12px_rgba(110,208,224,0.45)]"
                        : "text-cad-mute hover:bg-cad-hover hover:text-white"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor"
                      strokeWidth={faol ? 2.1 : 1.75} strokeLinecap="round" strokeLinejoin="round">
                      <path d={t.d} />
                    </svg>
                    <span className="pointer-events-none absolute left-[46px] z-50 hidden whitespace-nowrap rounded-md border border-cad-line-2 bg-cad-raised px-2.5 py-1.5 text-[10px] font-medium text-cad-text shadow-2xl group-hover:block">
                      {t.label} <span className="text-cad-mute">{t.key}</span>
                    </span>
                  </button>
                );
              })}
              {gi < TOOL_GURUHLARI.length - 1 && <div className="my-1 h-px w-6 bg-neutral-800" />}
            </div>
          ))}

          <div className="mt-auto flex flex-col items-center gap-1.5">
            <div className="h-px w-6 bg-neutral-800" />
            <button onClick={orqaga} disabled={historyLen.undo === 0} title="Orqaga (⌘Z)"
              className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-cad-hover hover:text-white disabled:opacity-25">
              <Icon name="undo" className="h-3.5 w-3.5" />
            </button>
            <button onClick={oldinga} disabled={historyLen.redo === 0} title="Oldinga (⇧⌘Z)"
              className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-cad-hover hover:text-white disabled:opacity-25">
              <Icon name="redo" className="h-3.5 w-3.5" />
            </button>
            <div className="h-px w-6 bg-neutral-800" />
            <button onClick={eksportPNG} title="PNG eksport"
              className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-cad-hover hover:text-white">
              <Icon name="download" className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setImportOchiq(true)} title="Fayl import — DXF · SVG · JSON (⌘O)"
              className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-cad-hover hover:text-white">
              <Icon name="upload" className="h-3.5 w-3.5" />
            </button>
            <button onClick={() => setEksportOchiq(true)} title="Eksport — SVG/PDF/EPS/AI/PSD (⇧⌘E)"
              className="flex h-7 w-7 items-center justify-center rounded text-cad-mute smooth hover:bg-cad-hover hover:text-white">
              <Icon name="share" className="h-3.5 w-3.5" />
            </button>

            {/* Zavodga yuborish — asosiy harakat, shuning uchun ajralib turadi.
                Ataylab «share» dan keyin turadi: avval rasm, keyin ishlab
                chiqarish. */}
            <button onClick={() => setZavodOchiq(true)}
              title="Zavodga yuborish — DXF (ASTM D6673) + meta + hisobot"
              className="smooth flex h-7 items-center gap-1.5 rounded-full bg-accent-bright px-2.5 text-[9.5px] font-bold text-cad-deep hover:bg-[#84dbe8]">
              <Icon name="scissors" className="h-3.5 w-3.5" />
              Zavod
            </button>
          </div>
        </div>

        {/* ───────── CANVAS ───────── */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">

          {/* Yuqori chizg'ich — artboard eni bo'yicha */}
          <div className="relative h-5 shrink-0 overflow-hidden border-b border-cad-line bg-cad-panel">
            <div className="absolute inset-y-0 left-6 right-6">
              {Array.from({ length: 19 }, (_, i) => i * 100).map((v) => (
                <div key={v} className="absolute bottom-0 top-0" style={{ left: `${(v / CW) * 100}%` }}>
                  <span className="absolute bottom-0 h-2 w-px bg-cad-line-2" />
                  <span className="idx absolute left-1 top-0.5 text-[8px] text-cad-faint">{v > 0 ? v : ""}</span>
                </div>
              ))}
            </div>
            <span className="idx absolute right-1.5 top-0.5 text-[8px] text-cad-faint">mm</span>
          </div>

          <div className="flex flex-1 overflow-hidden">
            {/* Chap chizg'ich */}
            <div className="relative w-5 shrink-0 overflow-hidden border-r border-cad-line bg-cad-panel">
              <div className="absolute inset-x-0 top-6 bottom-6">
                {Array.from({ length: 12 }, (_, i) => i * 100).map((v) => (
                  <div key={v} className="absolute left-0 right-0" style={{ top: `${(v / CH) * 100}%` }}>
                    <span className="absolute right-0 top-0 h-px w-2 bg-cad-line-2" />
                    <span className="idx absolute left-0.5 top-1 text-[8px] text-cad-faint [writing-mode:vertical-rl]">
                      {v > 0 ? v : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Canvas — markazlashtirilgan artboard */}
            {/* ── 3D ASOSIY SAHNA ──
                «3D ko'rinishga keltirish» bosilganda 2D chizma o'rnini
                shu egallaydi: katta, to'liq balandlikdagi 3D ko'rinish.
                Kichik panelda manekenni ko'rish noqulay edi. */}
            {store.korinishRejimi === "3d" && (
              <div className="relative flex-1 overflow-hidden bg-gradient-to-b from-[#1a1f28] via-cad-panel to-cad-deep">
                <Scene3D
                  canvas={sharedCanvas!}
                  garment={store.garmentType}
                  color={store.fabricColorHex}
                  preset={preset}
                  sahnaKalit={sahnaKaliti}
                  pieces={store.pieces}
                  ozChizgan={store.ozChizgan}
                  manekenKorinadi={store.manekenKorinadi}
                />

                {/* Yuqori chap: 2D ga qaytish */}
                <button
                  onClick={() => store.ikkiOlchamgaOt()}
                  className="smooth absolute left-3 top-3 z-30 flex items-center gap-1.5 rounded-md border border-cad-line-2/60 bg-black/70 px-2.5 py-1.5 backdrop-blur hover:bg-black/90"
                  title="2D chizmaga qaytish"
                >
                  <Icon name="pencil" className="h-3 w-3 text-cad-text" />
                  <span className="idx text-[9px] font-bold uppercase tracking-[0.08em] text-cad-text">
                    2D chizma
                  </span>
                </button>

                {/* Yuqori o'ng: maneken bilan / manikensiz (ikonka) */}
                <button
                  onClick={() => store.manekenAlmashtir()}
                  className={`smooth absolute right-3 top-3 z-30 flex h-8 w-8 items-center justify-center rounded-md border backdrop-blur ${
                    store.manekenKorinadi
                      ? "border-accent-bright/60 bg-accent-bright/20 text-accent-bright"
                      : "border-cad-line-2/60 bg-black/70 text-cad-faint"
                  }`}
                  title={store.manekenKorinadi ? "Manekenni yashirish" : "Manekenni ko'rsatish"}
                  aria-label={store.manekenKorinadi ? "Manekenni yashirish" : "Manekenni ko'rsatish"}
                  aria-pressed={store.manekenKorinadi}
                >
                  <Icon name="users" className="h-4 w-4" />
                </button>

                {/* Pastda: ko'rinish presetlari */}
                <div className="absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-md border border-cad-line-2/60 bg-black/70 p-0.5 backdrop-blur">
                  {[
                    { nom: "Old", y: 0, x: 0.05 },
                    { nom: "Yon", y: Math.PI / 2, x: 0.05 },
                    { nom: "Orqa", y: Math.PI, x: 0.05 },
                    { nom: "Aylanish", y: -0.5, x: 0.1 },
                  ].map((k) => (
                    <button
                      key={k.nom}
                      onClick={() => korinishTanla(k.nom, k.y, k.x)}
                      className="idx h-6 rounded px-2 text-[9px] font-semibold text-cad-text smooth hover:bg-white/10"
                    >
                      {k.nom}
                    </button>
                  ))}
                </div>

                {/* Animatsiya — model yaratilmoqda */}
                {store.modelYaratilmoqda && (
                  <ModelYaratish
                    nom={GARMENTS[store.garmentType]?.labelUz}
                    tugadi={() => store.modelTayyor()}
                  />
                )}
              </div>
            )}

            <div className={`relative flex-1 overflow-hidden bg-cad-bg ${store.korinishRejimi === "3d" ? "hidden" : ""} ${
              tolikEkran ? "fixed inset-0 z-[70]" : ""
            }`}>
              {/* ── UMUMIY CHIZMA (andoza) ──
                  Barcha bo'laklar bitta varaqda: chok payi, ip yo'nalishi
                  va mm o'lchamlari bilan. Tahrirlash uchun «Bo'laklar»
                  ko'rinishiga qaytiladi. */}
              {chizmaKorinishi === "umumiy" && (
                <div className="absolute inset-0 z-20">
                  <UmumiyChizma
                    pieces={store.pieces}
                    garment={store.garmentType}
                    rang={store.fabricColorHex}
                  />
                </div>
              )}
              {/* ── 2D SARLAVHA ──
                  Foydalanuvchi avval chizmani ko'radi, tayyor bo'lgach
                  «3D ko'rinishga keltirish» tugmasini bosadi. */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-3 py-2">
                <div className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-cad-line-2/60 bg-black/70 px-2 py-1 backdrop-blur">
                  <Icon name="pencil" className="h-2.5 w-2.5 text-cad-text" />
                  <span className="idx text-[8px] font-bold uppercase tracking-[0.12em] text-cad-text">
                    2D chizma
                  </span>
                  <span className="idx text-[8px] text-cad-faint">
                    {store.pieces.length} bo'lak
                  </span>
                </div>

                {/* Umumiy chizma — barcha bo'laklar bitta varaqda (andoza) */}
                <div className="pointer-events-auto flex items-center gap-0.5 rounded-md border border-cad-line-2/60 bg-black/70 p-0.5 backdrop-blur">
                  {[
                    { id: "bolaklar" as const, nom: "Bo'laklar", belgi: "layers" },
                    { id: "umumiy" as const, nom: "Umumiy chizma", belgi: "grid" },
                  ].map((k) => (
                    <button
                      key={k.id}
                      onClick={() => setChizmaKorinishi(k.id)}
                      className={`smooth flex items-center gap-1 rounded px-1.5 py-0.5 ${
                        chizmaKorinishi === k.id
                          ? "bg-accent-bright/20 text-accent-bright"
                          : "text-cad-faint hover:text-cad-text"
                      }`}
                      title={k.nom}
                    >
                      <Icon name={k.belgi} className="h-2.5 w-2.5" />
                      <span className="idx text-[8px] font-bold uppercase tracking-[0.08em]">{k.nom}</span>
                    </button>
                  ))}
                </div>

                {/* To'liq ekran — planshet/telefonda 2D maydonni kattalashtirish */}
                <button
                  onClick={() => setTolikEkran((v) => !v)}
                  className="pointer-events-auto smooth flex h-6 w-6 items-center justify-center rounded-md border border-cad-line-2/60 bg-black/70 text-cad-mute backdrop-blur hover:text-cad-text"
                  title={tolikEkran ? "To'liq ekrandan chiqish" : "To'liq ekran"}
                >
                  <Icon name={tolikEkran ? "close" : "grid"} className="h-2.5 w-2.5" />
                </button>

                <button
                  onClick={() => { store.uchOlchamgaOt(); }}
                  className="pointer-events-auto smooth flex items-center gap-1.5 rounded-md border border-accent-bright/50 bg-accent-bright/15 px-2.5 py-1 text-accent-bright hover:bg-accent-bright/25"
                  title="Chizmani 3D modelga aylantirish"
                >
                  <Icon name="box" className="h-3 w-3" />
                  <span className="idx text-[9px] font-bold uppercase tracking-[0.08em]">
                    3D ko&apos;rinishga keltirish
                  </span>
                </button>
              </div>

              <div className="absolute inset-0 flex items-center justify-center p-5">
                <div
                  className="relative overflow-hidden rounded-sm shadow-[0_28px_72px_-20px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.07)]"
                  style={{
                    aspectRatio: `${CW} / ${CH}`,
                    width: "100%",
                    maxHeight: "100%",
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: "center center",
                    transition: spaceBasilgan ? "none" : "transform 0.15s ease-out",
                  }}
                >
                  <canvas
                    ref={cvRef}
                    width={CW * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)}
                    height={CH * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)}
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerLeave={onUp}
                    onDoubleClick={onDblClick}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      const rect = cvRef.current!.getBoundingClientRect();
                      const x = e.clientX - rect.left;
                      const y = e.clientY - rect.top;
                      setKontekst({ x, y });
                    }}
                    className="block h-full w-full touch-none select-none"
                    style={{ cursor: spaceBasilgan ? "grab" : tool === "pointer" ? "default" : "crosshair" }}
                  />
                </div>
              </div>

              {/* Bo'sh sahna ko'rsatmasi */}
              {store.pieces.length === 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="max-w-xs rounded-xl border border-dashed border-cad-line-2/60 bg-cad-panel/80 px-5 py-4 text-center backdrop-blur">
                    <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
                      <Icon name="pencil" className="h-4 w-4" />
                    </div>
                    <div className="mt-2 text-[12px] font-semibold text-cad-text">Sahna bo'sh</div>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-cad-mute">
                      <kbd className="idx rounded bg-cad-raised px-1 text-[9px] text-cad-text">P</kbd> qalam bilan
                      nuqta qo'ying yoki <kbd className="idx rounded bg-cad-raised px-1 text-[9px] text-cad-text">R</kbd> bilan
                      shakl qo'shing.
                    </p>
                  </div>
                </div>
              )}

              {/* Artboard nomi — yuqori chap, maydon tashqarisida */}
              <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                <span className="idx rounded-sm border border-cad-line bg-cad-panel/95 px-2 py-0.5 text-[9px] font-semibold text-cad-text backdrop-blur">
                  ATELIER-01 · {GARMENTS[store.garmentType].labelUz}
                </span>
                {sp && (
                  <span className="idx rounded-sm border border-accent-bright/30 bg-accent-bright/10 px-2 py-0.5 text-[9px] font-semibold text-accent-bright backdrop-blur">
                    {sp.label}
                  </span>
                )}
              </div>

              {/* Kontekst menyu */}
              {kontekst && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setKontekst(null)} onContextMenu={(e) => { e.preventDefault(); setKontekst(null); }} />
                  <div
                    className="absolute z-50 w-48 overflow-hidden rounded-lg border border-cad-line-2 bg-cad-raised py-1 shadow-2xl"
                    style={{ left: Math.min(kontekst.x, 160), top: Math.min(kontekst.y, 200) }}
                  >
                    {[
                      { nom: "Nusxa olish", belgi: "⌘D", amal: () => sp && nusxaOl(), ochiq: !!sp },
                      { nom: "O'chirish", belgi: "Del", amal: () => sp && obyektOchir(), ochiq: !!sp },
                      { ajratgich: true },
                      { nom: "Konturni yopish", belgi: "⌘↵", amal: () => sp && store.closePiece(sp.id), ochiq: !!sp && !sp.closed },
                      { nom: "Akslantirish", belgi: "⇧⌘H", amal: () => sp && akslantir(), ochiq: !!sp },
                      { ajratgich: true },
                      { nom: "Oldinga surish", amal: () => sp && tartib(1), ochiq: !!sp },
                      { nom: "Orqaga surish", amal: () => sp && tartib(-1), ochiq: !!sp },
                    ].map((band, i) =>
                      "ajratgich" in band && band.ajratgich ? (
                        <div key={i} className="my-1 h-px bg-cad-line" />
                      ) : (
                        <button
                          key={i}
                          onClick={() => { band.amal?.(); setKontekst(null); }}
                          disabled={band.ochiq === false}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[10.5px] text-cad-text smooth hover:bg-cad-hover disabled:pointer-events-none disabled:opacity-30"
                        >
                          <span className="flex-1">{band.nom}</span>
                          {band.belgi && <span className="idx text-[8.5px] text-cad-faint">{band.belgi}</span>}
                        </button>
                      )
                    )}
                  </div>
                </>
              )}

              {/* O'lchov natijasi — o'ng past */}
              {olchov && (
                <div className="pointer-events-none absolute bottom-3 right-3">
                  <span className="idx flex items-center gap-1.5 rounded-sm bg-accent-bright px-2 py-1 text-[9.5px] font-bold text-cad-deep">
                    <Icon name="ruler" className="h-2.5 w-2.5" />
                    {olchov.masofa.toFixed(0)} mm · {olchov.burchak.toFixed(1)}°
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Canvas status satri — maslahatlar shu yerda, maydonda emas */}
          <div className="flex h-7 shrink-0 items-center justify-between gap-3 border-t border-cad-line bg-cad-panel px-3">
            <span className="idx truncate text-[9px] text-cad-faint">
              {spaceBasilgan ? "Pan rejimi — sahifani torting"
                : tool === "pointer" ? "Torting · tutqichlar bilan o'lcham · strelkalar nudge"
                : tool === "pen" ? "Bosing — nuqta · Ikki marta — kontur yopish"
                : tool === "curve" ? "Bosing — egri nuqta"
                : tool === "draw" ? "Erkin chizing — 3D matoda ko'rinadi"
                : tool === "notch" ? "Nuqtaga bosing — tikuv nishoni"
                : tool === "rect" ? "Bosing — to'rtburchak qo'shiladi"
                : tool === "ellipse" ? "Bosing — ellips qo'shiladi"
                : tool === "measure" ? "Ikki nuqtani bosing — masofa o'lchanadi"
                : "Chiziq yaqinidan bosing — o'chiriladi"}
            </span>
            <span className="idx hidden shrink-0 text-[8.5px] text-cad-faint sm:inline">
              Space · pan
            </span>
          </div>
        </div>

        {/* ───────── DOCKERS ───────── */}
        <aside className={`flex shrink-0 flex-col border-l border-cad-line bg-cad-panel smooth ${
          docker === "layers" || docker === "props" ? "w-[320px]" : docker === "check" || docker === "grade" ? "w-[310px]" : "w-[300px]"
        }`}>

          {/* 3D ko'rinish — Model Lab ga kattalashtirish mumkin */}
          <div className="relative h-[200px] shrink-0 overflow-hidden border-b border-cad-line bg-gradient-to-b from-[#1e232c] via-cad-panel to-cad-deep">
            {/* «Model yaratilmoqda» — 2D dan o'tilganda 5–7 s animatsiya.
                Sahna bo'sh qolmaydi va 120 000 uchburchakli GLB
                yuklanayotganda foydalanuvchi nima bo'layotganini ko'radi. */}
            {/* Kichik panel FAQAT 2D rejimida.
                Bir `sharedCanvas` ni ikki `Scene3D` birga ishlatsa,
                ikkalasi ham WebGL kontekstini o'zgartirib sahna buziladi. */}
            {sharedCanvas && store.korinishRejimi === "2d" && (
              <Scene3D
                canvas={sharedCanvas}
                garment={store.garmentType}
                color={store.fabricColorHex}
                preset={preset}
                sahnaKalit={sahnaKaliti}
                pieces={store.pieces}
                ozChizgan={store.ozChizgan}
                manekenKorinadi={store.manekenKorinadi}
              />
            )}

            {/* Kattalashtirish — butun panelni bosish yetarli */}
            <button
              onClick={() => setLabOchiq(true)}
              className="absolute inset-0 z-10 cursor-zoom-in"
              aria-label="3D Model Lab ni ochish (to'liq ekran)"
              title="Model Lab — to'liq ekran"
            />

            <button
              onClick={() => store.ikkiOlchamgaOt()}
              className="smooth pointer-events-auto absolute left-2 top-2 z-30 flex items-center gap-1.5 rounded-md border border-cad-line-2/60 bg-black/60 px-2 py-1 backdrop-blur hover:bg-black/80"
              title="2D chizmaga qaytish"
            >
              <Icon name="pencil" className="h-2.5 w-2.5 text-cad-text" />
              <span className="idx text-[8px] font-bold uppercase tracking-[0.12em] text-cad-text">2D</span>
            </button>

            {/* Maneken bilan / manikensiz — ikonka + yozuv (ko'zga tashlanadi) */}
            <button
              onClick={(e) => { e.stopPropagation(); store.manekenAlmashtir(); }}
              className={`smooth absolute right-2 top-2 z-30 flex items-center gap-1 rounded-md border px-2 py-1 backdrop-blur ${
                store.manekenKorinadi
                  ? "border-accent-bright/60 bg-accent-bright/20 text-accent-bright"
                  : "border-cad-line-2/60 bg-black/60 text-cad-faint"
              }`}
              title={store.manekenKorinadi ? "Manekenni yashirish (faqat kiyim)" : "Manekenni ko'rsatish"}
              aria-label={store.manekenKorinadi ? "Manekenni yashirish" : "Manekenni ko'rsatish"}
              aria-pressed={store.manekenKorinadi}
            >
              <Icon name="users" className="h-3 w-3" />
              <span className="idx text-[8px] font-bold uppercase tracking-[0.1em]">
                {store.manekenKorinadi ? "Maneken" : "Kiyim"}
              </span>
            </button>

            <div className="absolute bottom-2 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-md border border-cad-line-2/60 bg-black/60 p-0.5 backdrop-blur">
              {[
                { nom: "Old", y: 0, x: 0.05 },
                { nom: "Yon", y: Math.PI / 2, x: 0.05 },
                { nom: "Orqa", y: Math.PI, x: 0.05 },
                { nom: "Aylanish", y: -0.5, x: 0.1 },
              ].map((k) => (
                <button
                  key={k.nom}
                  onClick={() => korinishTanla(k.nom, k.y, k.x)}
                  className={`idx h-6 rounded px-2 text-[8.5px] font-semibold smooth ${
                    preset?.nom === k.nom
                      ? "bg-accent-bright text-cad-deep"
                      : "text-cad-mute hover:bg-cad-hover hover:text-cad-text"
                  }`}
                >
                  {k.nom}
                </button>
              ))}
            </div>
          </div>

          {/* Docker tablari */}
          <div className="flex shrink-0 border-b border-cad-line">
            {DOCKERLAR.map((d) => {
              const on = docker === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setDocker(d.id)}
                  title={d.nom}
                  className={`relative flex flex-1 flex-col items-center gap-1 py-2.5 smooth ${
                    on ? "text-accent-bright" : "text-cad-faint hover:bg-cad-surface hover:text-cad-text"
                  }`}
                >
                  <Icon name={d.ikon} className="h-3.5 w-3.5" />
                  <span className="idx text-[7.5px] font-semibold uppercase tracking-wider">{d.nom}</span>
                  {on && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-t bg-accent-bright shadow-[0_-2px_8px_rgba(110,208,224,0.5)]" />}
                </button>
              );
            })}
          </div>

          {/* Docker kontenti */}
          <div className="min-h-0 flex-1 overflow-y-auto">

            {/* ── QATLAMLAR ── */}
            {docker === "layers" && (
              <div className="p-2">
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="idx text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                    Obyektlar · {store.pieces.length}
                  </span>
                  <span className="idx text-[8px] text-cad-faint">{tanlanganlar} ko'rinadi</span>
                </div>

                {store.pieces.length === 0 && (
                  <div className="rounded-lg border border-dashed border-cad-line-2/50 px-3 py-6 text-center">
                    <Icon name="layers" className="mx-auto h-5 w-5 text-cad-faint" />
                    <div className="mt-2 text-[10.5px] font-medium text-cad-text">Qatlamlar yo'q</div>
                    <div className="mt-1 text-[9.5px] leading-relaxed text-cad-mute">
                      P — yangi kontur<br />R yoki O — shakl
                    </div>
                  </div>
                )}

                <div className="space-y-0.5">
                  {store.pieces.map((b, i) => {
                    const on = store.selectedPieceId === b.id;
                    return (
                      <div key={b.id}
                        className={`group flex items-center gap-1 rounded-md border px-1.5 py-1 smooth ${
                          on ? "border-accent-bright/50 bg-accent-bright/10" : "border-transparent hover:border-cad-line hover:bg-cad-raised"
                        }`}>
                        <button
                          onClick={() => store.updatePiece(b.id, { hidden: !b.hidden })}
                          title={b.hidden ? "Ko'rsatish" : "Yashirish"}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-cad-mute smooth hover:bg-neutral-800 hover:text-white"
                        >
                          <Icon name="eye" className={`h-3 w-3 ${b.hidden ? "opacity-30" : ""}`} />
                        </button>
                        <button onClick={() => store.selectPiece(b.id)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                          <span className={`h-2 w-2 shrink-0 rounded-sm border ${
                            on ? "border-accent-bright bg-accent-bright" : b.closed ? "border-neutral-600 bg-neutral-400" : "border-cad-line-2 bg-transparent"
                          }`} />
                          <span className={`idx truncate text-[10px] font-semibold ${
                            on ? "text-white" : b.hidden ? "text-cad-faint line-through" : "text-cad-text"
                          }`}>
                            {b.label}
                          </span>
                        </button>
                        <span className="idx shrink-0 text-[7.5px] text-cad-faint tnum">
                          {Math.round(bbox(b).w)}×{Math.round(bbox(b).h)}
                        </span>
                        <span className="idx w-3 shrink-0 text-right text-[7.5px] text-cad-faint tnum">{i + 1}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1 border-t border-cad-line pt-2">
                  <button onClick={() => tartib(1)} disabled={!sp} title="Oldinga"
                    className="flex h-7 items-center justify-center rounded border border-cad-line text-cad-mute smooth hover:bg-neutral-800 hover:text-white disabled:opacity-25">
                    <Icon name="arrowUp" className="h-3 w-3" />
                  </button>
                  <button onClick={() => tartib(-1)} disabled={!sp} title="Orqaga"
                    className="flex h-7 items-center justify-center rounded border border-cad-line text-cad-mute smooth hover:bg-neutral-800 hover:text-white disabled:opacity-25">
                    <Icon name="chevronDown" className="h-3 w-3" />
                  </button>
                  <button onClick={nusxaOl} disabled={!sp} title="Nusxa"
                    className="flex h-7 items-center justify-center rounded border border-cad-line text-cad-mute smooth hover:bg-neutral-800 hover:text-white disabled:opacity-25">
                    <Icon name="copy" className="h-3 w-3" />
                  </button>
                  <button onClick={obyektOchir} disabled={!sp} title="O'chirish"
                    className="flex h-7 items-center justify-center rounded border border-cad-line text-cad-mute smooth hover:bg-red-500/15 hover:text-red-400 disabled:opacity-25">
                    <Icon name="trash" className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}

            {/* ── XUSUSIYATLAR ── */}
            {docker === "props" && (
              <div className="p-2.5">
                {sp ? (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-cad-line bg-cad-raised p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="idx truncate text-[10px] font-bold text-accent-bright">{sp.label}</span>
                        <span className="idx rounded bg-neutral-800 px-1.5 py-0.5 text-[7.5px] font-semibold uppercase text-cad-mute">
                          {sp.closed ? "Yopiq" : "Ochiq"}
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {[
                          { l: "Nuqtalar", v: sp.anchors.length },
                          { l: "Yuza", v: sp.closed ? `${(polygonArea(sp.anchors) / 100).toFixed(0)} sm²` : "—" },
                          { l: "Eni", v: `${Math.round(bbox(sp).w)} mm` },
                          { l: "Bo'yi", v: `${Math.round(bbox(sp).h)} mm` },
                        ].map((x) => (
                          <div key={x.l} className="rounded bg-cad-bg px-2 py-1.5">
                            <div className="text-[7px] font-bold uppercase tracking-wider text-cad-faint">{x.l}</div>
                            <div className="idx mt-0.5 text-[10.5px] font-semibold text-cad-text tnum">{x.v}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">Chok paylayi</div>
                      <div className="flex items-center gap-2">
                        <input type="range" min={0} max={40} value={sp.seamAllowance}
                          onChange={(e) => store.updatePiece(sp.id, { seamAllowance: +e.target.value })}
                          className="h-1 flex-1 cursor-pointer" />
                        <span className="idx w-9 text-right text-[10px] font-semibold text-accent-bright tnum">{sp.seamAllowance}</span>
                      </div>
                    </div>

                    {/* ── ISHLAB CHIQARISH (ASTM D6673) ──
                        Bu maydonlar DXF ga yoziladi: razmer yorlig'i,
                        kesish soni, mato turi. Fabrika bularsiz andozani
                        qabul qilmaydi. */}
                    <div className="rounded-lg border border-cad-line bg-cad-raised p-2.5">
                      <div className="mb-2 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                        Ishlab chiqarish
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="idx w-14 shrink-0 text-[8.5px] text-cad-mute">Razmer</span>
                        <div className="flex flex-1 gap-0.5">
                          {SIZE_KEYS.map((sz) => (
                            <button key={sz}
                              onClick={() => store.updatePiece(sp.id, { size: sz })}
                              className={`smooth h-5 flex-1 rounded text-[7.5px] font-bold ${
                                sp.size === sz
                                  ? "bg-accent-bright text-cad-deep"
                                  : "border border-cad-line text-cad-faint hover:bg-cad-hover hover:text-cad-text"
                              }`}>
                              {sz}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <span className="idx w-14 shrink-0 text-[8.5px] text-cad-mute">Kesish</span>
                        <input type="number" min={1} max={99} value={sp.quantity ?? 1}
                          onChange={(e) => store.updatePiece(sp.id, { quantity: Math.max(1, +e.target.value || 1) })}
                          className="idx h-6 w-12 rounded border border-cad-line bg-cad-bg px-1.5 text-[9.5px] text-cad-text outline-none focus:border-accent-bright/50" />
                        <span className="idx text-[8px] text-cad-faint">dona</span>
                        <div className="ml-auto flex gap-0.5">
                          {([["main", "Asosiy"], ["lining", "Astar"], ["interfacing", "Qotirma"]] as const).map(([k, nom]) => (
                            <button key={k}
                              onClick={() => store.updatePiece(sp.id, { fabric: k })}
                              className={`smooth h-5 rounded px-1.5 text-[7.5px] font-semibold ${
                                (sp.fabric ?? "main") === k
                                  ? "bg-accent-bright/20 text-accent-bright"
                                  : "text-cad-faint hover:bg-cad-hover hover:text-cad-text"
                              }`}>
                              {nom}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">Ip yo'nalishi</div>
                      <div className="flex items-center gap-2">
                        <input type="range" min={0} max={180} value={sp.grainAngle}
                          onChange={(e) => store.updatePiece(sp.id, { grainAngle: +e.target.value })}
                          className="h-1 flex-1 cursor-pointer" />
                        <span className="idx w-9 text-right text-[10px] font-semibold text-accent-bright tnum">{sp.grainAngle}°</span>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">Aylantirish</div>
                      <div className="flex items-center gap-2">
                        <input type="range" min={-180} max={180} value={sp.rotation}
                          onChange={(e) => store.updatePiece(sp.id, { rotation: +e.target.value })}
                          className="h-1 flex-1 cursor-pointer" />
                        <span className="idx w-9 text-right text-[10px] font-semibold text-accent-bright tnum">{sp.rotation}°</span>
                      </div>
                    </div>

                    <button onClick={() => store.closePiece(sp.id)} disabled={sp.closed}
                      className="smooth flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-accent-bright text-[10px] font-semibold text-cad-deep hover:bg-accent-bright/85 disabled:opacity-30">
                      <Icon name="check" className="h-3 w-3" />
                      {sp.closed ? "Kontur yopilgan" : "Konturni yopish"}
                    </button>
                  </div>
                ) : (
                  <div className="px-3 py-10 text-center">
                    <Icon name="settings" className="mx-auto h-5 w-5 text-cad-faint" />
                    <div className="mt-2 text-[10.5px] font-medium text-cad-mute">Obyekt tanlanmagan</div>
                    <div className="mt-1 text-[9.5px] leading-relaxed text-cad-faint">
                      Canvas'da bo'lakni bosing — xususiyatlari shu yerda.
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── RANG ── */}
            {docker === "color" && (
              <div className="p-2.5">
                <div className="flex items-center gap-2.5 rounded-lg border border-cad-line bg-cad-raised p-2">
                  <span className="h-8 w-8 shrink-0 rounded-md border border-cad-line-2" style={{ background: store.fabricColorHex }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[10px] font-semibold text-cad-text">{store.fabricColorName}</div>
                    <div className="idx text-[8.5px] text-cad-mute">{store.fabricColorHex.toUpperCase()}</div>
                  </div>
                  <input
                    type="color"
                    value={store.fabricColorHex}
                    onChange={(e) => store.setFabricColor(e.target.value, "Boshqa")}
                    className="h-6 w-6 shrink-0 cursor-pointer rounded border border-cad-line-2 bg-transparent"
                    title="Boshqa rang"
                  />
                </div>

                <div className="mt-3 space-y-2">
                  {MATO_GURUHLARI.map((g) => (
                    <div key={g.kalit}>
                      <div className="mb-1 text-[7.5px] font-bold uppercase tracking-[0.14em] text-cad-faint">{g.nom}</div>
                      <div className="flex flex-wrap gap-1">
                        {MATO_PALITRASI.filter((r) => r.guruh === g.kalit).map((r) => {
                          const faol = store.fabricColorHex.toLowerCase() === r.hex.toLowerCase();
                          return (
                            <button
                              key={r.hex}
                              onClick={() => store.setFabricColor(r.hex, r.nom)}
                              title={`${r.nomUz} · ${r.hex}`}
                              aria-label={r.nomUz}
                              className={`h-[18px] w-[18px] rounded-[3px] border smooth ${
                                faol ? "border-white scale-110" : "border-cad-line-2 hover:border-neutral-500 hover:scale-105"
                              }`}
                              style={{ background: r.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── HISOB ── */}
            {docker === "calc" && (
              <div className="p-2.5">
                <div className="flex items-center justify-between rounded-lg border border-cad-line bg-cad-raised px-2.5 py-2">
                  <span className={`idx text-[8.5px] font-semibold uppercase tracking-wider ${
                    calcBusy ? "text-cad-mute" : chiqindiNormada ? "text-accent-bright" : "text-[#f0b429]"
                  }`}>
                    {calcBusy ? "hisoblanmoqda…" : chiqindiNormada ? "norma ichida" : "normadan yuqori"}
                  </span>
                  {!calcBusy && <span className="idx text-[9px] text-cad-mute">{maydon.toFixed(0)} sm²</span>}
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {[
                    { l: "Mato", v: calcBusy ? "—" : `${(ml?.meters ?? 0).toFixed(1)}`, u: "m" },
                    { l: "Chiqindi", v: calcBusy ? "—" : `${(ml?.wastePct ?? 0).toFixed(1)}`, u: "%" },
                    { l: "Tannarx", v: calcBusy ? "—" : `${((ml?.perUnit ?? 0) / 1000).toFixed(0)}`, u: "k" },
                  ].map((x) => (
                    <div key={x.l} className="rounded-lg border border-cad-line bg-cad-bg px-2 py-2">
                      <div className="text-[7px] font-bold uppercase tracking-wider text-cad-faint">{x.l}</div>
                      <div className="idx mt-1 flex items-baseline gap-0.5 text-[13px] font-semibold text-neutral-100 tnum">
                        {x.v}<span className="text-[8px] font-normal text-cad-faint">{x.u}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-2 space-y-1 rounded-lg border border-cad-line bg-cad-raised p-2.5">
                  {[
                    { l: "Bo'laklar", v: store.pieces.length },
                    { l: "Nuqtalar", v: store.pieces.reduce((a, p) => a + p.anchors.length, 0) },
                    { l: "Yopiq kontur", v: store.pieces.filter((p) => p.closed).length },
                    { l: "Jami dona", v: total },
                  ].map((x) => (
                    <div key={x.l} className="flex items-center justify-between">
                      <span className="text-[9px] text-cad-mute">{x.l}</span>
                      <span className="idx text-[9.5px] font-semibold text-cad-text tnum">{x.v}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-3">
                  <div className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">Razmer matritsasi</div>
                  <div className="space-y-1.5">
                    {SIZE_KEYS.map((sz) => (
                      <div key={sz} className="flex items-center gap-2">
                        <span className="idx w-6 shrink-0 text-[8.5px] font-semibold text-cad-mute">{sz}</span>
                        <input type="range" min={0} max={300} value={store.sizes[sz] ?? 0}
                          onChange={(e) => store.setSizes({ [sz]: +e.target.value })}
                          className="h-1 flex-1 cursor-pointer"
                          aria-label={`${sz} razmeri`} />
                        <span className="idx w-7 shrink-0 text-right text-[9.5px] font-semibold text-cad-text tnum">
                          {store.sizes[sz] ?? 0}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-2 rounded-lg border border-cad-line bg-cad-bg px-2.5 py-2">
                  <div className="idx text-[8px] leading-relaxed text-cad-mute">
                    {calcBusy ? "ML hisoblanmoqda · POST /api/v1/ml/calculate" : ml?.trace}
                  </div>
                </div>
              </div>
            )}

            {/* ── TARIX ── */}
            {docker === "check" && (
              <TekshiruvPanel
                pieces={store.pieces}
                seamGraph={store.seamGraph}
                razmer={store.razmer}
                onSetSeamGraph={store.setSeamGraph}
                onSetRazmer={store.setRazmer}
                onYuklab={(matn, fayl) => {
                  const blob = new Blob([matn], { type: "text/plain;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url; a.download = fayl;
                  document.body.appendChild(a); a.click(); document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  ui.toast("Hisobot yuklandi", fayl, "ok");
                }}
              />
            )}

            {docker === "grade" && (
              <GradatsiyaPaneli
                pieces={store.pieces}
                bazaRazmer={store.bazaRazmer}
                razmer={store.razmer}
                onBazaOzgartir={store.setBazaRazmer}
                onRazmergaOt={store.razmergaOt}
              />
            )}

            {docker === "history" && (
              <div className="p-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={orqaga} disabled={historyLen.undo === 0}
                    className="smooth flex h-9 items-center justify-center gap-1.5 rounded-md border border-cad-line text-[10px] font-semibold text-cad-text hover:bg-cad-raised disabled:opacity-25">
                    <Icon name="undo" className="h-3.5 w-3.5" /> Orqaga
                  </button>
                  <button onClick={oldinga} disabled={historyLen.redo === 0}
                    className="smooth flex h-9 items-center justify-center gap-1.5 rounded-md border border-cad-line text-[10px] font-semibold text-cad-text hover:bg-cad-raised disabled:opacity-25">
                    <Icon name="redo" className="h-3.5 w-3.5" /> Oldinga
                  </button>
                </div>

                <div className="mt-3 rounded-lg border border-cad-line bg-cad-raised p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-cad-mute">Orqaga qadamlar</span>
                    <span className="idx text-[10px] font-semibold text-cad-text tnum">{historyLen.undo}</span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between">
                    <span className="text-[9px] text-cad-mute">Oldinga qadamlar</span>
                    <span className="idx text-[10px] font-semibold text-cad-text tnum">{historyLen.redo}</span>
                  </div>
                </div>

                <div className="mt-3">
                  <div className="mb-1.5 text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">Tarix lentasi</div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 rounded-md bg-accent-bright/10 px-2 py-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-accent-bright" />
                      <span className="text-[9.5px] text-cad-text">Joriy holat</span>
                    </div>
                    {historyLen.undo > 0 && (
                      <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-neutral-600" />
                        <span className="text-[9.5px] text-cad-mute">{historyLen.undo} ta oldingi o'zgarish</span>
                      </div>
                    )}
                  </div>
                </div>

                <button onClick={sahnaTozala}
                  className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-red-500/20 text-[10px] font-semibold text-red-400 smooth hover:bg-red-500/10">
                  <Icon name="refresh" className="h-3 w-3" /> Sahnani tozalash
                </button>
              </div>
            )}
          </div>

          {/* Docker pastki paneli */}
          <div className="shrink-0 border-t border-cad-line bg-cad-surface p-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="idx text-[8px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                Kiyim turi
              </span>
              <button
                onClick={() => setGalereyaOchiq(true)}
                className="idx flex items-center gap-1 rounded px-1.5 py-0.5 text-[8px] font-semibold text-accent-bright smooth hover:bg-accent-bright/10"
              >
                <Icon name="grid" className="h-2.5 w-2.5" />
                Galereya
              </button>
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {KIYIMLAR.map((k) => (
                <button key={k.id} onClick={() => store.setGarmentType(k.id as GarmentType)}
                  title={`${k.nom} — ${k.tavsif}`}
                  className={`group relative flex h-7 flex-1 flex-col items-center justify-center gap-0 rounded border smooth ${
                    store.garmentType === k.id
                      ? "border-accent-bright/50 bg-accent-bright/15 text-accent-bright"
                      : "border-cad-line text-cad-mute hover:bg-cad-raised hover:text-cad-text"
                  }`}>
                  <span className="idx text-[8.5px] font-semibold uppercase leading-tight tracking-wider">
                    {k.nom}
                  </span>
                  {store.garmentType === k.id && (
                    <span className="absolute -top-0.5 right-0.5 h-1 w-1 rounded-full bg-accent-bright" />
                  )}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="idx text-[8px] uppercase tracking-wider text-cad-faint">Jami</span>
              <span className="idx text-[12px] font-bold text-neutral-100 tnum">{total} dona</span>
            </div>
            <button onClick={saqla} disabled={!total}
              className="smooth mt-1.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-accent-bright text-[10px] font-bold text-cad-deep hover:bg-accent-bright/85 disabled:opacity-30">
              <Icon name="save" className="h-3 w-3" /> Loyihani saqlash
            </button>
          </div>
        </aside>
      </div>

      {/* ══════════════ STATUS BAR ══════════════ */}
      <div className="flex h-7 shrink-0 items-center gap-3 border-t border-cad-line bg-cad-surface px-3">
        <span className="idx flex shrink-0 items-center gap-1.5 text-[8.5px] text-cad-mute">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-bright" />
          <span className="font-semibold text-cad-text">{store.pieces.length}</span> obyekt
          <span className="text-cad-faint">·</span>
          <span className="font-semibold text-cad-text">{store.pieces.reduce((a, p) => a + p.anchors.length, 0)}</span> nuqta
        </span>
        <div className="h-3 w-px shrink-0 bg-neutral-800" />
        <span className="idx shrink-0 text-[8.5px] text-cad-faint">
          X <span className="text-cad-text tnum">{Math.round(cursor.x)}</span>
          {"  "}Y <span className="text-cad-text tnum">{Math.round(cursor.y)}</span>
        </span>
        <div className="h-3 w-px shrink-0 bg-neutral-800" />

        {/* Qalam rejimi tugmasi — planshet uchun */}
        <button
          onClick={() => setQalamRejim((v) => !v)}
          title="Qalam rejimi: burchak/uzunlik snap + xurmo rad etish"
          className={`idx smooth flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[8.5px] font-semibold ${
            qalamRejim
              ? "bg-accent-bright/15 text-accent-bright"
              : "text-cad-faint hover:bg-cad-hover hover:text-cad-text"
          }`}
        >
          <Icon name="pencil" className="h-2.5 w-2.5" />
          qalam {qalamRejim ? "ON" : "OFF"}
        </button>

        {qalamFaol && (
          <span className="idx shrink-0 rounded bg-emerald-400/15 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-300"
            title="Planshet qalami aniqlandi — bosim va xurmo rad etish faol">
            STYLUS
          </span>
        )}

        <div className="h-3 w-px shrink-0 bg-neutral-800" />
        <span className="idx shrink-0 text-[8.5px] text-cad-faint">
          snap {qalamRejim ? QALAM_SOZLAMA.yopishRadius + " mm nuqta" : SNAP + " mm"}
        </span>

        {snapInfo && (
          <span className="idx shrink-0 rounded bg-sky-400/15 px-1.5 py-0.5 text-[8px] font-semibold text-sky-300">
            {snapInfo}
          </span>
        )}
        {spaceBasilgan && (
          <span className="idx shrink-0 rounded bg-accent-bright/15 px-1.5 py-0.5 text-[8px] font-semibold text-accent-bright">PAN</span>
        )}
        {marquee && (
          <span className="idx shrink-0 rounded bg-accent-bright/15 px-1.5 py-0.5 text-[8px] font-semibold text-accent-bright">TANLASH</span>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-3">
          {oxirgiSaqlash && (
            <span className="idx flex items-center gap-1 text-[8px] text-cad-faint" title="Sahna avtomatik saqlanadi">
              <span className="h-1 w-1 rounded-full bg-accent-bright/70" />
              avto-saqlangan
            </span>
          )}
          <span className="idx text-[8.5px] text-cad-faint">{joriyTool?.label}</span>
          <div className="h-3 w-px bg-neutral-800" />
          <span className="idx text-[8.5px] text-cad-mute">{Math.round(zoom * 100)}%</span>
          <div className="h-3 w-px bg-neutral-800" />
          <span className="idx text-[8.5px] text-cad-faint">RGB</span>
          <div className="h-3 w-px bg-neutral-800" />
          <button
            onClick={() => setYorliqlarOchiq(true)}
            title="Klaviatura yorliqlari (?)"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 smooth hover:bg-cad-hover"
          >
            <kbd className="idx rounded border border-cad-line-2 bg-cad-raised px-1 text-[8px] text-cad-mute">?</kbd>
            <span className="idx text-[8.5px] text-cad-faint">yorliqlar</span>
          </button>
          <div className="h-3 w-px bg-cad-line" />
          <span className="idx text-[8.5px] font-semibold text-accent-bright">ATELIER.OS</span>
        </div>
      </div>

      {/* Yorliqlar oynasi */}
      {yorliqlarOchiq && <YorliqlarOynasi onClose={() => setYorliqlarOchiq(false)} />}
      {/* ══════════════ KIYIM GALEREYASI ══════════════
          Drive'dan kelgan 3 ta asosiy kiyim — rang variantlari bilan.
          Har qanday foydalanuvchi ochib ko'rishi mumkin. */}
      {galereyaOchiq && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setGalereyaOchiq(false)}
        >
          <div
            className="flex max-h-[85%] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-cad-line bg-cad-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sarlavha */}
            <div className="flex shrink-0 items-center gap-2 border-b border-cad-line px-4 py-3">
              <Icon name="grid" className="h-4 w-4 text-accent-bright" />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-bold text-white">Kiyim galereyasi</div>
                <div className="text-[9.5px] text-cad-faint">
                  Drive&apos;dan yuklangan haqiqiy 3D modellar · rang variantlari bilan
                </div>
              </div>
              <button
                onClick={() => setGalereyaOchiq(false)}
                className="smooth flex h-6 w-6 items-center justify-center rounded text-cad-mute hover:bg-cad-raised hover:text-white"
                aria-label="Yopish"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Ro'yxat */}
            <div className="overflow-y-auto p-4">
              {/* Asosiy modellar — Drive'dan yuklangan (4 ta) */}
              <div className="mb-1.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                Asosiy modellar · {ASOSIY_KIYIMLAR.length} ta
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {ASOSIY_KIYIMLAR.map((k) => (
                  <div
                    key={k.id}
                    className={`overflow-hidden rounded-lg border smooth ${
                      store.garmentType === k.id
                        ? "border-accent-bright/50 bg-accent-bright/10"
                        : "border-cad-line bg-cad-bg hover:border-cad-line-2"
                    }`}
                  >
                    {/* Rang ko'rinishi */}
                    <button
                      onClick={() => { store.setGarmentType(k.id as GarmentType); setGalereyaOchiq(false); }}
                      className="block h-20 w-full"
                      style={{ background: `linear-gradient(135deg, ${k.ranglar[0]} 0%, ${k.ranglar[1]} 55%, ${k.ranglar[2]} 100%)` }}
                      aria-label={`${k.nom} ni tanlash`}
                    >
                      {/* Kiyim silueti — har modelga o'z shakli */}
                      <KiyimSilueti
                        tur={k.id as GarmentType}
                        rang="#ffffff"
                        opasiti={0.42}
                        className="h-full w-full p-3"
                      />
                    </button>

                    <div className="p-2.5">
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <div className="idx truncate text-[10px] font-bold text-white">{k.nom}</div>
                          <div className="text-[8.5px] text-cad-faint">{k.mato}</div>
                        </div>
                        {store.garmentType === k.id && (
                          <Icon name="check" className="h-3 w-3 shrink-0 text-accent-bright" />
                        )}
                      </div>

                      <p className="mt-1 text-[8.5px] leading-snug text-cad-mute">{k.tavsif}</p>

                      {/* Rang nuqtalari */}
                      <div className="mt-1.5 flex items-center gap-1">
                        {k.ranglar.map((r) => (
                          <button
                            key={r}
                            onClick={() => {
                              store.setGarmentType(k.id as GarmentType);
                              store.setFabricColor(r, r === "#2c2c2c" ? "Grafit" : r === "#7597b3" ? "Moviy" : "Krem");
                            }}
                            className="h-3.5 w-3.5 rounded-full border border-cad-line-2 smooth hover:scale-110"
                            style={{ background: r }}
                            title={r}
                            aria-label={`Rang ${r}`}
                          />
                        ))}
                        <span className="idx ml-auto text-[7.5px] text-cad-faint">{k.nomEn}</span>
                      </div>

                      <button
                        onClick={() => { store.setGarmentType(k.id as GarmentType); setGalereyaOchiq(false); }}
                        className="smooth mt-2 flex h-6 w-full items-center justify-center gap-1 rounded bg-accent-bright text-[9px] font-bold text-cad-deep hover:bg-accent-bright/85"
                      >
                        Tanlash
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Qolgan kiyimlar */}
              <div className="mt-4 mb-1.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                Boshqa turlar
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-3">
                {KIYIMLAR.filter((k) => !k.manba).map((k) => (
                  <button
                    key={k.id}
                    onClick={() => { store.setGarmentType(k.id as GarmentType); setGalereyaOchiq(false); }}
                    className={`flex flex-col gap-1 rounded-lg border p-2 text-left smooth ${
                      store.garmentType === k.id
                        ? "border-accent-bright/50 bg-accent-bright/10"
                        : "border-cad-line bg-cad-bg hover:border-cad-line-2"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <KiyimSilueti
                        tur={k.id as GarmentType}
                        rang={store.garmentType === k.id ? "#8ef0d0" : "#6b7280"}
                        opasiti={1}
                        className="h-5 w-5 shrink-0"
                      />
                      <div className="flex gap-0.5">
                        {k.ranglar.map((r) => (
                          <span key={r} className="h-2.5 w-2.5 rounded-full border border-cad-line-2" style={{ background: r }} />
                        ))}
                      </div>
                      {GLB_MODELLAR[k.id as GarmentType] && (
                        <span
                          title="Haqiqiy 3D model (Drive'dan yuklangan)"
                          className="rounded border border-sky-400/40 bg-sky-400/15 px-1 text-[7px] font-bold leading-[1.4] text-sky-300"
                        >
                          3D
                        </span>
                      )}
                      {store.garmentType === k.id && <Icon name="check" className="ml-auto h-2.5 w-2.5 text-accent-bright" />}
                    </div>
                    <div className="idx truncate text-[9.5px] font-semibold text-cad-text">{k.nom}</div>
                    <div className="truncate text-[8px] text-cad-faint">{k.mato}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Pastki izoh */}
            <div className="shrink-0 border-t border-cad-line bg-cad-bg/40 px-4 py-2">
              <p className="text-[8.5px] leading-snug text-cad-faint">
                {Object.keys(GLB_MODELLAR).length} ta model — Drive'dan yuklangan haqiqiy
                3D fayllar (GLB). Qolgan {KIYIMLAR.length - Object.keys(GLB_MODELLAR).length} tasi
                procedural zaxira. Rangni tanlaganda manequin darhol yangilanadi.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════ EKSPORT OYNASI ══════════════ */}
      {eksportOchiq && (
        <ExportOynasi
          onClose={() => setEksportOchiq(false)}
          pieces={store.pieces}
          manba={cvRef.current}
          w={CW}
          h={CH}
          sizes={store.sizes}
          garmentType={store.garmentType}
          mato={{ nom: store.fabricColorName, hex: store.fabricColorHex }}
          loyihaKodi={loyihaKodi}
        />
      )}

      {/* ══════════════ IMPORT OYNASI ══════════════ */}
      {zavodOchiq && (
        <ZavodOynasi
          onClose={() => setZavodOchiq(false)}
          pieces={store.pieces}
          seamGraph={store.seamGraph}
          razmer={store.razmer}
          garmentType={store.garmentType}
          loyihaKodi={loyihaKodi}
        />
      )}

      {importOchiq && (
        <ImportOynasi
          onClose={() => setImportOchiq(false)}
          onImport={importQabul}
          mavjudSoni={store.pieces.length}
        />
      )}

      {/* ══════════════ SAQLASH MODALI ══════════════ */}
      {saqlaOchiq && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setSaqlaOchiq(false)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl border border-cad-line bg-cad-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-cad-line px-4 py-3">
              <Icon name="save" className="h-4 w-4 text-accent-bright" />
              <span className="text-[12px] font-bold text-white">
                {loyihaNomi ? "Loyihani yangilash" : "Yangi loyiha saqlash"}
              </span>
            </div>

            <div className="p-4">
              <label className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-cad-mute">
                Loyiha nomi
              </label>
              <input
                autoFocus
                value={saqlaNom}
                onChange={(e) => setSaqlaNom(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saqlashniTasdiqla();
                  if (e.key === "Escape") setSaqlaOchiq(false);
                }}
                className="h-9 w-full rounded-lg border border-cad-line bg-cad-bg px-2.5 text-[12px] text-white outline-none smooth focus:border-accent-bright"
              />

              <div className="mt-3 rounded-lg border border-cad-line/60 bg-cad-bg/50 p-2.5">
                <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
                  <span className="text-cad-faint">Kiyim</span>
                  <span className="text-right font-semibold text-cad-text">{GARMENTS[store.garmentType].labelUz}</span>
                  <span className="text-cad-faint">Bo&apos;laklar</span>
                  <span className="idx text-right font-semibold text-cad-text tnum">{store.pieces.length}</span>
                  <span className="text-cad-faint">Jami dona</span>
                  <span className="idx text-right font-semibold text-cad-text tnum">{total}</span>
                  <span className="text-cad-faint">Mato</span>
                  <span className="flex items-center justify-end gap-1 text-right font-semibold text-cad-text">
                    <span className="h-2.5 w-2.5 rounded border border-cad-line" style={{ background: store.fabricColorHex }} />
                    {store.fabricColorName}
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-[9.5px] leading-snug text-cad-faint">
                Loyiha <b className="text-cad-mute">Loyihalar</b> bo&apos;limiga ommaviy qo&apos;shiladi.
                Boshqalar ko&apos;ra oladi, tahrirlash uchun nusxa yaratadi.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-cad-line bg-cad-bg/40 px-4 py-2.5">
              <button
                onClick={() => setSaqlaOchiq(false)}
                className="smooth rounded-lg px-3 py-1.5 text-[10.5px] font-semibold text-cad-mute hover:text-white"
              >
                Bekor
              </button>
              <button
                onClick={saqlashniTasdiqla}
                className="smooth flex items-center gap-1.5 rounded-lg bg-accent-bright px-3.5 py-1.5 text-[10.5px] font-bold text-cad-deep hover:bg-accent-bright/85"
              >
                <Icon name="check" className="h-3 w-3" />
                Saqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
      {/* ═══════════ 3D MODEL LAB — to'liq ekran ═══════════ */}
      {labOchiq && sharedCanvas && (
        <ModelLab
          ochiq={labOchiq}
          yopish={() => setLabOchiq(false)}
          pieces={store.pieces}
          ozChizgan={store.ozChizgan}
          manekenKorinadi={store.manekenKorinadi}
          garment={store.garmentType}
          rang={store.fabricColorHex}
          matoNomi={store.fabricColorName}
        />
      )}

      {/* AI yordamchi — suzuvchi panel.
          Ikki qatlam: ekspert tizimi (lokal, doim ishlaydi) va
          Gemini (server proxy orqali, faqat matn). */}
      <AiYordamchi />

    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MENYU — ochiladigan menyu (Fayl, Tahrir, ...)
   ═══════════════════════════════════════════════════════════════ */

interface MenyuBand {
  nom?: string;
  belgi?: string;
  amal?: () => void;
  ajratgich?: boolean;
  ochiq?: boolean;
}

function Menyu({ nom, bandlar }: { nom: string; bandlar: MenyuBand[] }) {
  const [ochiq, setOchiq] = useState(false);
  return (
    <div className="relative shrink-0">
      <button
        onClick={() => setOchiq((v) => !v)}
        className={`h-6 rounded px-2 text-[10.5px] font-medium smooth ${
          ochiq ? "bg-cad-hover text-white" : "text-cad-mute hover:bg-cad-hover/70 hover:text-white"
        }`}
      >
        {nom}
      </button>
      {ochiq && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOchiq(false)} />
          <div className="absolute left-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-lg border border-cad-line-2 bg-cad-raised py-1 shadow-2xl">
            {bandlar.map((b, i) =>
              b.ajratgich ? (
                <div key={i} className="my-1 h-px bg-neutral-700/70" />
              ) : (
                <button
                  key={i}
                  onClick={() => { if (b.ochiq !== false) { b.amal?.(); setOchiq(false); } }}
                  disabled={b.ochiq === false}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[10.5px] text-cad-text smooth hover:bg-cad-active hover:text-white disabled:pointer-events-none disabled:opacity-30"
                >
                  <span className="flex-1">{b.nom}</span>
                  {b.belgi && <span className="idx text-[8.5px] text-cad-mute">{b.belgi}</span>}
                </button>
              )
            )}
          </div>
        </>
      )}

    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   RAQAM MAYDONI
   ═══════════════════════════════════════════════════════════════ */

function Raqam({
  label, value, onChange, min = -9999, max = 9999, birlik,
}: {
  label: string; value: number; onChange: (v: number) => void;
  min?: number; max?: number; birlik?: string;
}) {
  return (
    <label className="flex shrink-0 items-center gap-1">
      <span className="idx text-[8.5px] font-medium text-cad-mute">{label}</span>
      <input
        type="number"
        value={Math.round(value)}
        min={min}
        max={max}
        onChange={(e) => {
          const v = +e.target.value;
          if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
        }}
        className="idx h-6 w-[52px] rounded border border-cad-line bg-cad-bg px-1.5 text-[10px] font-medium text-cad-text outline-none smooth focus:border-accent-bright tnum [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      {birlik && <span className="idx text-[7.5px] text-cad-faint">{birlik}</span>}
    </label>

  );
}
