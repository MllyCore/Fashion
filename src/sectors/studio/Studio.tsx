/**
 * TexFlow CAD Studio — Pro Station
 */

import { Component, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import * as THREE from "three";
import { useStudioStore, totalUnits } from "../../store/useStudioStore";
import { useUIStore } from "../../store/useUIStore";
import { calculate, generateProjectCode } from "../../services/api";
import type { GarmentType, AnchorPoint, PatternPiece, Vec2 } from "../../types";
import { GARMENTS, SIZE_KEYS } from "../../types";
import { Btn, Badge } from "../../components/ui";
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

function drawPiece(ctx: CanvasRenderingContext2D, p: PatternPiece, sel: boolean, selA: number, showSA: boolean) {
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
  ctx.restore();
}

function build3D(type: GarmentType, color: string, tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group(); const H = type === "jacket" ? 2.5 : type === "shirt" ? 2.0 : 1.6;
  const tR = 0.54, bR = type === "jacket" ? 0.51 : 0.54;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(color).multiplyScalar(1.02), roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide });
  const mMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.3, metalness: 0.6 });
  const tp: THREE.Vector2[] = [];
  for (let i = 0; i <= 60; i++) { const t = i/60; let r; if(t<0.12) r=0.48-0.04*(t/0.12); else if(t<0.45) r=0.44-0.14*((t-0.12)/0.33); else r=0.30+0.22*((t-0.45)/0.55); tp.push(new THREE.Vector2(r,(1-t)*2.8-1.2)); }
  g.add(Object.assign(new THREE.Mesh(new THREE.LatheGeometry(tp, 80), mMat), { castShadow: true }));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), mMat); head.position.y = 1.9; head.scale.set(0.9, 1.3, 1.1); g.add(head);
  const bp: THREE.Vector2[] = [];
  for (let i = 0; i <= 60; i++) { const t = i/60; let r; if(t<0.12) r=tR+0.04-(tR+0.04-0.46)*(t/0.12); else if(t<0.45) r=0.46-0.34*((t-0.12)/0.33); else r=0.34+(bR+0.04-0.34)*((t-0.45)/0.55); r+=Math.sin(t*Math.PI*12)*0.0012; bp.push(new THREE.Vector2(r+0.02,(1-t)*H-H*0.4)); }
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(bp, 80), mat); bodyMesh.castShadow = true; g.add(bodyMesh);
  const sLen = type === "tshirt" ? 0.5 : type === "shirt" ? 1.1 : 1.2;
  [-1,1].forEach(side => { const sp: THREE.Vector2[]=[]; for(let i=0;i<=32;i++){ const t=i/32; sp.push(new THREE.Vector2(0.18+0.02*(1-t)-t*0.04,t*sLen)); } const s = new THREE.Mesh(new THREE.LatheGeometry(sp,32), mat); s.position.set(side*(tR+0.08),H*0.58,0); s.rotation.z=side*0.45; s.castShadow=true; g.add(s); });
  return g;
}

/* Keeps a WebGL failure inside the 3D panel instead of blanking the whole page. */
class Scene3DBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="flex h-full w-full items-center justify-center px-6 text-center text-[11px] font-bold uppercase tracking-widest text-slate-500">3D render unavailable — WebGL is not supported in this browser</div>;
    return this.props.children;
  }
}

