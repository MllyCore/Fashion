#!/usr/bin/env node
/**
 * ATELIER.OS — Eksport dvigateli testi
 * SVG · PDF · EPS · AI (PDF-asos) · PSD · JSON
 */
import { svgYasash, pdfYasash, epsYasash, psdYasash, EKSPORT_FORMATLAR } from '../src/studio/lib/export.ts';

let ok = 0, fail = 0;
const t = (nom, shart, qosh = '') => {
  if (shart) { ok++; console.log(`✅ ${nom} ${qosh}`); }
  else { fail++; console.log(`❌ ${nom} ${qosh}`); }
};

const opsiya = {
  w: 1800, h: 1100, miqyos: 1, fon: true, chokPaylayi: true,
  sarlavha: 'test-lekalo', kiyimTuri: 'shirt',
};

const pieces = [{
  id: 'p1', label: "OLD PANEL", closed: true,
  fill: 'rgba(15,76,92,0.06)', ox: 100, oy: 80, rotation: 0,
  seamAllowance: 10, grainAngle: 0,
  anchors: [
    { id: 'a1', x: 0, y: 0, cpOut: { x: 20, y: -20 } },
    { id: 'a2', x: 200, y: 0, cpIn: { x: 180, y: -20 } },
    { id: 'a3', x: 200, y: 300, notch: true },
    { id: 'a4', x: 0, y: 300 },
  ],
}, {
  id: 'p2', label: "YENG", closed: false,
  fill: 'rgba(15,76,92,0.06)', ox: 400, oy: 100, rotation: 30,
  seamAllowance: 8, grainAngle: 0,
  anchors: [{ id: 'b1', x: 0, y: 0 }, { id: 'b2', x: 100, y: 150 }],
}];

/* ── SVG ── */
const svg = svgYasash(pieces, opsiya);
t('SVG: XML deklaratsiya', svg.startsWith('<?xml'));
t('SVG: svg elementi', svg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
t('SVG: mm o\'lcham', svg.includes('width="1800mm" height="1100mm"'));
t('SVG: 2 ta path', (svg.match(/<path/g) || []).length >= 2);
t('SVG: kubik Bezier (C)', svg.includes(' C'));
t('SVG: yopish (Z)', svg.includes(' Z'));
t('SVG: chok paylayi dashed (4 4)', svg.includes('stroke-dasharray="4 4"'));
t('SVG: notch belgisi', svg.includes('#b3261e'));
t('SVG: obyekt nomi', svg.includes('OLD PANEL'));
t('SVG: setka (canvas uslubi)', svg.includes('rgba(20, 22, 26, 0.045)') && svg.includes('rgba(20, 22, 26, 0.075)'));
t('SVG: sarlavha', svg.includes('<title>test-lekalo</title>'));
t("SVG: toldirish (canvas p.fill)", svg.includes('fill-opacity'));
t('SVG: anchor kvadratlari (5x5)', svg.includes('width="5" height="5"'));
t('SVG: yorliq KATTA harflarda', svg.includes('>OLD PANEL<'));
t('SVG: kontur rgba(20,22,26,0.42)', svg.includes('rgba(20,22,26,0.42)'));

/* ── PDF ── */
const pdf = pdfYasash(pieces, opsiya);
const pdfMatn = new TextDecoder('latin1').decode(pdf);
t('PDF: header', pdfMatn.startsWith('%PDF-1.7'));
t('PDF: EOF', pdfMatn.trimEnd().endsWith('%%EOF'));
t('PDF: catalog', pdfMatn.includes('/Type /Catalog'));
t('PDF: page', pdfMatn.includes('/Type /Page'));
t('PDF: MediaBox', pdfMatn.includes('/MediaBox [0 0'));
t('PDF: content stream', pdfMatn.includes('stream'));
t('PDF: bezier operatori (c)', pdfMatn.includes(' c'));
t('PDF: dash (4 4 mm)', /\[[\d.]+ [\d.]+\] 0 d/.test(pdfMatn));
t('PDF: xref', pdfMatn.includes('xref'));
t('PDF: startxref', pdfMatn.includes('startxref'));
t('PDF: trailer root', pdfMatn.includes('/Root 1 0 R'));
t('PDF: Info obyekti', pdfMatn.includes('/Producer (ATELIER.OS AI Studio)'));

/* xref ofsetlari to'g'rimi */
const xrefBoshlanish = Number(pdfMatn.split('startxref')[1].trim().split('\n')[0]);
t('PDF: startxref raqam', Number.isFinite(xrefBoshlanish) && xrefBoshlanish > 0 && xrefBoshlanish < pdf.byteLength);
t('PDF: xref pozitsiyasi to\'g\'ri', pdfMatn.slice(xrefBoshlanish, xrefBoshlanish + 4) === 'xref');
t('PDF: obyekt ofsetlari', (pdfMatn.match(/^\d{10} 00000 n $/gm) || []).length === 7);

/* ── EPS ── */
const eps = epsYasash(pieces, opsiya);
t('EPS: header', eps.startsWith('%!PS-Adobe-3.0 EPSF-3.0'));
t('EPS: BoundingBox', /%%BoundingBox: 0 0 \d+ \d+/.test(eps));
t('EPS: showpage', eps.includes('showpage'));
t('EPS: moveto/lineto', eps.includes(' M') && eps.includes(' L'));
t('EPS: curveto', eps.includes(' C'));
t('EPS: closepath', eps.includes('\nZ'));
t('EPS: setdash', eps.includes('setdash'));
t('EPS: EOF', eps.trimEnd().endsWith('%%EOF'));

/* ── PSD ── */
const px = 4;
const data = new Uint8ClampedArray(px * px * 4);
for (let i = 0; i < px * px; i++) {
  data[i * 4] = 200; data[i * 4 + 1] = 100; data[i * 4 + 2] = 50; data[i * 4 + 3] = 255;
}
const psd = psdYasash({ width: px, height: px, data });
const psdDv = new DataView(psd.buffer);
const sig = String.fromCharCode(psd[0], psd[1], psd[2], psd[3]);
t('PSD: signature 8BPS', sig === '8BPS');
t('PSD: version 1', psdDv.getUint16(4) === 1);
t('PSD: channels 3', psdDv.getUint16(12) === 3);
t('PSD: height', psdDv.getUint32(14) === px);
t('PSD: width', psdDv.getUint32(18) === px);
t('PSD: depth 8', psdDv.getUint16(22) === 8);
t('PSD: color mode RGB(3)', psdDv.getUint16(24) === 3);
t('PSD: compression raw', psdDv.getUint16(38) === 0);
t('PSD: hajm to\'g\'ri', psd.byteLength === 26 + 12 + 2 + px * px * 3, `(${psd.byteLength})`);

/* ── Format reestri ── */
t('Formatlar: 12 ta', EKSPORT_FORMATLAR.length === 12, `(${EKSPORT_FORMATLAR.length})`);
t('Format: svg/pdf/eps/ai/psd bor',
  ['svg', 'pdf', 'eps', 'ai', 'psd'].every((id) => EKSPORT_FORMATLAR.some((f) => f.id === id)));
t('Format: dxf/plt/job/paket bor',
  ['dxf', 'plt', 'job', 'paket'].every((id) => EKSPORT_FORMATLAR.some((f) => f.id === id)));
t('CDR: yopiq format deb belgilangan',
  EKSPORT_FORMATLAR.find((f) => f.id === 'cdr')?.holat === "yo'q");

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
