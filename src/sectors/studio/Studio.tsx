/**
 * TexFlow CAD Studio — Pro Station
 */

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useStudioStore, totalUnits } from "../../store/useStudioStore";
import { useUIStore } from "../../store/useUIStore";
import { calculate, generateProjectCode } from "../../services/api";
import type { GarmentType, AnchorPoint, PatternPiece, Vec2 } from "../../types";
import { GARMENTS, SIZE_KEYS } from "../../types";
import { Btn, Icon } from "../../components/ui";
import fabricUrl from "../../assets/fabric-weave.jpg";

const CW = 1800; const CH = 1100; const SNAP = 10; const TX = 2048;
type ToolId = "pointer" | "pen" | "curve" | "draw" | "notch" | "eraser";

const TOOLS: { id: ToolId; label: string; key: string; d: string }[] = [
  { id: "pointer", label: "Select", key: "V", d: "M5 3l14 8-6 2-2 6z" },
  { id: "pen",     label: "Pen",    key: "P", d: "M4 20l4-1 11-11-3-3L5 16l-1 4z" },
  { id: "curve",   label: "Curve",  key: "C", d: "M4 20Q12 4 20 20" },
  { id: "draw",    label: "Sketch", key: "D", d: "M3 17l2-2h14l2 2v2H3zM6 5h12v10H6z" },
  { id: "notch",   label: "Notch",  key: "N", d: "M12 4v16M4 12h16" },
  { id: "eraser",  label: "Eraser", key: "E", d: "M5 16l6-6 6 6-3 3H8zM11 10l4-4 5 5" },
];

const DRAW_COLORS = ["#ffffff","#f59e0b","#f43f5e","#ec4899","#3b82f6","#0f172a"];

/* Mato ranglari palitrasi */
const MATO_RANGLARI = [
  { nom: "Raw Cotton", hex: "#ece8df" },
  { nom: "Obsidian",   hex: "#0f172a" },
  { nom: "Deep Sea",   hex: "#0f4c5c" },
  { nom: "Amber",      hex: "#b45309" },
  { nom: "Crimson",    hex: "#7f1d1d" },
  { nom: "Slate",      hex: "#334155" },
  { nom: "Olive",      hex: "#3f6212" },
  { nom: "Ghost",      hex: "#f8fafc" },
];

const snap = (v: number) => Math.round(v / SNAP) * SNAP;

function polygonArea(pts: { x: number; y: number }[]): number {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  }
  return Math.abs(a / 2);
}

function totalPieceArea(pieces: PatternPiece[]): number {
  return pieces
    .filter(p => p.closed && p.anchors.length >= 3)
    .reduce((s, p) => s + polygonArea(p.anchors), 0) / 1_000_000;
}

function bbox(p: PatternPiece) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  p.anchors.forEach(a => { x0 = Math.min(x0, a.x); y0 = Math.min(y0, a.y); x1 = Math.max(x1, a.x); y1 = Math.max(y1, a.y); });
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

