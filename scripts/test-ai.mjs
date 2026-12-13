#!/usr/bin/env node
/**
 * ATELIER.OS — AI tahlil testi
 * Geometriya asosida sarf/chiqindi/marker hisobi, topilmalar, ball.
 */
import { aiTahlil, nisbatDonalari, CHIQINDI_NORMA } from '../src/studio/lib/aiTahlil.ts';

let ok = 0, fail = 0;
const t = (nom, shart, qosh = '') => {
  if (shart) { ok++; console.log(`✅ ${nom} ${qosh}`); }
  else { fail++; console.log(`❌ ${nom} ${qosh}`); }
};

const pieces = [{
  id: 'p1', label: 'OLD PANEL', closed: true, fill: '#000', ox: 100, oy: 80,
  rotation: 0, seamAllowance: 10, grainAngle: 0,
  anchors: [
    { id: 'a1', x: 0, y: 0 },
    { id: 'a2', x: 200, y: 0, notch: true },
    { id: 'a3', x: 200, y: 300, notch: true },
    { id: 'a4', x: 0, y: 300 },
  ],
}, {
  id: 'p2', label: 'ORQA PANEL', closed: true, fill: '#000', ox: 500, oy: 80,
  rotation: 0, seamAllowance: 10, grainAngle: 0,
  anchors: [
    { id: 'b1', x: 0, y: 0 },
    { id: 'b2', x: 200, y: 0 },
    { id: 'b3', x: 200, y: 300, notch: true },
    { id: 'b4', x: 0, y: 300 },
  ],
}];

/* ── Nisbat ── */
t('Nisbat: 1:2:3:1:1 → 8', nisbatDonalari('1:2:3:1:1') === 8);
t('Nisbat: 1:1 → 2', nisbatDonalari('1:1') === 2);
t('Nisbat: bo\'sh → 0', nisbatDonalari('') === 0);
t('Nisbat: noto\'g\'ri → 0', nisbatDonalari('a:b') === 0);
t('Norma: 8%', CHIQINDI_NORMA === 8);

/* ── Sog'lom ish — yuqori ball ── */
const yaxshi = aiTahlil({
  pieces,
  sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
  consumption: { metersPerUnit: 1.85, wastePercent: 7.4 },
  marker: { ratio: '1:2:3:1:1', lengthMeters: 12.4 },
  matoEniMm: 1500,
});
t('Yaxshi: ball ≥ 70', yaxshi.ball >= 70, `(${yaxshi.ball})`);
t('Yaxshi: xulosa', yaxshi.xulosa !== 'tuzatish kerak', yaxshi.xulosa);
t('Yaxshi: 8 ta topilma', yaxshi.topilmalar.length === 8, `(${yaxshi.topilmalar.length})`);
t('Yaxshi: chok paylayi ok',
  yaxshi.topilmalar.find((f) => f.id === 'seam')?.holat === 'ok');
t('Yaxshi: notch ok',
  yaxshi.topilmalar.find((f) => f.id === 'notch')?.holat === 'ok');
t('Yaxshi: razmerlar ok',
  yaxshi.topilmalar.find((f) => f.id === 'sizes')?.holat === 'ok');
t('Yaxshi: chiqindi ok',
  yaxshi.topilmalar.find((f) => f.id === 'waste')?.holat === 'ok');
t('Yaxshi: hisoblangan sarf > 0', yaxshi.hisoblanganSarf > 0, `(${yaxshi.hisoblanganSarf.toFixed(2)} m)`);
t('Yaxshi: marker hisobi > 0', yaxshi.hisoblanganMarker > 0, `(${yaxshi.hisoblanganMarker.toFixed(1)} m)`);
t('Yaxshi: bandlik 0..1', yaxshi.hisoblanganBandlik > 0 && yaxshi.hisoblanganBandlik < 1, `(${(yaxshi.hisoblanganBandlik * 100).toFixed(0)}%)`);

/* ── Muammoli ish — past ball ── */
const yomon = aiTahlil({
  pieces: [{ ...pieces[0], closed: false, seamAllowance: 5, anchors: pieces[0].anchors.map((a) => ({ ...a, notch: false })) }],
  sizes: { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  consumption: { metersPerUnit: 4.0, wastePercent: 12.5 },
  marker: { ratio: '1:1', lengthMeters: 40 },
  matoEniMm: 1500,
});
t('Yomon: ball < 50', yomon.ball < 50, `(${yomon.ball})`);
t('Yomon: xulosa — tuzatish kerak', yomon.xulosa === 'tuzatish kerak');
t('Yomon: razmerlar err',
  yomon.topilmalar.find((f) => f.id === 'sizes')?.holat === 'err');
t('Yomon: chiqindi err (12.5% > 8%)',
  yomon.topilmalar.find((f) => f.id === 'waste')?.holat === 'err');
t('Yomon: notch warn',
  yomon.topilmalar.find((f) => f.id === 'notch')?.holat === 'warn');
t('Yomon: ochiq kontur warn',
  yomon.topilmalar.find((f) => f.id === 'closed')?.holat === 'warn');
t('Yomon: sarf farqi warn',
  yomon.topilmalar.find((f) => f.id === 'consumption')?.holat === 'warn');

/* ── Bo'sh sahna ── */
const bosh = aiTahlil({
  pieces: [],
  sizes: { S: 10 },
  consumption: { metersPerUnit: 1, wastePercent: 5 },
  marker: { ratio: '1:1', lengthMeters: 1 },
});
t('Bo\'sh: pieces warn', bosh.topilmalar.find((f) => f.id === 'pieces')?.holat === 'warn');
t('Bo\'sh: ball hisoblanadi', Number.isFinite(bosh.ball) && bosh.ball >= 0);

/* ── Muvofiqlik: sarf 20% ichida bo'lsa ok ── */
const mos = aiTahlil({
  pieces,
  sizes: { S: 50 },
  consumption: { metersPerUnit: Math.round(yaxshi.hisoblanganSarf * 100) / 100, wastePercent: 5 },
  marker: { ratio: '1:1', lengthMeters: Math.round(yaxshi.hisoblanganSarf * 10) / 10 },
});
t('Mos sarf: consumption ok',
  mos.topilmalar.find((f) => f.id === 'consumption')?.holat === 'ok');

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
