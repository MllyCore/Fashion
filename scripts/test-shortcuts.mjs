// Klaviatura mantiqini tekshirish (jsdom kerakmas)
import { BUYRUQLAR, mosKeladi, MAC, MOD } from '../src/studio/lib/shortcuts.ts';

const ev = (key, opts = {}) => ({
  key, code: opts.code || `Key${key.toUpperCase()}`,
  ctrlKey: !!opts.ctrl, metaKey: !!opts.meta, shiftKey: !!opts.shift, altKey: !!opts.alt,
});

const testlar = [
  { key: 'z', ctrl: true, kutilgan: 'orqaga' },
  { key: 'z', ctrl: true, shift: true, kutilgan: 'oldinga' },
  { key: 'y', ctrl: true, kutilgan: 'oldinga' },
  { key: 's', ctrl: true, kutilgan: 'saqlash' },
  { key: 'd', ctrl: true, kutilgan: 'nusxa' },
  { key: 'e', ctrl: true, kutilgan: 'svg' },
  { key: 'e', ctrl: true, shift: true, kutilgan: 'png' },
  { key: 'j', ctrl: true, kutilgan: 'json' },
  { key: ']', ctrl: true, kutilgan: 'oldinga-surish' },
  { key: '[', ctrl: true, kutilgan: 'orqaga-surish' },
  { key: '0', ctrl: true, kutilgan: 'zoom-100' },
  { key: 'v', kutilgan: 'tool-pointer' },
  { key: 'p', kutilgan: 'tool-pen' },
  { key: 'r', kutilgan: 'tool-rect' },
  { key: 'o', kutilgan: 'tool-ellipse' },
  { key: 'm', kutilgan: 'tool-measure' },
  { key: 's', ctrl: true, shift: true, kutilgan: 'seam' },
];

let ok = 0, fail = 0;
for (const t of testlar) {
  const e = ev(t.key, t);
  let topilgan = null;
  for (const b of BUYRUQLAR) {
    for (const k of b.klavishlar) {
      if (!mosKeladi(e, k)) continue;
      const modBor = e.ctrlKey || e.metaKey || e.altKey;
      if (!k.mod && modBor) continue;
      if (k.mod === null && e.shiftKey && k.key && k.key.length === 1) continue;
      topilgan = b.id; break;
    }
    if (topilgan) break;
  }
  const holat = topilgan === t.kutilgan ? '✅' : '❌';
  if (topilgan === t.kutilgan) ok++; else fail++;
  console.log(`${holat} ${(t.ctrl?'⌘':'')}${(t.shift?'⇧':'')}${t.key.toUpperCase()} → ${topilgan || 'yo\'q'} ${holat === '❌' ? `(kutilgan: ${t.kutilgan})` : ''}`);
}
console.log(`\n${MAC ? 'Mac' : 'Windows'} rejimi · ${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
