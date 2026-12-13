/**
 * ATELIER.OS Studio — Konfiguratsiya
 * ===================================
 * Sahna o'lchamlari, asboblar ro'yxati, ranglar.
 */

export const CW = 1800;
export const CH = 1100;
export const SNAP = 10;
export const TX = 2048;

export type ToolId =
  | "pointer" | "pen" | "curve" | "draw" | "notch" | "eraser"
  | "rect" | "ellipse" | "measure";

export interface ToolMeta {
  id: ToolId;
  label: string;
  key: string;
  d: string;
}

export const TOOLS: ToolMeta[] = [
  { id: "pointer", label: "Select",  key: "V", d: "M5 3l14 8-6 2-2 6z" },
  { id: "pen",     label: "Pen",     key: "P", d: "M4 20l4-1 11-11-3-3L5 16l-1 4z" },
  { id: "curve",   label: "Curve",   key: "C", d: "M4 20Q12 4 20 20" },
  { id: "draw",    label: "Sketch",  key: "D", d: "M3 17l2-2h14l2 2v2H3zM6 5h12v10H6z" },
  { id: "notch",   label: "Notch",   key: "N", d: "M12 4v16M4 12h16" },
  { id: "eraser",  label: "Eraser",  key: "E", d: "M5 16l6-6 6 6-3 3H8zM11 10l4-4 5 5" },
  { id: "rect",    label: "Rect",    key: "R", d: "M4 5h16v14H4z" },
  { id: "ellipse", label: "Ellipse", key: "O", d: "M12 4c4.4 0 8 3.6 8 8s-3.6 8-8 8-8-3.6-8-8 3.6-8 8-8z" },
  { id: "measure", label: "Measure", key: "M", d: "M3 16L16 3l5 5L8 21l-5-5zM7 12l2 2M10 9l2 2" },
];

/** Eskiz (freehand) ranglari */
export const DRAW_COLORS = ["#14161a", "#0f4c5c", "#b45309", "#b3261e", "#3b82f6", "#15803d"];

/** Ko'rinish presetlari — 3D manequin burchagi */
export type KorinishPreset = { nom: string; y: number; x: number; id: number } | null;
