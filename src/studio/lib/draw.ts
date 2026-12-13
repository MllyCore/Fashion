/**
 * ATELIER.OS Studio — Chizish
 * ============================
 * 2D canvas ustida lekalo bo'laklarini render qilish.
 */

import type { AnchorPoint, PatternPiece } from "../../shared/types.ts";
import { bbox } from "./geometry.ts";

/** Anchor'lar bo'yicha yo'l chizish (Bezier bilan) */
export function tracePath(ctx: CanvasRenderingContext2D, anchors: AnchorPoint[], closed: boolean) {
  if (!Array.isArray(anchors) || anchors.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(anchors[0].x, anchors[0].y);
  for (let i = 1; i < anchors.length; i++) {
    const prev = anchors[i - 1], cur = anchors[i];
    if (prev.cpOut && cur.cpIn) {
      ctx.bezierCurveTo(prev.cpOut.x, prev.cpOut.y, cur.cpIn.x, cur.cpIn.y, cur.x, cur.y);
    } else {
      ctx.lineTo(cur.x, cur.y);
    }
  }
  if (closed && anchors.length > 2) ctx.closePath();
}

/** Bitta lekalo bo'lagini chizish */
export function drawPiece(
  ctx: CanvasRenderingContext2D,
  p: PatternPiece,
  sel: boolean,
  selA: number,
  showSA: boolean,
) {
  /* Himoya: buzuq bo'lak sahifani yiqitmasin */
  if (!p || !Array.isArray(p.anchors) || p.anchors.length < 2) return;
  ctx.save();
  ctx.translate(p.ox, p.oy);
  if (p.rotation) {
    const rb = bbox(p);
    ctx.translate(rb.cx, rb.cy);
    ctx.rotate((p.rotation * Math.PI) / 180);
    ctx.translate(-rb.cx, -rb.cy);
  }

  tracePath(ctx, p.anchors, p.closed);
  ctx.fillStyle = sel ? "rgba(15, 76, 92, 0.07)" : p.fill;
  ctx.fill();

  if (showSA && p.closed && p.seamAllowance > 0) {
    const b = bbox(p);
    const sx = (b.w + p.seamAllowance * 2) / Math.max(b.w, 1);
    const sy = (b.h + p.seamAllowance * 2) / Math.max(b.h, 1);
    ctx.save();
    ctx.translate(b.cx, b.cy); ctx.scale(sx, sy); ctx.translate(-b.cx, -b.cy);
    tracePath(ctx, p.anchors, true);
    ctx.strokeStyle = "rgba(20,22,26,0.18)";
    ctx.lineWidth = 0.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
  }

  tracePath(ctx, p.anchors, p.closed);
  ctx.strokeStyle = sel ? "#0f4c5c" : "rgba(20,22,26,0.42)";
  ctx.lineWidth = sel ? 2 : 1;
  ctx.stroke();

  p.anchors.forEach((a, i) => {
    const isSel = sel && selA === i;
    const sz = isSel ? 4 : 2.5;
    ctx.fillStyle = isSel ? "#0f4c5c" : a.notch ? "#b3261e" : "rgba(20,22,26,0.35)";
    if (isSel) {
      ctx.beginPath(); ctx.arc(a.x, a.y, sz, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillRect(a.x - sz, a.y - sz, sz * 2, sz * 2);
    }
    if (sel && (a.cpIn || a.cpOut)) {
      ctx.strokeStyle = "rgba(15,76,92,0.45)";
      ctx.lineWidth = 1;
      if (a.cpIn) {
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.cpIn.x, a.cpIn.y); ctx.stroke();
        ctx.fillStyle = "#0f4c5c"; ctx.beginPath(); ctx.arc(a.cpIn.x, a.cpIn.y, 3, 0, Math.PI * 2); ctx.fill();
      }
      if (a.cpOut) {
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.cpOut.x, a.cpOut.y); ctx.stroke();
        ctx.fillStyle = "#0f4c5c"; ctx.beginPath(); ctx.arc(a.cpOut.x, a.cpOut.y, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  });

  const b = bbox(p);
  ctx.fillStyle = sel ? "#0f4c5c" : "#6b7076";
  ctx.font = "600 10px 'Inter'";
  ctx.textAlign = "center";
  ctx.fillText(p.label.toUpperCase(), b.cx, b.y1 + 18);
  ctx.restore();
}