function tracePath(ctx: CanvasRenderingContext2D, anchors: AnchorPoint[], closed: boolean) {
  if (anchors.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(anchors[0].x, anchors[0].y);
  for (let i = 1; i < anchors.length; i++) {
    const prev = anchors[i - 1], cur = anchors[i];
    if (prev.cpOut && cur.cpIn) { ctx.bezierCurveTo(prev.cpOut.x, prev.cpOut.y, cur.cpIn.x, cur.cpIn.y, cur.x, cur.y); }
    else { ctx.lineTo(cur.x, cur.y); }
  }
  if (closed && anchors.length > 2) ctx.closePath();
}

function drawPiece(ctx: CanvasRenderingContext2D, p: PatternPiece, sel: boolean, selA: number, showSA: boolean, showMeasure = false, showGrain = false) {
  ctx.save(); ctx.translate(p.ox, p.oy);
  tracePath(ctx, p.anchors, p.closed);
  ctx.fillStyle = sel ? "rgba(59, 130, 246, 0.04)" : p.fill;
  ctx.fill();

  if (showSA && p.closed && p.seamAllowance > 0) {
    const b = bbox(p); const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1); const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
    ctx.save(); ctx.translate(b.cx, b.cy); ctx.scale(sx, sy); ctx.translate(-b.cx, -b.cy);
    tracePath(ctx, p.anchors, true);
    ctx.strokeStyle = "rgba(100,116,139,0.2)"; ctx.lineWidth = 0.5; ctx.setLineDash([4, 4]); ctx.stroke();
    ctx.restore();
  }

  tracePath(ctx, p.anchors, p.closed);
  ctx.strokeStyle = sel ? "#3b82f6" : "rgba(148,163,184,0.4)";
  ctx.lineWidth = sel ? 2 : 1; ctx.stroke();

  p.anchors.forEach((a, i) => {
    const isSel = sel && selA === i; const sz = isSel ? 4 : 2.5;
    ctx.fillStyle = isSel ? "#3b82f6" : a.notch ? "#f43f5e" : "rgba(148,163,184,0.3)";
    if (isSel) { ctx.beginPath(); ctx.arc(a.x, a.y, sz, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillRect(a.x - sz, a.y - sz, sz * 2, sz * 2); }
    if (sel && (a.cpIn || a.cpOut)) {
      ctx.strokeStyle = "rgba(59,130,246,0.4)"; ctx.lineWidth = 1;
      if (a.cpIn) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.cpIn.x, a.cpIn.y); ctx.stroke(); ctx.fillStyle = "#3b82f6"; ctx.beginPath(); ctx.arc(a.cpIn.x, a.cpIn.y, 3, 0, Math.PI * 2); ctx.fill(); }
      if (a.cpOut) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.cpOut.x, a.cpOut.y); ctx.stroke(); ctx.fillStyle = "#3b82f6"; ctx.beginPath(); ctx.arc(a.cpOut.x, a.cpOut.y, 3, 0, Math.PI * 2); ctx.fill(); }
    }
  });
  const b = bbox(p); ctx.fillStyle = sel ? "#3b82f6" : "#64748b"; ctx.font = "black 10px 'Inter'"; ctx.textAlign = "center"; ctx.fillText(p.label.toUpperCase(), b.cx, b.y1 + 18);

  /* Ip yo'nalishi (grainline) — bo'lak bo'ylab strelka */
  if (showGrain && p.closed) {
    const gy0 = b.y0 + b.h * 0.22, gy1 = b.y1 - b.h * 0.22;
    ctx.strokeStyle = "rgba(56,189,248,0.75)"; ctx.fillStyle = "rgba(56,189,248,0.75)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(b.cx, gy0); ctx.lineTo(b.cx, gy1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(b.cx, gy0); ctx.lineTo(b.cx - 3.5, gy0 + 7); ctx.lineTo(b.cx + 3.5, gy0 + 7); ctx.closePath(); ctx.fill();
  }

  /* O'lchov chiziqlari — mm da */
  if (showMeasure) {
    const OL = "#f59e0b";
    ctx.strokeStyle = OL; ctx.fillStyle = OL; ctx.lineWidth = 0.8; ctx.font = "600 9px 'IBM Plex Mono'";
    const yE = b.y0 - 12;
    ctx.beginPath(); ctx.moveTo(b.x0, yE); ctx.lineTo(b.x1, yE); ctx.stroke();
    [[b.x0, 1], [b.x1, -1]].forEach(([x, yo]) => { ctx.beginPath(); ctx.moveTo(x, yE); ctx.lineTo(x + 4 * yo, yE + 4); ctx.lineTo(x + 4 * yo, yE - 4); ctx.closePath(); ctx.fill(); });
    ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x0, yE + 4); ctx.moveTo(b.x1, b.y0); ctx.lineTo(b.x1, yE + 4); ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = "center"; ctx.fillText(`${Math.round(b.w)} mm`, b.cx, yE - 4);
    const xB = b.x0 - 12;
    ctx.beginPath(); ctx.moveTo(xB, b.y0); ctx.lineTo(xB, b.y1); ctx.stroke();
    [[b.y0, 1], [b.y1, -1]].forEach(([y, yo]) => { ctx.beginPath(); ctx.moveTo(xB, y); ctx.lineTo(xB + 4, y + 4 * yo); ctx.lineTo(xB - 4, y + 4 * yo); ctx.closePath(); ctx.fill(); });
    ctx.save(); ctx.translate(xB - 4, b.cy); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText(`${Math.round(b.h)} mm`, 0, 0); ctx.restore();
  }
  ctx.restore();
}

function build3D(type: GarmentType, color: string, tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group(); const H = type === "jacket" ? 2.5 : type === "shirt" ? 2.0 : 1.6;
  const tR = 0.54, bR = type === "jacket" ? 0.51 : 0.54;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(color).multiplyScalar(1.02), roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  const mMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.3, metalness: 0.6 });
  const tp: THREE.Vector2[] = [];
  for (let i = 0; i <= 60; i++) { const t = i/60; let r; if(t<0.12) r=0.48-0.04*(t/0.12); else if(t<0.45) r=0.44-0.14*((t-0.12)/0.33); else r=0.30+0.22*((t-0.45)/0.55); tp.push(new THREE.Vector2(r,(1-t)*2.8-1.2)); }
  /* castShadow — oddiy maydon, Object.assign xavfsiz; lekin bir xillik uchun ochiq yozamiz */
  const tanaMesh = new THREE.Mesh(new THREE.LatheGeometry(tp, 80), mMat);
  tanaMesh.castShadow = true;
  g.add(tanaMesh);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), mMat); head.position.y = 1.9; head.scale.set(0.9, 1.3, 1.1); g.add(head);
  const bp: THREE.Vector2[] = [];
  for (let i = 0; i <= 60; i++) { const t = i/60; let r; if(t<0.12) r=tR+0.04-(tR+0.04-0.46)*(t/0.12); else if(t<0.45) r=0.46-0.34*((t-0.12)/0.33); else r=0.34+(bR+0.04-0.34)*((t-0.45)/0.55); r+=Math.sin(t*Math.PI*12)*0.0012; bp.push(new THREE.Vector2(r+0.02,(1-t)*H-H*0.4)); }
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(bp, 80), mat); bodyMesh.castShadow = true; g.add(bodyMesh);
  const sLen = type === "tshirt" ? 0.5 : type === "shirt" ? 1.1 : 1.2;
  [-1,1].forEach(side => { const sp: THREE.Vector2[]=[]; for(let i=0;i<=32;i++){ const t=i/32; sp.push(new THREE.Vector2(0.18+0.02*(1-t)-t*0.04,t*sLen)); } const s = new THREE.Mesh(new THREE.LatheGeometry(sp,32), mat); s.position.set(side*(tR+0.08),H*0.58,0); s.rotation.z=side*0.45; s.castShadow=true; g.add(s); });
  return g;
}

