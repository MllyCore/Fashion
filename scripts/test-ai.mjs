#!/usr/bin/env node
/**
 * ATELIER.OS — AI tahlil testi
 * Geometriya asosida sarf/chiqindi/marker hisobi, topilmalar, ball.
 */
import { aiTahlil, nisbatDonalari, CHIQINDI_NORMA } from '../src/studio/lib/aiTahlil.ts';
import { aiVaraqaTahlil } from '../src/studio/lib/aiVaraqa.ts';
import { buyruqTahlil } from '../src/studio/lib/aiBuyruq.ts';
import { bashoratQil, bashoratOqitish, bashoratKoeff, STANDART_KOEFFITSIENT } from '../src/studio/lib/aiBashorat.ts';
import { manzilXavfsiz, matnOchir } from '../src/shared/ai.ts';
import { bilimTop, BILIMLAR } from '../src/shared/bilim.ts';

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

/* ── AI Yordamchi (buyruq parser) ── */
const b1 = buyruqTahlil('chok paylayini 12 mm qil');
t('Buyruq: chok paylayi', b1.niyat === 'chok-paylayi' && b1.qiymat === 12, `(${b1.niyat}, ${b1.qiymat})`);
const b2 = buyruqTahlil('notch qo\'sh');
t('Buyruq: notch', b2.niyat === 'notch-qosh');
const b3 = buyruqTahlil('old panelni yashir', ['OLD PANEL', 'YENG']);
t('Buyruq: yashir + bo\'lak nomi', b3.niyat === 'yashir' && b3.qidiruv === 'OLD PANEL', `(${b3.qidiruv})`);
const b4 = buyruqTahlil('yordam');
t('Buyruq: yordam', b4.niyat === 'yordam' && b4.ishonch === 1);
const b5 = buyruqTahlil('yengni 90° aylantir', ['YENG']);
t('Buyruq: aylantirish', b5.niyat === 'aylantir' && b5.qiymat === 90);
const b6 = buyruqTahlil('nusxa ol');
t('Buyruq: nusxa', b6.niyat === 'nusxa');
const b7 = buyruqTahlil('bu nima gap');
t('Buyruq: noma\'lum', b7.niyat === 'nomalum' && b7.ishonch < 0.5);

/* ── AI Ish varaqasi tekshiruvi ── */
const varaqaOk = aiVaraqaTahlil({
  designCode: 'TX-2501', name: 'Oxford shirt', version: 3, designer: 'Dilnoza · ID: ATL-DES-1',
  garmentType: 'shirt',
  sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
  fabric: { type: 'Oxford cotton', colorName: 'White', colorHex: '#f1f5f9', widthCm: 150 },
  consumption: { metersPerUnit: 1.85, wastePercent: 7.4 },
  marker: { ratio: '1:2:3:1:1', lengthMeters: 12.4 },
  notes: 'Chok paylayi 10 mm; notches on armhole.',
}, pieces);
t('Varaqa: ball hisoblanadi', varaqaOk.ball > 0 && varaqaOk.ball <= 100, `(${varaqaOk.ball})`);
t('Varaqa: eslatma↔chok mos', varaqaOk.topilmalar.find((f) => f.id === 'seam-matn')?.holat === 'ok');
t('Varaqa: kod ok', varaqaOk.topilmalar.find((f) => f.id === 'kod')?.holat === 'ok');