function Scene3D({ canvas, garment, color }: { canvas: HTMLCanvasElement; garment: GarmentType; color: string }) {
  const host = useRef<HTMLDivElement>(null);
  const S = useRef<{ r?: THREE.WebGLRenderer; sc?: THREE.Scene; cam?: THREE.PerspectiveCamera; grp?: THREE.Group; tex?: THREE.CanvasTexture; raf?: number; ry: number; rx: number; ty: number; tx: number; drag: boolean; zoom: number; tz: number }>({ ry: -0.5, rx: 0.1, ty: -0.5, tx: 0.1, drag: false, zoom: 4.5, tz: 4.5 });
  useEffect(() => {
    const el = host.current; if (!el) return;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(el.clientWidth, el.clientHeight);
    r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.35; el.appendChild(r.domElement);
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, el.clientWidth / el.clientHeight, 0.1, 100); cam.position.set(0, 0.2, 4.5);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 1.4));
    const keyLight = new THREE.DirectionalLight(0xffffff, 4.0); keyLight.position.set(5, 12, 8); keyLight.castShadow = true; sc.add(keyLight);
    const fillLight = new THREE.PointLight(0x3b82f6, 3, 20); fillLight.position.set(-8, 6, -8); sc.add(fillLight);
    const rimLight = new THREE.PointLight(0xffedd5, 1.8, 15); rimLight.position.set(-10, 4, 10); sc.add(rimLight);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = r.capabilities.getMaxAnisotropy();
    const s = S.current; s.r = r; s.sc = sc; s.cam = cam; s.tex = tex;
    const dom = r.domElement;
    const pd = (e: PointerEvent) => { s.drag = true; dom.setPointerCapture(e.pointerId); dom.style.cursor = "grabbing"; };
    const pm = (e: PointerEvent) => { if (!s.drag) return; s.ty += e.movementX * 0.006; s.tx = Math.max(-0.5, Math.min(0.5, s.tx + e.movementY * 0.004)); };
    const pu = () => { s.drag = false; dom.style.cursor = "grab"; };
    const wh = (e: WheelEvent) => { e.preventDefault(); s.tz = Math.max(3.0, Math.min(8.0, s.tz + e.deltaY * 0.003)); };
    dom.addEventListener("pointerdown", pd); dom.addEventListener("pointermove", pm); dom.addEventListener("pointerup", pu); dom.addEventListener("wheel", wh, { passive: false });
    const ro = new ResizeObserver(() => { r.setSize(el.clientWidth, el.clientHeight, false); cam.aspect = el.clientWidth / Math.max(el.clientHeight, 1); cam.updateProjectionMatrix(); }); ro.observe(el);
    const clk = new THREE.Clock();
    const loop = () => { s.raf = requestAnimationFrame(loop); if (!s.drag) s.ty += clk.getDelta() * 0.1; s.ry += (s.ty - s.ry) * 0.08; s.rx += (s.tx - s.rx) * 0.08; s.zoom += (s.tz - s.zoom) * 0.08; if (s.grp) { s.grp.rotation.y = s.ry; s.grp.rotation.x = s.rx; s.grp.position.y = Math.sin(clk.getElapsedTime() * 0.6) * 0.03; } if (s.tex) s.tex.needsUpdate = true; cam.position.z = s.zoom; r.render(sc, cam); };
    loop(); return () => { cancelAnimationFrame(s.raf!); ro.disconnect(); tex.dispose(); r.dispose(); dom.remove(); };
  }, [canvas]);
  useEffect(() => { const s = S.current; if (!s.sc || !s.tex) return; if (s.grp) { s.sc.remove(s.grp); s.grp.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); }); } s.grp = build3D(garment, color, s.tex); s.sc.add(s.grp); }, [garment, color]);
  return <div ref={host} className="h-full w-full" />;
}