function Scene3D({ canvas, garment, color, texRef }: { canvas: HTMLCanvasElement; garment: GarmentType; color: string; texRef?: { current: (() => void) | null } }) {
  const host = useRef<HTMLDivElement>(null);
  /* WebGL mavjud bo'lmasa — butun sahifa qulamasligi uchun holat */
  const [webglXato, setWebglXato] = useState<string | null>(null);
  const S = useRef<{ r?: THREE.WebGLRenderer; sc?: THREE.Scene; cam?: THREE.PerspectiveCamera; grp?: THREE.Group; tex?: THREE.CanvasTexture; raf?: number; ry: number; rx: number; ty: number; tx: number; drag: boolean; zoom: number; tz: number }>({ ry: -0.5, rx: 0.1, ty: -0.5, tx: 0.1, drag: false, zoom: 4.5, tz: 4.5 });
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
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, el.clientWidth / el.clientHeight, 0.1, 100); cam.position.set(0, 0.2, 4.5);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.4));
    /* DIQQAT: three.js da chiroqning `position` maydoni read-only
       (Object.defineProperties, writable: false). Uni obyektga
       biriktirib (assign) yozish "Attempted to assign to readonly
       property" beradi va butun sahifani yiqitadi (hook tartibi
       buziladi). Shuning uchun har chiroq alohida yaratiladi va
       `.position.set(x, y, z)` bilan joylashtiriladi. */
    const quyosh = new THREE.DirectionalLight(0xffffff, 4.0);
    quyosh.position.set(5, 12, 8);
    quyosh.castShadow = true;
    sc.add(quyosh);

    const sovuqChiroq = new THREE.PointLight(0x3b82f6, 3, 20);
    sovuqChiroq.position.set(-8, 6, -8);
    sc.add(sovuqChiroq);

    const issiqChiroq = new THREE.PointLight(0xffedd5, 1.8, 15);
    issiqChiroq.position.set(-10, 4, 10);
    sc.add(issiqChiroq);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = r.capabilities.getMaxAnisotropy();
    const s = S.current; s.r = r; s.sc = sc; s.cam = cam; s.tex = tex;
    if (texRef) texRef.current = () => { if (s.tex) s.tex.needsUpdate = true; };
    const dom = r.domElement;
    const pd = (e: PointerEvent) => { s.drag = true; dom.setPointerCapture(e.pointerId); dom.style.cursor = "grabbing"; };
    const pm = (e: PointerEvent) => { if (!s.drag) return; s.ty += e.movementX * 0.006; s.tx = Math.max(-0.5, Math.min(0.5, s.tx + e.movementY * 0.004)); };
    const pu = () => { s.drag = false; dom.style.cursor = "grab"; };
    const wh = (e: WheelEvent) => { e.preventDefault(); s.tz = Math.max(3.0, Math.min(8.0, s.tz + e.deltaY * 0.003)); };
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
    return () => { cancelAnimationFrame(s.raf!); ro.disconnect(); tex.dispose(); r.dispose(); dom.remove(); if (texRef) texRef.current = null; };
  }, [canvas]);
  useEffect(() => { const s = S.current; if (!s.sc || !s.tex) return; if (s.grp) { s.sc.remove(s.grp); s.grp.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); }); } s.grp = build3D(garment, color, s.tex); s.sc.add(s.grp); }, [garment, color]);
  /* WebGL ishlamasa — chiroyli fallback (sahifa oq bo'lib qolmaydi) */
  if (webglXato) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0b111c] to-[#0f1a2b] p-5 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/60 text-amber-400">
          <Icon name="box" className="h-5 w-5" />
        </div>
        <div>
          <div className="text-[12px] font-semibold text-slate-200">3D ko'rinish mavjud emas</div>
          <p className="mt-1 max-w-[240px] text-[10.5px] leading-relaxed text-slate-500">{webglXato}</p>
        </div>
        <div className="idx rounded-md border border-slate-700/60 bg-slate-900/50 px-2.5 py-1.5 text-[9.5px] leading-relaxed text-slate-500">
          Chrome → Sozlamalar → Tizim → &quot;Hardware acceleration&quot; ni yoqing
        </div>
      </div>
    );
  }
  return <div ref={host} className="h-full w-full" />;
}

