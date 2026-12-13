import type { PatternPiece, GarmentType } from "../types";

let _id = 1;
const uid = (prefix: string) => `${prefix}_${_id++}`;

function frontTshirt(): PatternPiece {
  return {
    id: "front", label: "FRONT", closed: true,
    fill: "rgba(15,76,92,0.10)", ox: 60, oy: 60,
    rotation: 0, seamAllowance: 10, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 200, y: 40 },
      { id: uid("a"), x: 80, y: 68, cpOut: { x: 60, y: 90 } },
      { id: uid("a"), x: 40, y: 200, cpIn: { x: 50, y: 155 } },
      { id: uid("a"), x: 58, y: 278, notch: true },
      { id: uid("a"), x: 98, y: 268 },
      { id: uid("a"), x: 88, y: 590 },
      { id: uid("a"), x: 78, y: 695 },
      { id: uid("a"), x: 338, y: 695 },
      { id: uid("a"), x: 328, y: 590 },
      { id: uid("a"), x: 318, y: 268 },
      { id: uid("a"), x: 358, y: 278, notch: true },
      { id: uid("a"), x: 376, y: 200, cpIn: { x: 368, y: 155 } },
      { id: uid("a"), x: 336, y: 68, cpOut: { x: 356, y: 90 } },
      { id: uid("a"), x: 216, y: 40 },
    ],
  };
}

function backTshirt(): PatternPiece {
  return {
    ...frontTshirt(),
    id: "back", label: "BACK",
    fill: "rgba(22,105,122,0.10)", ox: 490, oy: 60,
  };
}

function sleeveL(garment: GarmentType): PatternPiece {
  const h = garment === "jacket" ? 1.5 : garment === "shirt" ? 1.2 : 1.0;
  return {
    id: "sleeve_l", label: "SLEEVE L", closed: true,
    fill: "rgba(217,119,6,0.10)", ox: 940, oy: 60,
    rotation: 0, seamAllowance: 8, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 105, y: 20, cpOut: { x: 55, y: 42 } },
      { id: uid("a"), x: 12, y: 140 * h, cpIn: { x: 22, y: 82 * h } },
      { id: uid("a"), x: 22, y: 390 * h },
      { id: uid("a"), x: 198, y: 390 * h },
      { id: uid("a"), x: 208, y: 140 * h, cpIn: { x: 198, y: 82 * h }, cpOut: { x: 198, y: 82 * h } },
      { id: uid("a"), x: 118, y: 20, cpIn: { x: 168, y: 42 } },
    ],
  };
}

function sleeveR(garment: GarmentType): PatternPiece {
  return {
    ...sleeveL(garment),
    id: "sleeve_r", label: "SLEEVE R",
    ox: 940, oy: sleeveL(garment).oy + 450,
  };
}

function collarPiece(): PatternPiece {
  return {
    id: "collar", label: "COLLAR", closed: true,
    fill: "rgba(100,116,139,0.10)", ox: 1200, oy: 60,
    rotation: 0, seamAllowance: 6, grainAngle: 90,
    anchors: [
      { id: uid("a"), x: 0, y: 25 },
      { id: uid("a"), x: 25, y: 0 },
      { id: uid("a"), x: 180, y: 0 },
      { id: uid("a"), x: 200, y: 25 },
      { id: uid("a"), x: 180, y: 55 },
      { id: uid("a"), x: 25, y: 55 },
    ],
  };
}

function cuff(side: "L" | "R", ox: number): PatternPiece {
  return {
    id: `cuff_${side.toLowerCase()}`, label: `CUFF ${side}`, closed: true,
    fill: "rgba(100,116,139,0.10)", ox, oy: 420,
    rotation: 0, seamAllowance: 6, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 0, y: 0 },
      { id: uid("a"), x: 150, y: 0 },
      { id: uid("a"), x: 150, y: 48 },
      { id: uid("a"), x: 0, y: 48 },
    ],
  };
}

function jacketFrontL(): PatternPiece {
  return {
    id: "front_l", label: "FRONT L", closed: true,
    fill: "rgba(15,76,92,0.10)", ox: 60, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 180, y: 30 },
      { id: uid("a"), x: 60, y: 55, cpOut: { x: 40, y: 80 } },
      { id: uid("a"), x: 20, y: 180, cpIn: { x: 30, y: 130 } },
      { id: uid("a"), x: 40, y: 300, notch: true },
      { id: uid("a"), x: 70, y: 290 },
      { id: uid("a"), x: 60, y: 650 },
      { id: uid("a"), x: 50, y: 800 },
      { id: uid("a"), x: 230, y: 800 },
      { id: uid("a"), x: 220, y: 650 },
      { id: uid("a"), x: 210, y: 290 },
      { id: uid("a"), x: 230, y: 300, notch: true },
      { id: uid("a"), x: 240, y: 180, cpIn: { x: 232, y: 130 } },
      { id: uid("a"), x: 200, y: 55, cpOut: { x: 220, y: 80 } },
    ],
  };
}

function jacketFrontR(): PatternPiece {
  return { ...jacketFrontL(), id: "front_r", label: "FRONT R", ox: 420, oy: 60 };
}

function jacketBack(): PatternPiece {
  return {
    id: "back", label: "BACK", closed: true,
    fill: "rgba(22,105,122,0.10)", ox: 790, oy: 60,
    rotation: 0, seamAllowance: 12, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 230, y: 30 },
      { id: uid("a"), x: 60, y: 55 },
      { id: uid("a"), x: 20, y: 180 },
      { id: uid("a"), x: 40, y: 300, notch: true },
      { id: uid("a"), x: 60, y: 800 },
      { id: uid("a"), x: 400, y: 800 },
      { id: uid("a"), x: 420, y: 300, notch: true },
      { id: uid("a"), x: 440, y: 180 },
      { id: uid("a"), x: 400, y: 55 },
      { id: uid("a"), x: 250, y: 30 },
    ],
  };
}

function lining(): PatternPiece {
  return {
    id: "lining", label: "LINING", closed: true,
    fill: "rgba(148,163,184,0.08)", ox: 1300, oy: 60,
    rotation: 0, seamAllowance: 10, grainAngle: 0,
    anchors: [
      { id: uid("a"), x: 0, y: 0 }, { id: uid("a"), x: 230, y: 0 },
      { id: uid("a"), x: 230, y: 740 }, { id: uid("a"), x: 0, y: 740 },
    ],
  };
}

export function defaultPieces(garment: GarmentType): PatternPiece[] {
  switch (garment) {
    case "tshirt":
      return [frontTshirt(), backTshirt(), sleeveL("tshirt"), sleeveR("tshirt"), collarPiece()];
    case "shirt":
      return [frontTshirt(), backTshirt(), sleeveL("shirt"), sleeveR("shirt"), collarPiece(), cuff("L", 1200), cuff("R", 1370)];
    case "jacket":
      return [jacketFrontL(), jacketFrontR(), jacketBack(), sleeveL("jacket"), sleeveR("jacket"), lining(), collarPiece()];
  }
}
