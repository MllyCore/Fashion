#!/usr/bin/env node
/**
 * ATELIER.OS — PDF validatsiyasi (haqiqiy parser bilan)
 * pdf-lib yordamida yaratilgan PDF ochiladi va o'lchami tekshiriladi.
 */
import { PDFDocument } from 'pdf-lib';
import { pdfYasash } from '../src/studio/lib/export.ts';

const opsiya = {
  w: 1800, h: 1100, miqyos: 1, fon: true, chokPaylayi: true,
  sarlavha: 'pdf-test', kiyimTuri: 'shirt',
};
const pieces = [{
  id: 'p1', label: 'OLD PANEL', closed: true, fill: '#000', ox: 100, oy: 80,
  rotation: 0, seamAllowance: 10, grainAngle: 0,
  anchors: [
    { id: 'a1', x: 0, y: 0 },
    { id: 'a2', x: 200, y: 0, cpIn: { x: 150, y: -30 } },
    { id: 'a3', x: 200, y: 300 },
    { id: 'a4', x: 0, y: 300 },
  ],
}];

let ok = 0, fail = 0;
const t = (nom, shart, qosh = '') => {
  if (shart) { ok++; console.log(`✅ ${nom} ${qosh}`); }
  else { fail++; console.log(`❌ ${nom} ${qosh}`); }
};

try {
  const bytes = pdfYasash(pieces, opsiya);
  const doc = await PDFDocument.load(bytes);
  t('PDF: parser ochadi', true);
  t('PDF: 1 sahifa', doc.getPageCount() === 1);

  const { width, height } = doc.getPage(0).getSize();
  const mmW = Math.round(width / 72 * 25.4);
  const mmH = Math.round(height / 72 * 25.4);
  t('PDF: kenglik 1800 mm', mmW === 1800, `(${mmW})`);
  t('PDF: balandlik 1100 mm', mmH === 1100, `(${mmH})`);
  t('PDF: sarlavha', doc.getTitle()?.includes('pdf-test'));
  const xom = new TextDecoder('latin1').decode(bytes);
  t('PDF: producer yozuvi', xom.includes('/Producer (ATELIER.OS AI Studio)'));
  t('PDF: creator yozuvi', xom.includes('/Creator (ATELIER.OS)'));
  t('PDF: hajm > 500 bayt', bytes.byteLength > 500, `(${bytes.byteLength} B)`);
} catch (e) {
  fail++;
  console.log('❌ PDF parse xatosi:', e.message);
}

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
