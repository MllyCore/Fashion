#!/usr/bin/env node
/**
 * ATELIER.OS — Import parser testi
 * SVG path va DXF parserlarini tekshiradi (CI uchun).
 */
import { svgPathAjrat, dxfAjrat, normalizatsiya } from '../src/studio/lib/import.ts';

let ok = 0, fail = 0;
const t = (nom, shart, qoshimcha = '') => {
  if (shart) { ok++; console.log(`✅ ${nom} ${qoshimcha}`); }
  else { fail++; console.log(`❌ ${nom} ${qoshimcha}`); }
};

/* ── SVG path ── */
const rect = svgPathAjrat('M 20 20 L 180 20 L 180 180 L 20 180 Z');
t('SVG: to\'rtburchak', rect.length === 1 && rect[0].anchors.length === 4 && rect[0].closed);

const bez = svgPathAjrat('M 50 50 C 70 30, 100 30, 120 50 L 120 90 Z');
t('SVG: kubik Bezier', bez.length === 1 && !!bez[0].anchors[0].cpOut && !!bez[0].anchors[1]?.cpIn);

const quad = svgPathAjrat('M 0 0 Q 50 100 100 0 Z');
t('SVG: kvadratik', quad.length === 1 && quad[0].closed);

const multi = svgPathAjrat('M 0 0 L 10 0 L 10 10 Z M 20 20 L 30 20 L 30 30 Z');
t('SVG: ikki subpath', multi.length === 2);

const rel = svgPathAjrat('m 0 0 l 10 0 l 0 10 z');
t('SVG: nisbiy koordinata', rel.length === 1 && rel[0].anchors.length === 3);

const hv = svgPathAjrat('M 0 0 H 100 V 100 H 0 Z');
t('SVG: H/V buyruqlari', hv.length === 1 && hv[0].anchors.length === 4);

const tr = svgPathAjrat('M 0 0 L 10 0 L 10 10 Z', 'translate(100,50)');
t('SVG: transform', tr[0].anchors[0].x === 100 && tr[0].anchors[0].y === 50);

const arc = svgPathAjrat('M 0 0 A 50 50 0 0 1 100 0');
t('SVG: yoy (A)', arc.length === 1 && arc[0].anchors.length >= 2);

/* ── DXF ── */
const dxf = `0
SECTION
0
LWPOLYLINE
8
layer1
90
4
70
1
10
0
20
0
10
100
20
0
10
100
20
100
10
0
20
100
0
LINE
8
layer2
10
10
20
10
11
90
21
90
0
CIRCLE
8
c1
10
50
20
50
40
25
0
EOF`;
const d = dxfAjrat(dxf);
t('DXF: 3 obyekt', d.length === 3, `(${d.length})`);
t('DXF: LWPOLYLINE yopiq', d[0]?.closed === true && d[0]?.anchors.length === 4);
t('DXF: LINE 2 nuqta', d[1]?.anchors.length === 2 && d[1]?.closed === false);
t('DXF: CIRCLE 4 nuqta', d[2]?.anchors.length === 4 && d[2]?.closed === true);

/* ── Normalizatsiya ── */
const pieces = svgPathAjrat('M 20 20 L 180 20 L 180 180 L 20 180 Z').map((sp, i) => ({
  id: `p${i}`, label: 'TEST', closed: true, fill: '#000', ox: 0, oy: 0,
  rotation: 0, seamAllowance: 10, grainAngle: 0, anchors: sp.anchors,
}));
const olcham = normalizatsiya(pieces);
t('Normalizatsiya: 700×700', olcham.w === 700 && olcham.h === 700, `(${olcham.w}×${olcham.h})`);
t('Normalizatsiya: markazga', pieces[0].anchors[0].x >= 0 && pieces[0].anchors[0].y >= 0);

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
