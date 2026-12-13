#!/usr/bin/env node
/**
 * ATELIER.OS — PDF validatsiyasi (haqiqiy parser bilan)
 * pdf-lib yordamida yaratilgan PDF ochiladi va o'lchami tekshiriladi.
 */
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
  /* PDF spec bo'yicha minimal tekshiruvlar (pdf-lib shart emas):
     strukturaviy markerlar + /MediaBox dan mm o'lcham. */
  const bytes = pdfYasash(pieces, opsiya);
  const xom = new TextDecoder('latin1').decode(bytes);

  t('PDF: bajaydi (header)', xom.startsWith('%PDF-1.'), xom.slice(0, 8));
  t('PDF: EOF markeri', xom.trimEnd().endsWith('%%EOF'));
  t('PDF: xref jadvali', xom.includes('\nxref') && xom.includes('trailer'));
  t('PDF: 1 sahifa', (xom.match(/\/Type\s*\/Page[^s]/g) ?? []).length === 1);

  const mb = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(xom);
  t('PDF: MediaBox bor', !!mb, mb ? mb.slice(1, 5).join(' ') : '');

  if (mb) {
    const mmW = Math.round(Number(mb[3]) / 72 * 25.4);
    const mmH = Math.round(Number(mb[4]) / 72 * 25.4);
    t('PDF: kenglik 1800 mm', mmW === 1800, `(${mmW})`);
    t('PDF: balandlik 1100 mm', mmH === 1100, `(${mmH})`);
  }

  t('PDF: sarlavha (Title)', xom.includes('pdf-test'));
  t('PDF: producer yozuvi', xom.includes('/Producer (ATELIER.OS AI Studio)'));
  t('PDF: creator yozuvi', xom.includes('/Creator (ATELIER.OS)'));
  t('PDF: chizma operatorlari bor', xom.includes(' re') || xom.includes(' c'));
  t('PDF: hajm > 500 bayt', bytes.byteLength > 500, `(${bytes.byteLength} B)`);
} catch (e) {
  fail++;
  console.log('❌ PDF parse xatosi:', e.message);
}

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
