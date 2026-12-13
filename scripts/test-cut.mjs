#!/usr/bin/env node
/**
 * ATELIER.OS — Kesish fayllari testi
 * DXF R12 · HPGL/PLT · Ish varaqasi (job sheet) · Ish paketi
 */
import { dxfYasash, hpglYasash, duzlashtir } from '../src/studio/lib/cut.ts';
import { markerHisobla } from '../src/studio/lib/marker.ts';
import { jobSheetYasash, paketYasash, paketNomlari, previewSvg } from '../src/studio/lib/jobSheet.ts';
import { loyihaYasash, loyihaOchish } from '../src/studio/lib/loyiha.ts';
import { yolYasash } from '../src/studio/lib/export.ts';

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

/* ── DXF R12 ── */
const dxf = dxfYasash(pieces, opsiya);
t('DXF: SECTION/EOF', dxf.includes('0\nSECTION') && dxf.trimEnd().endsWith('0\nEOF'));
t('DXF: AC1009 (R12)', dxf.includes('9\n$ACADVER\n1\nAC1009'));
t('DXF: $INSUNITS mm', dxf.includes('9\n$INSUNITS\n70\n4'));
t('DXF: LAYER jadvali', dxf.includes('2\nLAYER'));
t('DXF: CUT qatlami', dxf.includes('2\nCUT'));
t('DXF: SEAM qatlami', dxf.includes('2\nSEAM'));
t('DXF: NOTCH qatlami', dxf.includes('2\nNOTCH'));
t('DXF: TEXT qatlami', dxf.includes('2\nTEXT'));
t('DXF: DASHED ltype', dxf.includes('2\nDASHED'));
t('DXF: POLYLINE entitilari', (dxf.match(/0\nPOLYLINE/g) || []).length >= 3);
t('DXF: VERTEX nuqtalari', (dxf.match(/0\nVERTEX/g) || []).length >= 8);
t('DXF: yopiq polyline (70=1)', dxf.includes('70\n1'));
t('DXF: SEQEND', dxf.includes('0\nSEQEND'));
t('DXF: LINE (notch)', dxf.includes('0\nLINE'));
t('DXF: TEXT yorliq', dxf.includes('1\nOLD PANEL'));
t('DXF: BLOCKs bo\'limi', dxf.includes('2\nBLOCKS'));
t('DXF: 2 ta bo\'lak konturi', (dxf.match(/0\nPOLYLINE/g) || []).length === 3, '(2 cut + 1 seam)');

/* Y-flip tekshiruvi: sahna y=0 (yuqori) → DXF y = H */
t('DXF: Y-flip (1100 bor)', dxf.includes('20\n1100.0') || dxf.includes('20\n1020.0'));

/* ── HPGL ── */
const hpgl = hpglYasash(pieces, opsiya);
t('HPGL: IN boshlash', hpgl.startsWith('IN;'));
t('HPGL: SP1 qalam', hpgl.includes('SP1;'));
t('HPGL: PU/PD', hpgl.includes('PU') && hpgl.includes('PD'));
t('HPGL: LT2 (dashed seam)', hpgl.includes('LT2'));
t('HPGL: SP0 yakun', hpgl.trimEnd().endsWith('SP0;'));
const sonlar = hpgl.match(/PU(-?\d+),(-?\d+)/g) || [];
t('HPGL: koordinatalar sonli', sonlar.length > 0);

/* ── Duzlashtirish ── */
const yol = yolYasash(pieces[0]);
const nuqtalar = duzlashtir(yol);
t('Duzlashtir: 4 anchor → zich nuqtalar', nuqtalar.length >= 18, `(${nuqtalar.length})`);
t('Duzlashtir: boshlanish mos', nuqtalar[0].x === 100 && nuqtalar[0].y === 80);

/* ── Ish varaqasi (job sheet) — aynan shartnoma tuzilmasi ── */
const kiritish = {
  designCode: 'TX-2501',
  name: 'Oxford shirt',
  version: 3,
  designer: 'Dilnoza',
  garmentType: 'shirt',
  sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
  fabric: { type: 'Oxford cotton', colorName: 'White', colorHex: '#f1f5f9', widthCm: 150 },
  consumption: { metersPerUnit: 1.85, wastePercent: 7.4 },
  marker: { ratio: '1:2:3:1:1', lengthMeters: 12.4 },
  notes: 'Seam allowance 10 mm; notches on armhole.',
};
const varaq = jobSheetYasash(kiritish, { preview: 'design.pdf', cut: 'marker.dxf', source: 'design.cdr' });
const kalitlar = Object.keys(varaq).sort().join(',');
t('JobSheet: ustunlar aynan shartnomadagi',
  kalitlar === 'consumption,designCode,designer,fabric,files,garmentType,marker,name,notes,sizes,version', kalitlar);
t('JobSheet: fabric kalitlari',
  Object.keys(varaq.fabric).sort().join(',') === 'colorHex,colorName,type,widthCm');
t('JobSheet: consumption kalitlari',
  Object.keys(varaq.consumption).sort().join(',') === 'metersPerUnit,wastePercent');
t('JobSheet: marker kalitlari',
  Object.keys(varaq.marker).sort().join(',') === 'lengthMeters,ratio');
t('JobSheet: files kalitlari',
  Object.keys(varaq.files).sort().join(',') === 'cut,preview,source');
t('JobSheet: qiymatlar saqlanadi', varaq.designCode === 'TX-2501' && varaq.consumption.metersPerUnit === 1.85);
t('JobSheet: JSON serializatsiya', JSON.parse(JSON.stringify(varaq)).files.cut === 'marker.dxf');