export function Studio() {
  const store = useStudioStore(); const ui = useUIStore();
  const [tool, setTool] = useState<ToolId>("pointer"); const [drawColor, setDrawColor] = useState(DRAW_COLORS[0]); const [drawSize, setDrawSize] = useState(4); const [cursor, setCursor] = useState<Vec2>({ x: 0, y: 0 });
  const cvRef = useRef<HTMLCanvasElement>(null); const dragRef = useRef<{ kind: "piece" | "anchor" | "cpIn" | "cpOut" | "penDrag"; pieceId: string; anchorIdx: number; startMouse: Vec2; startVal: Vec2 } | null>(null); const freeRef = useRef<{ pts: Vec2[] } | null>(null); const uidRef = useRef(Date.now());
  const [sharedCanvas] = useState(() => { const c = document.createElement("canvas"); c.width = TX; c.height = TX; return c; });
  const [fabricImg, setFabricImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => { const img = new Image(); img.crossOrigin = "anonymous"; img.onload = () => setFabricImg(img); img.src = fabricUrl; }, []);
  const bake = useCallback(() => {
    const ctx = sharedCanvas.getContext("2d")!; ctx.fillStyle = store.fabricColorHex; ctx.fillRect(0, 0, TX, TX);
    if (fabricImg) { ctx.save(); ctx.globalAlpha = 0.15; ctx.globalCompositeOperation = "multiply"; const tw = fabricImg.width * 2, th = fabricImg.height * 2; for (let x = 0; x < TX; x += tw) for (let y = 0; y < TX; y += th) ctx.drawImage(fabricImg, x, y, tw, th); ctx.restore(); }
    const cv = cvRef.current; if (cv) { ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, TX, TX); }
  }, [sharedCanvas, store.fabricColorHex, fabricImg]);
  const repaint = useCallback(() => {
    const cv = cvRef.current; if (!cv) return; const ctx = cv.getContext("2d")!; const dpr = window.devicePixelRatio || 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = "#020617"; ctx.fillRect(0, 0, CW, CH);
    if (store.showGrid) { ctx.strokeStyle = "rgba(148, 163, 184, 0.03)"; ctx.lineWidth = 0.5; for (let x = 0; x <= CW; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CH); ctx.stroke(); } for (let y = 0; y <= CH; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CW, y); ctx.stroke(); } }
    store.strokes.forEach(s => { if (s.points.length < 2) return; ctx.save(); ctx.strokeStyle = s.color; ctx.lineWidth = s.width; ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(s.points[0].x, s.points[0].y); s.points.forEach(p => ctx.lineTo(p.x, p.y)); ctx.stroke(); ctx.restore(); });
    store.pieces.forEach(p => drawPiece(ctx, p, store.selectedPieceId === p.id, store.selectedPieceId === p.id ? store.selectedAnchorIdx : -1, store.showSeamAllowance));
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
      for (let i = store.pieces.length - 1; i >= 0; i--) { const p = store.pieces[i]; const b = bbox(p); if (pt.x >= p.ox + b.x0 - 10 && pt.x <= p.ox + b.x1 + 10 && pt.y >= p.oy + b.y0 - 10 && pt.y <= p.oy + b.y1 + 40) { store.selectPiece(p.id); dragRef.current = { kind: "piece", pieceId: p.id, anchorIdx: 0, startMouse: pt, startVal: { x: p.ox, y: p.oy } }; return; } }
      store.selectPiece(null); return;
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
  useEffect(() => { store.setCalcResult(null, true); const t = setTimeout(() => { const area = totalPieceArea(store.pieces); calculate({ garmentType: store.garmentType, sizes: store.sizes, pieceCount: store.pieces.length, complexity: Math.min(1, area * 20 + store.strokes.length / 15) }).then(r => store.setCalcResult(r, false)); }, 400); return () => clearTimeout(t); }, [store.garmentType, store.sizes, store.pieces, store.strokes.length]);
  const { calcResult: ml, calcBusy } = store; const sp = store.pieces.find(p => p.id === store.selectedPieceId); const total = totalUnits(store.sizes);
  return (
    <div className="flex h-[calc(100vh-160px)] min-h-[640px] flex-col overflow-hidden rounded-[32px] border border-slate-800 bg-[#020617] shadow-2xl animate-fade-in">
      <div className="flex h-20 shrink-0 items-center gap-6 border-b border-slate-800/40 bg-slate-900/10 px-8 backdrop-blur-2xl">
        <div className="flex items-center gap-2 bg-slate-950/60 p-2 rounded-2xl border border-slate-800/50">
          {TOOLS.map(t => (
            <button key={t.id} onClick={() => setTool(t.id)} className={`group relative flex h-11 w-11 items-center justify-center rounded-xl transition-pro ${tool === t.id ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20" : "text-slate-500 hover:bg-slate-800"}`}>
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.d} /></svg>
              <div className="pointer-events-none absolute -bottom-10 left-1/2 z-[100] -translate-x-1/2 scale-90 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2 text-[10px] font-black text-slate-100 opacity-0 shadow-2xl transition-all group-hover:scale-100 group-hover:opacity-100 border border-slate-700 uppercase tracking-widest">{t.label}</div>
            </button>
          ))}
        </div>
        <div className="h-8 w-px bg-slate-800/60" />
        {tool === "draw" && (<div className="flex items-center gap-4">
          <div className="flex gap-2 items-center bg-slate-950/60 p-2 rounded-2xl border border-slate-800/50">
            {DRAW_COLORS.map(c => (<button key={c} onClick={() => setDrawColor(c)} className={`h-7 w-7 rounded-full border-2 transition-pro ${drawColor === c ? "border-white scale-110 shadow-lg" : "border-slate-800 hover:border-slate-600"}`} style={{ background: c }} />))}
          </div>
          <div className="flex items-center gap-4 bg-slate-950/60 px-6 py-3 rounded-2xl border border-slate-800/50">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-tighter">Width</span>
            <input type="range" min={1} max={40} value={drawSize} onChange={e => setDrawSize(+e.target.value)} className="h-1 w-28 cursor-pointer accent-amber-500" />
            <span className="idx w-8 text-right text-[14px] font-black text-amber-500 tnum">{drawSize}</span>
          </div>
        </div>)}
        <div className="flex gap-1 bg-slate-950/60 p-2 rounded-2xl border border-slate-800/50">
          {[{ label: "SA", on: store.showSeamAllowance, fn: store.toggleSeam }, { label: "Grain", on: store.showGrainlines, fn: store.toggleGrain }, { label: "Grid", on: store.showGrid, fn: store.toggleGrid }].map(t => (
            <button key={t.label} onClick={t.fn} className={`h-10 rounded-xl px-5 text-[10px] font-black uppercase tracking-[0.25em] transition-pro ${t.on ? "bg-slate-800 text-amber-400" : "text-slate-600 hover:bg-slate-800/50"}`}>{t.label}</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-6 bg-slate-950/60 px-6 py-3 rounded-2xl border border-slate-800/80">
          <div className="flex gap-6">
            <div className="flex flex-col"><span className="text-[9px] font-black text-slate-600 uppercase tracking-widest leading-none">Global X</span><span className="idx text-[15px] font-black text-slate-100 tnum mt-1 leading-none">{Math.round(cursor.x)}</span></div>
            <div className="flex flex-col border-l border-slate-800 pl-6"><span className="text-[9px] font-black text-slate-600 uppercase tracking-widest leading-none">Global Y</span><span className="idx text-[15px] font-black text-slate-100 tnum mt-1 leading-none">{Math.round(cursor.y)}</span></div>
          </div>
        </div>
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="relative flex-1 overflow-hidden bg-[#020617]">
          <canvas ref={cvRef} width={CW * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)} height={CH * (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1)} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onDoubleClick={onDblClick} className="block h-full w-full touch-none select-none" style={{ cursor: tool === "pointer" ? "default" : "crosshair" }} />
          <div className="pointer-events-none absolute left-6 top-6"><Badge className="bg-slate-900/80 border-slate-800 text-slate-400 py-2 px-4 shadow-2xl backdrop-blur-xl"><span className="h-1.5 w-1.5 rounded-full bg-gold led mr-2" /> Elite CAD v2.0</Badge></div>
        </div>
        <div className="flex w-96 shrink-0 flex-col border-l border-slate-800/50 bg-[#020617] dark-panel">
          <div className="relative h-1/2 overflow-hidden bg-gradient-to-b from-[#020617] to-[#0f172a]"><Scene3DBoundary><Scene3D canvas={sharedCanvas} garment={store.garmentType} color={store.fabricColorHex} /><div className="absolute top-4 left-4"><Badge className="bg-slate-950/60 text-emerald-400 border-emerald-500/20 px-3 py-1.5 backdrop-blur-md"><span className="h-1 w-1 rounded-full bg-emerald-500 mr-2 shadow-[0_0_10px_#10b981]" /> 3D RENDER ACTIVE</Badge></div></Scene3DBoundary></div>
          <div className="flex-1 overflow-y-auto p-8 space-y-6">
            <div className="space-y-4"><div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Garment System</div><div className="grid grid-cols-3 gap-2">{(Object.keys(GARMENTS) as GarmentType[]).map(g => (<button key={g} onClick={() => store.setGarmentType(g)} className={`h-12 rounded-2xl text-[11px] font-black transition-pro uppercase tracking-tighter ${store.garmentType === g ? "bg-slate-100 text-slate-950 shadow-pro" : "bg-slate-900/50 text-slate-500 hover:bg-slate-800"}`}>{GARMENTS[g].labelUz}</button>))}</div></div>
            {sp && (<div className="animate-slide-up rounded-3xl bg-slate-900/40 p-6 border border-slate-800/50 shadow-2xl"><div className="flex justify-between items-center mb-4 border-b border-slate-800/50 pb-3"><div className="text-[12px] font-black text-amber-500 uppercase tracking-widest">{sp.label}</div><div className="idx text-[10px] font-bold text-slate-500">PROPERTIES</div></div><div className="grid grid-cols-2 gap-3">{[ { l: "WIDTH", v: `${Math.round(bbox(sp).w)}mm` }, { l: "HEIGHT", v: `${Math.round(bbox(sp).h)}mm` }, { l: "ALLOWANCE", v: `${sp.seamAllowance}mm` }, { l: "SURFACE", v: sp.closed ? `${(polygonArea(sp.anchors) / 10000).toFixed(0)} cm²` : "DRAFT" } ].map(x => (<div key={x.l} className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800/30"><div className="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-1">{x.l}</div><div className="text-slate-100 text-[14px] font-black tnum">{x.v}</div></div>))}</div></div>)}
            <div className="space-y-4"><div className="flex justify-between items-center"><div className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Size Matrix</div><div className="idx text-[12px] font-black text-amber-500 tnum">{total} UNITS</div></div><div className="space-y-2">{SIZE_KEYS.map(sz => (<div key={sz} className="flex items-center gap-4"><span className="idx w-8 text-[11px] font-black text-slate-600 tracking-tighter">{sz}</span><input type="range" min={0} max={300} value={store.sizes[sz] ?? 0} onChange={e => store.setSizes({ [sz]: +e.target.value })} className="h-1 flex-1 accent-amber-500" /><span className="idx w-10 text-right text-[13px] font-black text-slate-200 tnum">{store.sizes[sz] ?? 0}</span></div>))}</div></div>
            <div className="grid grid-cols-3 gap-2 pt-4">{[ { l: "Fabric", v: calcBusy ? "…" : `${ml?.meters.toFixed(1) ?? 0}m` }, { l: "Waste", v: calcBusy ? "…" : `${ml?.wastePct.toFixed(1) ?? 0}%` }, { l: "Estimate", v: calcBusy ? "…" : `${((ml?.perUnit ?? 0) / 1000).toFixed(0)}k` } ].map(x => (<div key={x.l} className="rounded-2xl bg-slate-900/60 p-4 border border-slate-800/40 shadow-inner"><div className="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-1">{x.l}</div><div className="idx text-[16px] font-black text-slate-100 tnum leading-none">{x.v}</div></div>))}</div>
            <Btn variant="gold" className="w-full h-14 shadow-pro hover:scale-[1.02] active:scale-[0.98]" onClick={() => ui.toast(generateProjectCode()+" SAVED", "Master project initialized.", "ok")}>INITIALIZE PRODUCTION</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