const varaqaYomon = aiVaraqaTahlil({
  designCode: 'TX 2501!', name: 'x', version: 1, designer: '',
  garmentType: 'shirt',
  sizes: { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  fabric: { type: '', colorName: 'W', colorHex: '#ffffff', widthCm: 150 },
  consumption: { metersPerUnit: 4, wastePercent: 12 },
  marker: { ratio: '1:1:1:1:1:1', lengthMeters: 50 },
  notes: 'Chok paylayi 12 mm deyilgan',
}, pieces);
t('Varaqa: xato kod', varaqaYomon.topilmalar.find((f) => f.id === 'kod')?.holat === 'err');
t('Varaqa: bo\'sh designer', varaqaYomon.topilmalar.find((f) => f.id === 'designer')?.holat === 'err');
t('Varaqa: eslatma↔chok NOMOS', varaqaYomon.topilmalar.find((f) => f.id === 'seam-matn')?.holat === 'err');
t('Varaqa: mato err', varaqaYomon.topilmalar.find((f) => f.id === 'mato')?.holat === 'err');
t('Varaqa: past ball', varaqaYomon.ball < varaqaOk.ball, `(${varaqaYomon.ball} < ${varaqaOk.ball})`);

/* ── ML bashorat ── */
const bsh = bashoratQil({ pieces, sizes: { S: 40, M: 80 }, matoEniMm: 1500 });
t('Bashorat: sarf > 0', bsh.sarfM > 0, `(${bsh.sarfM} m)`);
t('Bashorat: chiqindi >= 5%', bsh.chiqindiFoiz >= 5, `(${bsh.chiqindiFoiz}%)`);
t('Bashorat: tannarx > 0', bsh.tannarx > 0);
t('Bashorat: ishonch 0..1', bsh.ishonch > 0 && bsh.ishonch <= 1);
t('Bashorat: xususiyatlar shaffof', bsh.xususiyatlar.bolaklarSoni === 2 && bsh.xususiyatlar.jamiYuzaMm2 > 0);
const kopBolak = bashoratQil({ pieces: [...pieces, ...pieces], sizes: { S: 40 }, matoEniMm: 1500 });
t('Bashorat: ko\'p bo\'lak → ko\'p sarf', kopBolak.sarfM > bsh.sarfM);
const kok = bashoratKoeff();
t('Bashorat: koeff standartdan boshlanadi', kok.samaradorlik === STANDART_KOEFFITSIENT.samaradorlik);
bashoratOqitish([
  { jamiYuzaMm2: 240000, jamiPerimetrMm: 2000, matoEniMm: 1500, haqiqiySarf: 0.5 },
  { jamiYuzaMm2: 240000, jamiPerimetrMm: 2000, matoEniMm: 1500, haqiqiySarf: 0.9 },
]);
t('Bashorat: o\'qitish koeff\'ni o\'zgartiradi', bashoratKoeff().samaradorlik !== STANDART_KOEFFITSIENT.samaradorlik);

/* ── AI Gateway xavfsizlik siyosati ── */
t('Xavfsiz: localhost ✓', manzilXavfsiz('http://localhost:11434'));
t('Xavfsiz: 127.0.0.1 ✓', manzilXavfsiz('http://127.0.0.1:8080'));
t('Xavfsiz: 192.168.x ✓', manzilXavfsiz('http://192.168.1.50:8000'));
t('Xavfsiz: 10.x ✓', manzilXavfsiz('http://10.0.0.7'));
t('Xavfsiz: tashqi AI RAD', manzilXavfsiz('https://api.openai.com') === false);
t('Xavfsiz: tashqi domen RAD', manzilXavfsiz('https://evil.example.com') === false);
t('Xavfsiz: noto\'g\'ri URL RAD', manzilXavfsiz('ftp://localhost') === false);
t('Xavfsiz: javascript: RAD', manzilXavfsiz('javascript:alert(1)') === false);

/* ── Gemini redaktlash (matnOchir) — maxfiy matn chiqmaydi ── */
t('Ochir: dizayn kodi [KOD]', matnOchir('TX-2501 haqida yozing').includes('[KOD]'));
t('Ochir: kod matnda yo\'q', !matnOchir('TX-2501 haqida yozing').includes('TX-2501'));
t('Ochir: ID karta', !matnOchir('men ATL-DES-7K2M ga yubordim').includes('ATL-DES'));
t('Ochir: email', !matnOchir('yozing aziza@atelier.os manziliga').includes('aziza@'));
t('Ochir: telefon', !matnOchir('qo\'ng\'iroq: +998 90 123 45 67').includes('123 45'));
t('Ochir: katta son (narx)', !matnOchir('narxi 16166880 so\'m').includes('16166880'));
t('Ochir: oddiy matn saqlanadi', matnOchir('chok paylayi nima?') === 'chok paylayi nima?');
t('Ochir: 2000 belgidan oshmaydi', matnOchir('a'.repeat(5000)).length === 2000);

/* ── Bilim bazasi (agent) ── */
t('Bilim: bazada kamida 15 yozuv', BILIMLAR.length >= 15, `(${BILIMLAR.length})`);
const kb1 = bilimTop('cut fayl nima?')[0];
t('Bilim: cut fayl savoliga javob', !!kb1 && kb1.javob.includes('DXF'), kb1?.nom);
const kb2 = bilimTop('chok paylayi nima')[0];
t('Bilim: chok paylayi', !!kb2 && kb2.ishonch >= 0.5, `(${kb2?.ishonch})`);
const kb3 = bilimTop("ma'lumot AI orqali chiqadimi?")[0];
t('Bilim: xavfsizlik savoli', !!kb3 && kb3.javob.toLowerCase().includes('chiqmaydi'));
const kb4 = bilimTop('sarlavha qanday shriftda?');
t("Bilim: nomalum savolga javob yo'q", kb4.length === 0 || (kb4[0]?.ishonch ?? 0) < 0.5);
const kb5 = bilimTop('marker nima')[0];
t('Bilim: marker', !!kb5 && kb5.javob.includes('mato'));

console.log(`\n${ok} o'tdi, ${fail} xato`);
process.exit(fail > 0 ? 1 : 0);