/* ── Fayl nomlari ── */
const nomlar = paketNomlari('TX-2501', 'ai');
t('Nomlar: preview PDF', nomlar.preview === 'TX-2501-preview.pdf');
t('Nomlar: cut DXF', nomlar.cut === 'TX-2501-marker.dxf');
t('Nomlar: job JSON', nomlar.job === 'TX-2501-job.json');
t('Nomlar: source AI', nomlar.source === 'TX-2501-source.ai');
t('Nomlar: sanitizatsiya', paketNomlari('TX/25 01!', null).cut.startsWith('TX-25-01'));

/* ── Marker (bottom-left joylashtirish) ── */
const marker = markerHisobla(pieces, 8, 1500);
t('Marker: uzunlik > 0', marker.uzunlikMm > 0, `(${marker.uzunlikMm.toFixed(0)} mm)`);
t('Marker: 8 nusxa (1 yopiq bo\'lak × 8 to\'plam)', marker.joylashuv.length === 8, `(${marker.joylashuv.length})`);
t('Marker: eni ichida', marker.joylashuv.every((j) => j.x + j.w <= 1500.5));
t('Marker: bandlik 0..1', marker.bandlik > 0 && marker.bandlik < 1, `(${(marker.bandlik * 100).toFixed(0)}%)`);
t('Marker: sigmagan yo\'q', marker.sigmagan === 0);
const tor = markerHisobla(pieces, 1, 50);
t('Marker: tor mato → sigmagan > 0', tor.sigmagan > 0);
const kop = markerHisobla(pieces, 16, 1500);
t('Marker: ko\'p to\'plam → uzunlik ortadi', kop.uzunlikMm > marker.uzunlikMm);

/* ── Ish paketi ── */
const paket = paketYasash(kiritish, pieces, opsiya, { plt: true, thumb: null, manba: 'eps' });
const paketNomlar = paket.map((f) => f.nom);
t('Paket: preview majburiy', paket.some((f) => f.nom.endsWith('-preview.pdf') && f.majburiy));
t('Paket: cut majburiy', paket.some((f) => f.nom.endsWith('-marker.dxf') && f.majburiy));
t('Paket: job majburiy', paket.some((f) => f.nom.endsWith('-job.json') && f.majburiy));
t('Paket: PLT ixtiyoriy', paket.some((f) => f.nom.endsWith('-marker.plt') && !f.majburiy));
t('Paket: source EPS', paket.some((f) => f.nom.endsWith('-source.eps')));
t('Paket: 5 ta fayl', paket.length === 5, `(${paket.length}: ${paketNomlar.join(', ')})`);

const jobFayl = paket.find((f) => f.nom.endsWith('-job.json'));
const ichkiVaraq = JSON.parse(jobFayl.mazmun);
t('Paket: job fayli fayl nomlarini ko\'rsatadi',
  ichkiVaraq.files.preview === 'TX-2501-preview.pdf' && ichkiVaraq.files.cut === 'TX-2501-marker.dxf');
t('Paket: source nomi mos', ichkiVaraq.files.source === 'TX-2501-source.eps');

const pdfFayl = paket.find((f) => f.nom.endsWith('-preview.pdf'));
const pdfMatn = new TextDecoder('latin1').decode(pdfFayl.mazmun);
t('Paket: preview — haqiqiy PDF', pdfMatn.startsWith('%PDF-1.7'));
t('Paket: tech-pack blok (dizayn kodi)', pdfMatn.includes('TX-2501'));
t('Paket: tech-pack blok (mato)', pdfMatn.includes('Oxford cotton'));
const dxfFayl = paket.find((f) => f.nom.endsWith('-marker.dxf'));
t('Paket: cut — haqiqiy DXF', dxfFayl.mazmun.includes('AC1009'));

const paket2 = paketYasash(kiritish, pieces, opsiya, { plt: false, thumb: null, manba: null });
t('Paket: manbasiz 3 ta majburiy', paket2.length === 3 && paket2.every((f) => f.majburiy), `(${paket2.length})`);

/* ── SVG preview varianti ── */
const svgPrev = previewSvg('TX-2501', pieces, opsiya);
t('SVG preview: nom va tur', svgPrev.nom === 'TX-2501-preview.svg' && svgPrev.mime === 'image/svg+xml');
t('SVG preview: mazmun SVG', svgPrev.mazmun.startsWith('<?xml'));

/* ── Loyiha JSON (bulut) — yasash/ochish sikli ── */
const loyiha = loyihaYasash('TX-2501', 'shirt', { nom: 'Ecru', hex: '#e8e0d2' },
  { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 }, pieces, 1800, 1100);
t('Loyiha: platforma/kod', loyiha.platforma === 'ATELIER.OS AI Studio' && loyiha.kod === 'TX-2501');
t('Loyiha: bo_laklar/nuqtalar', Array.isArray(loyiha.bo_laklar) && Array.isArray(loyiha.bo_laklar[0].nuqtalar));
const ochilgan = loyihaOchish(JSON.parse(JSON.stringify(loyiha)));
t('Loyiha: sikl — 2 bo\'lak', ochilgan.pieces.length === 2, `(${ochilgan.pieces.length})`);
t('Loyiha: sikl — nuqtalar saqlandi', ochilgan.pieces[0].anchors.length === pieces[0].anchors.length);
t('Loyiha: sikl — notch saqlandi', ochilgan.pieces[0].anchors.some((a) => a.notch));
t('Loyiha: sikl — chokPaylayi saqlandi', ochilgan.pieces[0].seamAllowance === 10);
t('Loyiha: sikl — kiyimTuri/mato', ochilgan.kiyimTuri === 'shirt' && ochilgan.mato.hex === '#e8e0d2');
t('Loyiha: sikl — sizes', ochilgan.sizes.L === 90);

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