export function Studio() {
  const store = useStudioStore(); const ui = useUIStore();
  const [tool, setTool] = useState<ToolId>("pointer"); const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]); const [drawSize, setDrawSize] = useState(4); const [cursor, setCursor] = useState<Vec2>({ x: 0, y: 0 });
  const cvRef = useRef<HTMLCanvasElement>(null); const dragRef = useRef<{ kind: "piece" | "anchor" | "cpIn" | "cpOut" | "penDrag"; pieceId: string; anchorIdx: number; startMouse: Vec2; startVal: Vec2 } | null>(null); const freeRef = useRef<{ pts: Vec2[] } | null>(null); const uidRef = useRef(Date.now());
  const [sharedCanvas] = useState(() => { const c = document.createElement("canvas"); c.width = TX; c.height = TX; return c; });
  const texYangilaRef = useRef<(() => void) | null>(null);
  const [fabricImg, setFabricImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => { const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => setFabricImg(img); img.src = fabricUrl; }, []);
  const bake = useCallback(() => {
    const ctx = sharedCanvas.getContext("2d")!; ctx.fillStyle = store.fabricColorHex; ctx.fillRect(0, 0, TX, TX);
    if (fabricImg) { ctx.save(); ctx.globalAlpha = 0.15; ctx.globalCompositeOperation = "multiply"; const tw = fabricImg.width * 2, th = fabricImg.height * 2; for (let x = 0; x < TX; x += tw) for (let y = 0; y < TX; y += th) ctx.drawImage(fabricImg, x, y, tw, th); ctx.restore(); }
    const cv = cvRef.current; if (cv) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, TX, TX); }
    texYangilaRef.current?.();
  }, [sharedCanvas, store.fabricColorHex, fabricImg]);
  const repaint = useCallback(() => {
    const cv = cvRef.current; if (!cv) return; const ctx = cv.getContext("2d")!; const dpr = window.devicePixelRatio || 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#020617"; ctx.fillRect(0, 0, CW, CH);
    if (store.showGrid) { ctx.strokeStyle = "rgba(148, 163, 184, 0.03)"; ctx.lineWidth = 0.5; for (let x = 0; x <= CW; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); } for (let y = 0; y <= CH; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); } }
    store.strokes.forEach(s => { if (s.points.length < 2) return; ctx.save(); ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(s.points[0].x, s.points[0].y); s.points.forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke(); ctx.restore(); });
    store.pieces.forEach(p => drawPiece(ctx, p, store.selectedPieceId === p.id, store.selectedPieceId === p.id ? store.selectedAnchorIdx : -1, store.showSeamAllowance, store.showMeasurements, store.showGrainlines));
  }, [store]);
  useEffect(() => { repaint(); }, [repaint]); useEffect(() => { bake(); }, [bake, store.pieces, store.strokes, store.fabricColorHex]);
  const pos = (e: React.PointerEvent): Vec2 => { const r = cvRef.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * CW, y: ((e.clientY - r.top) / r.height) * CH }; };
  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId); const pt = pos(e); if (tool === "draw") { freeRef.current = { pts: [pt] }; store.addStroke({ id: `s${uidRef.current++}`, color: drawColor, width: drawSize, opacity: 1, points: [pt] }); return; }
    if (tool === "eraser") { store.deleteStrokesNear(pt.x, pt.y, drawSize * 3); return; }
    if (tool === "pointer") {
      const pid = store.selectedPieceId; if (pid) {
        const p = store.pieces.find(x => x.id === pid); if (p) {
          for (let i = 0; i < p.anchors.length; i++) {
            const a = p.anchors[i];
            if (a.cpIn && Math.hypot(a.cpIn.x + p.ox - pt.x, a.cpIn.y + p.oy - pt.y) < 8) { dragRef.current = { kind: "cpIn", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.cpIn.x, y: a.cpIn.y } }; return; }
            if (a.cpOut && Math.hypot(a.cpOut.x + p.ox - pt.x, a.cpOut.y + p.oy - pt.y) < 8) { dragRef.current = { kind: "cpOut", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.cpOut.x, y: a.cpOut.y } }; return; }
            if (Math.hypot(a.x + p.ox - pt.x, a.y + p.oy - pt.y) < 12) { store.selectAnchor(i); dragRef.current = { kind: "anchor", pieceId: pid, anchorIdx: i, startMouse: pt, startVal: { x: a.x, y: a.y } }; return; }
          }
        }
      }
      for (let i = store.pieces.length - 1; i >= 0; i--) { const p = store.pieces[i]; const b = bbox(p); if (pt.x >= p.ox + b.x0 - 10 && pt.x <= p.ox + b.x1 + 10 && pt.y >= p.oy + b.y0 - 10 && pt.y <= p.oy + b.y1 + 40) { store.selectPiece(p.id); if (e.pointerType !== "touch") dragRef.current = { kind: "piece", pieceId: p.id, anchorIdx: 0, startMouse: pt, startVal: { x: p.ox, y: p.oy } }; return; } }
      store.selectPiece(null); return;
    }
    if (tool === "notch") {
      const sel = store.selectedPieceId; const piece = sel ? store.pieces.find(x => x.id === sel) : undefined;
      if (!piece) { ui.toast("Notch uchun bo'lak tanlanmagan", "Avval chap maydonda lekalo bo'lagini tanlang", "warn"); return; }
      let engYaqin = -1, masofa = 18;
      piece.anchors.forEach((a, i) => {
        const d = Math.hypot(a.x + piece.ox - pt.x, a.y + piece.oy - pt.y);
        if (d < masofa) { masofa = d; engYaqin = i; }
      });
      if (engYaqin < 0) { ui.toast("Nuqta topilmadi", "Notch faqat mavjud anchor nuqtaga qo'yiladi", "warn"); return; }
      store.updateAnchor(piece.id, engYaqin, { notch: !piece.anchors[engYaqin].notch });
      return;
    }
    if (tool === "pen" || tool === "curve") {
      const sel = store.selectedPieceId; if (!sel) return; const piece = store.pieces.find(x => x.id === sel); if (!piece) return; const nx = snap(pt.x - piece.ox), ny = snap(pt.y - piece.oy);
      const newA: AnchorPoint = { id: `a${uidRef.current++}`, x: nx, y: ny, ...(tool === "curve" ? { cpIn: { x: nx - 40, y: ny }, cpOut: { x: nx + 40, y: ny } } : {}) }; store.addAnchor(sel, newA); store.selectAnchor(piece.anchors.length);
      if (tool === "pen") dragRef.current = { kind: "penDrag", pieceId: sel, anchorIdx: piece.anchors.length, startMouse: pt, startVal: { x: nx, y: ny } };
    }
  };
  const onMove = useCallback((e: React.PointerEvent) => {
    const pt = pos(e); setCursor(pt); if (tool === "draw" && freeRef.current) { freeRef.current.pts.push(pt); store.updateLastStrokePoint(pt); bake(); return; }
    const d = dragRef.current; if (!d || e.buttons === 0) return; const dx = pt.x - d.startMouse.x, dy = pt.y - d.startMouse.y;
    if (d.kind === "piece") store.updatePiece(d.pieceId, { ox: snap(d.startVal.x + dx), oy: snap(d.startVal.y + dy) });
    else if (d.kind === "anchor") store.updateAnchor(d.pieceId, d.anchorIdx, { x: snap(d.startVal.x + dx), y: snap(d.startVal.y + dy) });
    else if (d.kind === "cpIn") store.updateAnchor(d.pieceId, d.anchorIdx, { cpIn: { x: d.startVal.x + dx, y: d.startVal.y + dy } });
    else if (d.kind === "cpOut") store.updateAnchor(d.pieceId, d.anchorIdx, { cpOut: { x: d.startVal.x + dx, y: d.startVal.y + dy } });
    else if (d.kind === "penDrag") { const piece = store.pieces.find(x => x.id === d.pieceId); if (piece) { const a = piece.anchors[d.anchorIdx]; if (a) store.updateAnchor(d.pieceId, d.anchorIdx, { cpOut: { x: a.x + dx, y: a.y + dy }, cpIn: { x: a.x - dx, y: a.y - dy } }); } }
  }, [tool, bake, store]);
  const onUp = () => { dragRef.current = null; if (freeRef.current) { freeRef.current = null; repaint(); } bake(); };
  const onDblClick = () => { if ((tool === "pen" || tool === "curve") && store.selectedPieceId) store.closePiece(store.selectedPieceId); };
  /* Klaviatura: V P C D N E — asbob, Delete — tanlangan nuqtani o'chirish */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const map: Record<string, ToolId> = { v: "pointer", p: "pen", c: "curve", d: "draw", n: "notch", e: "eraser" };
      const yangi = map[e.key.toLowerCase()];
      if (yangi) { e.preventDefault(); setTool(yangi); return; }
      if (e.key === "Delete" || e.key === "Backspace") {
        const pid = useStudioStore.getState().selectedPieceId;
        const idx = useStudioStore.getState().selectedAnchorIdx;
        if (pid !== null && idx >= 0) {
          e.preventDefault();
          useStudioStore.getState().deleteAnchor(pid, idx);
          ui.toast("Nuqta o'chirildi", "Anchor nuqtasi lekalodan olib tashlandi", "info");
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [ui]);
  useEffect(() => { store.setCalcResult(null, true); const t = setTimeout(() => { const area = totalPieceArea(store.pieces); calculate({ garmentType: store.garmentType, sizes: store.sizes, pieceCount: store.pieces.length, complexity: Math.min(1, area * 20 + store.strokes.length / 15) }).then(r => store.setCalcResult(r, false)); }, 400); return () => clearTimeout(t); }, [store.garmentType, store.sizes, store.pieces, store.strokes.length]);
  const { calcResult: ml, calcBusy } = store;
  const sp = store.pieces.find(p => p.id === store.selectedPieceId);
  const total = totalUnits(store.sizes);
  const maydon = totalPieceArea(store.pieces) * 10000;
  const chiqindiNormada = !ml || ml.wastePct < 8;

  return (
    <div className="flex h-[calc(100vh-190px)] min-h-[620px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#070b12]">

      {/* ═══════ YUQORI ASBOBLAR PANELI ═══════ */}
      <div className="flex h-14 shrink-0 items-center gap-2 overflow-x-auto border-b border-slate-800/80 bg-[#0b111c] px-3">

        {/* Asosiy asboblar */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-800/60 bg-[#111926] p-0.5">
          {TOOLS.map(t => {
            const faol = tool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                title={`${t.label} · ${t.key}`}
                className={`group relative flex h-9 w-9 items-center justify-center rounded-md smooth ${
                  faol
                    ? "bg-amber-500 text-[#0b111c] shadow-sm"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor"
                  strokeWidth={faol ? 2.1 : 1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d={t.d} />
                </svg>
                <span className="pointer-events-none absolute -bottom-8 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[9.5px] font-semibold text-slate-200 opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="h-6 w-px shrink-0 bg-slate-800/70" />

        {/* Eskiz asboblari (faqat sketch rejimida) */}
        {tool === "draw" && (
          <div className="flex shrink-0 items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-800/60 bg-[#111926] p-1">
              {DRAW_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setDrawColor(c)}
                  style={{ background: c }}
                  className={`h-5 w-5 rounded-full border smooth ${
                    drawColor === c ? "border-white scale-110" : "border-slate-700 hover:border-slate-500"
                  }`}
                  aria-label={`Rang ${c}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800/60 bg-[#111926] px-2 py-1">
              <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500">Qalinlik</span>
              <input
                type="range" min={1} max={40} value={drawSize}
                onChange={e => setDrawSize(+e.target.value)}
                className="h-1 w-16 cursor-pointer accent-amber-500"
              />
              <span className="idx w-5 text-right text-[10.5px] font-semibold text-amber-400 tnum">{drawSize}</span>
            </div>
          </div>
        )}

        {/* Ko'rsatish tugmalari */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-800/60 bg-[#111926] p-0.5">
          {[
            { nom: "Chok", on: store.showSeamAllowance, fn: store.toggleSeam },
            { nom: "Ip", on: store.showGrainlines, fn: store.toggleGrain },
            { nom: "Setka", on: store.showGrid, fn: store.toggleGrid },
            { nom: "O'lchov", on: store.showMeasurements, fn: store.toggleMeasure },
          ].map(t => (
            <button
              key={t.nom}
              onClick={t.fn}
              className={`h-8 rounded-md px-2.5 text-[10px] font-semibold smooth ${
                t.on ? "bg-slate-800 text-amber-400" : "text-slate-500 hover:bg-slate-800/50 hover:text-slate-300"
              }`}
            >
              {t.nom}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            if (window.confirm("Loyiha boshlang'ich holatga qaytariladi. Chizilgan sketch va o'zgarishlar o'chadi. Davom etasizmi?")) store.resetProject();
          }}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[10.5px] font-semibold text-slate-500 smooth hover:bg-red-500/10 hover:text-red-400"
          title="Loyihani boshlang'ich holatga qaytarish"
        >
          <Icon name="refresh" className="h-3 w-3" />
          Qayta
        </button>

        <div className="group relative hidden shrink-0 sm:block">
          <button className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 smooth hover:bg-slate-800/60 hover:text-slate-300">
            <Icon name="info" className="h-3.5 w-3.5" />
          </button>
          <div className="pointer-events-none absolute right-0 top-11 z-50 w-56 rounded-lg border border-slate-700 bg-[#111926] p-3 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100">
            <div className="idx mb-2 text-[8.5px] font-bold uppercase tracking-[0.16em] text-amber-500">Klaviatura</div>
            <div className="space-y-1.5">
              {[["V", "Tanlash"], ["P", "Qalam"], ["C", "Egri"], ["D", "Eskiz"], ["N", "Notch"], ["E", "O'chirish"], ["Del", "Nuqtani o'chirish"]].map(([k, n]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">{n}</span>
                  <kbd className="idx rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-semibold text-slate-300">{k}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* O'ng: koordinatalar */}
        <div className="ml-auto flex shrink-0 items-center gap-3 rounded-lg border border-slate-800/60 bg-[#111926] px-3 py-1.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500">X</span>
            <span className="idx w-8 text-right text-[11px] font-semibold text-slate-200 tnum">{Math.round(cursor.x)}</span>
          </div>
          <div className="h-3 w-px bg-slate-800" />
          <div className="flex items-center gap-1.5">
            <span className="text-[8.5px] font-bold uppercase tracking-wider text-slate-500">Y</span>
            <span className="idx w-8 text-right text-[11px] font-semibold text-slate-200 tnum">{Math.round(cursor.y)}</span>
          </div>
          <div className="h-3 w-px bg-slate-800" />
          <span className="idx text-[9px] font-semibold text-amber-500">1:1 mm</span>
        </div>
      </div>

      {/* ═══════ ASOSIY ISH MAYDONI ═══════ */}
      <div className="flex flex-1 overflow-hidden">

        {/* ——— CAD canvas ——— */}
        <div className="relative flex-1 overflow-hidden bg-[#070b12]">
          <canvas
            ref={cvRef}
            width={CW * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)}
            height={CH * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerLeave={onUp}
            onDoubleClick={onDblClick}
            className="block h-full w-full touch-none select-none"
            style={{ cursor: tool === "pointer" ? "default" : "crosshair" }}
          />

          {/* Yuqori chap overlay */}
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            <span className="idx flex items-center gap-1.5 rounded-md border border-slate-800/80 bg-[#0b111c]/90 px-2 py-1 text-[9.5px] font-medium text-slate-400 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 led" />
              CAD v2.0
            </span>
            {sp && (
              <span className="idx flex items-center gap-1.5 rounded-md border border-slate-800/80 bg-[#0b111c]/90 px-2 py-1 text-[9.5px] font-medium text-amber-400 backdrop-blur">
                {sp.label}
              </span>
            )}
            <span className="idx rounded-md border border-slate-800/80 bg-[#0b111c]/90 px-2 py-1 text-[9.5px] font-medium text-slate-500 backdrop-blur">
              {sp ? `${sp.anchors.length} nuqta` : `${store.pieces.length} bo'lak`}
            </span>
          </div>

          {/* Past overlay — asbob yordami */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-slate-800/60 bg-[#0b111c]/92 px-3 py-1.5 backdrop-blur">
            <span className="idx text-[9px] text-slate-500">
              {tool === "pointer" ? "Bo'lak yoki nuqtani tortib ko'chiring"
                : tool === "pen" ? "Bosing — nuqta qo'yiladi · Ikki marta bosing — yopiladi"
                : tool === "curve" ? "Bosing — egri nuqta · Ikki marta — yopiladi"
                : tool === "draw" ? "Erkin chizing — 3D matoda darhol ko'rinadi"
                : tool === "notch" ? "Nuqtaga bosing — tikuv nishoni"
                : "Chiziq yaqinidan bosing — o'chiriladi"}
            </span>
            <span className="idx hidden shrink-0 text-[9px] text-slate-600 sm:inline">
              {CW} × {CH} mm · snap {SNAP} mm
            </span>
          </div>
        </div>

        {/* ——— O'ng panel ——— */}
        <aside className="flex w-[340px] shrink-0 flex-col border-l border-slate-800/80 bg-[#0b111c] dark-panel lg:w-[380px]">

          {/* 3D ko'rinish */}
          <div className="relative min-h-0 flex-[1.15] overflow-hidden border-b border-slate-800/80 bg-gradient-to-b from-[#0b111c] to-[#0f1a2b]">
            <Scene3D canvas={sharedCanvas} garment={store.garmentType} color={store.fabricColorHex} texRef={texYangilaRef} />

            <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-md border border-slate-700/60 bg-black/50 px-2 py-1 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="idx text-[9px] font-semibold uppercase tracking-wider text-slate-300">3D real vaqt</span>
            </div>

            <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-md border border-slate-700/50 bg-black/40 px-2 py-1 backdrop-blur">
              <span className="idx text-[8.5px] text-slate-400">Aylantirish: torting · Zoom: g'ildirak</span>
            </div>
          </div>

          {/* Konfiguratsiya paneli */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3.5">

            {/* Kiyim turi */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Kiyim turi</span>
                <span className="idx text-[9px] text-slate-600">{store.pieces.length} bo'lak</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(GARMENTS) as GarmentType[]).map(g => {
                  const faol = store.garmentType === g;
                  return (
                    <button
                      key={g}
                      onClick={() => store.setGarmentType(g)}
                      className={`flex h-10 flex-col items-center justify-center rounded-lg text-[10.5px] font-semibold smooth ${
                        faol
                          ? "bg-amber-500 text-[#0b111c] shadow-sm"
                          : "border border-slate-800 bg-[#111926] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {GARMENTS[g].labelUz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mato rangi */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Mato rangi</span>
                <span className="idx text-[9px] text-slate-600">{store.fabricColorName}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MATO_RANGLARI.map(r => {
                  const faol = store.fabricColorHex.toLowerCase() === r.hex.toLowerCase();
                  return (
                    <button
                      key={r.hex}
                      onClick={() => store.setFabricColor(r.hex, r.nom)}
                      title={r.nom}
                      style={{ background: r.hex }}
                      className={`h-6 w-6 rounded-md border-2 smooth ${
                        faol ? "border-amber-500 scale-110 shadow-sm" : "border-slate-700 hover:border-slate-500"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Lekalo bo'laklari — tez tanlash */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Lekalo bo'laklari</span>
                <span className="idx text-[9px] text-slate-600">{store.pieces.filter(x => x.closed).length} yopiq</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {store.pieces.map((bo_lak) => {
                  const tanlangan = store.selectedPieceId === bo_lak.id;
                  return (
                    <button
                      key={bo_lak.id}
                      onClick={() => store.selectPiece(bo_lak.id)}
                      title={`${bo_lak.label} · ${Math.round(bbox(bo_lak).w)}×${Math.round(bbox(bo_lak).h)} mm`}
                      className={`idx flex items-center gap-1 rounded-md border px-2 py-1 text-[9.5px] font-semibold smooth ${
                        tanlangan
                          ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                          : "border-slate-800 bg-[#111926] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-sm ${tanlangan ? "bg-amber-400" : bo_lak.closed ? "bg-emerald-500/70" : "bg-slate-600"}`} />
                      {bo_lak.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tanlangan bo'lak */}
            {!sp && (
              <div className="rounded-lg border border-dashed border-slate-800 bg-[#0d1420] px-3 py-2.5 text-center">
                <div className="idx text-[9px] uppercase tracking-[0.14em] text-slate-600">Bo'lak tanlanmagan</div>
                <div className="mt-1 text-[10px] leading-snug text-slate-500">
                  Chap maydonda istalgan lekalo bo'lagiga bosing
                </div>
              </div>
            )}
            {sp && (
              <div className="rounded-lg border border-slate-800 bg-[#111926] p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="idx truncate text-[10px] font-bold text-amber-400">{sp.label}</span>
                  <span className={`idx rounded px-1.5 py-0.5 text-[8.5px] font-semibold ${
                    sp.closed ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
                  }`}>
                    {sp.closed ? "Yopiq" : "Ochiq"}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[
                    { l: "Eni", v: `${Math.round(bbox(sp).w)}` },
                    { l: "Bo'yi", v: `${Math.round(bbox(sp).h)}` },
                    { l: "Chok", v: `${sp.seamAllowance}` },
                    { l: "Yuza", v: sp.closed ? `${(polygonArea(sp.anchors) / 100).toFixed(0)}` : "—" },
                  ].map(x => (
                    <div key={x.l} className="rounded bg-[#0b111c] px-1.5 py-1 text-center">
                      <div className="text-[7.5px] font-bold uppercase tracking-wider text-slate-600">{x.l}</div>
                      <div className="idx mt-0.5 text-[10.5px] font-semibold text-slate-200 tnum">{x.v}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Razmerlar */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Razmer matritsasi</span>
                <span className="idx text-[9px] font-semibold text-amber-500 tnum">{total} dona</span>
              </div>
              <div className="space-y-1">
                {SIZE_KEYS.map(sz => (
                  <div key={sz} className="flex items-center gap-2">
                    <span className="idx w-6 shrink-0 text-[9.5px] font-semibold text-slate-500">{sz}</span>
                    <input
                      type="range" min={0} max={300} value={store.sizes[sz] ?? 0}
                      onChange={e => store.setSizes({ [sz]: +e.target.value })}
                      className="h-1 flex-1 cursor-pointer accent-amber-500"
                      aria-label={`${sz} razmeri`}
                    />
                    <span className="idx w-7 shrink-0 text-right text-[10px] font-semibold text-slate-300 tnum">
                      {store.sizes[sz] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Hisob-kitob */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Hisob-kitob</span>
                <span className={`idx flex items-center gap-1 text-[8.5px] font-semibold ${
                  calcBusy ? "text-slate-500" : chiqindiNormada ? "text-emerald-400" : "text-amber-400"
                }`}>
                  {calcBusy ? (
                    <><span className="h-2 w-2 rounded-full border border-slate-600 border-t-slate-400 spin-slow" /> hisoblanmoqda</>
                  ) : (
                    <><span className={`h-1 w-1 rounded-full ${chiqindiNormada ? "bg-emerald-500" : "bg-amber-500"}`} />
                    {chiqindiNormada ? "norma ichida" : "normadan yuqori"}</>
                  )}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { l: "Mato", v: calcBusy ? "—" : `${(ml?.meters ?? 0).toFixed(1)}`, u: "m", tone: "text-slate-100" },
                  { l: "Chiqindi", v: calcBusy ? "—" : `${(ml?.wastePct ?? 0).toFixed(1)}`, u: "%", tone: chiqindiNormada ? "text-emerald-400" : "text-amber-400" },
                  { l: "Tannarx", v: calcBusy ? "—" : `${((ml?.perUnit ?? 0) / 1000).toFixed(0)}`, u: "k", tone: "text-slate-100" },
                ].map(x => (
                  <div key={x.l} className="rounded-lg border border-slate-800 bg-[#111926] px-2 py-1.5">
                    <div className="text-[7.5px] font-bold uppercase tracking-wider text-slate-600">{x.l}</div>
                    <div className={`idx mt-0.5 flex items-baseline gap-0.5 text-[14px] font-semibold tnum ${x.tone}`}>
                      {x.v}<span className="text-[8.5px] font-normal text-slate-500">{x.u}</span>
                    </div>
                  </div>
                ))}
              </div>
              {!calcBusy && ml && (
                <div className="idx mt-1.5 flex items-center justify-between rounded-md border border-slate-800/60 bg-[#0d1420] px-2 py-1 text-[8.5px] text-slate-500">
                  <span>Umumiy yuza: {maydon.toFixed(0)} sm²</span>
                  <span>{ml.isWithinNorm ? "✓ optimal" : "⚠ tekshirish"}</span>
                </div>
              )}
            </div>

            {/* Saqlash */}
            <Btn
              variant="gold"
              className="w-full"
              onClick={() => {
                if (!total) {
                  ui.toast("Razmer tanlanmagan", "Kamida bitta razmer kiriting", "warn");
                  return;
                }
                /* TODO (Faza 3): backend ulanganda loyiha serverga yoziladi.
                   Hozircha kod faqat qoralama identifikatori — serverda saqlanmaydi. */
                ui.toast(`Qoralama: ${generateProjectCode()}`, `${total} dona · ${store.fabricColorName} — server sinxroni backend ulangach`, "ok");
              }}
              disabled={!total}
            >
              <Icon name="save" className="h-3.5 w-3.5" />
              Loyihani saqlash
            </Btn>
          </div>
        </aside>
      </div>
    </div>
  );
}
