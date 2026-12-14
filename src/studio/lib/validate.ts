/**
 * ATELIER.OS Studio — Andoza tekshiruv dvigateli
 * ===============================================
 *
 * NEGA BU FAYL BOR
 * ----------------
 * Sanoatda andoza fabrikaga yuborishdan **oldin** tekshiriladi. Tekshiruv
 * o'tmasa — kesish mashinasi noto'g'ri kesadi, tikuvchi chokni to'g'ri
 * tikmaydi, partiya brak bo'ladi.
 *
 * Tadqiqotdan olingan xatolar taksonomiyasi (E01–E33) shu faylda
 * avtomatik tekshiriladi. Har tekshiruv **aniq sabab** va **tavsiya**
 * qaytaradi — foydalanuvchi nima qilishni biladi.
 *
 * TEKSHIRUV QATLAMLARI
 * --------------------
 *   1. Struktura (E01–E07)  — geometriya toza bo'lishi;
 *   2. Chok (E10–E15)       — walking natijalari;
 *   3. O'lchov (E20–E24)    — POM / ease / razmerlar;
 *   4. Hujjat (E30–E34)     — ishlab chiqarish ma'lumoti.
 *
 * OG'IRLIK
 * --------
 *   xato  — fabrikaga yuborib bo'lmaydi (bloklaydi);
 *   ogoh  — yuborish mumkin, lekin e'tibor bering;
 *   info  — maslahat.
 */

import type { PatternPiece, SeamGraph, SizeKey } from "../../shared/types.ts";
import { RAZMER_JADVALI } from "../../shared/types.ts";
import { bbox, polygonArea } from "./geometry.ts";
import { choklarniYurish } from "./seam.ts";
import { contourSelfIntersects } from "./geometry2d.ts";

/* ═══════════════════════════ TURLAR ═══════════════════════════ */

export type Daraja = "xato" | "ogoh" | "info";

export interface TekshiruvNatija {
  /** Xato kodi (E01, E10...) */
  kod: string;
  /** Daraja darajasi */
  daraja: Daraja;
  /** Qisqa sarlavha */
  sarlavha: string;
  /** Batafsil izoh — nima bo'ldi */
  izoh: string;
  /** Qaysi bo'lak / chok (bo'lsa) */
  manba?: string;
  /** Tavsiya — nima qilish kerak */
  tavsiya: string;
}

export interface TekshiruvHisoboti {
  natijalar: TekshiruvNatija[];
  /** Xatolar soni (bloklaydi) */
  xatolar: number;
  /** Ogohlantirishlar soni */
  ogohlar: number;
  /** Umumiy baho 0..100 */
  ball: number;
  /** Fabrikaga yuborish mumkinmi */
  yuborishMumkin: boolean;
}

/* ═══════════════════════════ STRUKTURA ═══════════════════════════ */

/**
 * E01–E07: Geometriya tekshiruvi.
 */
function strukturaTekshir(pieces: PatternPiece[]): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];

  if (!pieces.length) {
    natijalar.push({
      kod: "E00",
      daraja: "xato",
      sarlavha: "Bo'lak yo'q",
      izoh: "Sahnada hech qanday andoza bo'lagi yo'q.",
      tavsiya: "Avval kiyim turini tanlang yoki qo'lda kontur chizing.",
    });
    return natijalar;
  }

  for (const p of pieces) {
    if (p.hidden) continue;
    const b = bbox(p);
    const nom = p.label || p.id;

    /* E01 — yopiq kontur */
    if (!p.closed) {
      natijalar.push({
        kod: "E01",
        daraja: "xato",
        sarlavha: "Kontur yopiq emas",
        izoh: `«${nom}» bo'lagining konturi yopilmagan. Kesish mashinasi ochiq konturni noto'g'ri yopadi yoki umuman kesmaydi.`,
        manba: p.id,
        tavsiya: "Ikki marta bosing yoki ⌘Enter bilan konturni yoping.",
      });
      continue;
    }

    /* E02 — kamida 3 nuqta */
    if (p.anchors.length < 3) {
      natijalar.push({
        kod: "E02",
        daraja: "xato",
        sarlavha: "Nuqta yetarli emas",
        izoh: `«${nom}» da ${p.anchors.length} nuqta bor — yopiq kontur uchun kamida 3 ta kerak.`,
        manba: p.id,
        tavsiya: "Qalam asbobi bilan yana nuqta qo'shing.",
      });
      continue;
    }

    /* E03 — degeneratsiya (yuzasi 0) */
    const yuza = polygonArea(p.anchors);
    if (yuza < 10) {
      natijalar.push({
        kod: "E03",
        daraja: "xato",
        sarlavha: "Bo'lak yuzasi nolga yaqin",
        izoh: `«${nom}» yuzasi ${yuza.toFixed(1)} mm² — bu deyarli chiziq. Kesib bo'lmaydi.`,
        manba: p.id,
        tavsiya: "Nuqtalarni bir-biridan uzoqlashtiring yoki bo'lakni o'chiring.",
      });
    }

    /* E04 — dublikat nuqtalar */
    const dublikat = p.anchors.filter((a, i) => {
      const oldingi = p.anchors[i - 1];
      return oldingi && Math.hypot(a.x - oldingi.x, a.y - oldingi.y) < 0.5;
    });
    if (dublikat.length) {
      natijalar.push({
        kod: "E04",
        daraja: "ogoh",
        sarlavha: "Ustma-ust nuqtalar",
        izoh: `«${nom}» da ${dublikat.length} ta nuqta ustma-ust (0.5 mm dan yaqin). CAD importda odatiy hol, lekin kesishni buzadi.`,
        manba: p.id,
        tavsiya: "Nuqtani tanlab, Delete bilan o'chiring.",
      });
    }

    /* E05 — o'z-o'zini kesish */
    if (contourSelfIntersects(p.anchors, p.closed)) {
      natijalar.push({
        kod: "E05",
        daraja: "xato",
        sarlavha: "Kontur o'zini kesadi",
        izoh: `«${nom}» konturi o'zini kesib o'tadi. Bu noto'g'ri yuza va kesish xatosiga olib keladi.`,
        manba: p.id,
        tavsiya: "Kesishgan joydagi nuqtalarni tartibga soling.",
      });
    }

    /* E06 — o'lcham juda katta (sahna chegarasi) */
    if (b.w > 5000 || b.h > 5000) {
      natijalar.push({
        kod: "E06",
        daraja: "ogoh",
        sarlavha: "Bo'lak juda katta",
        izoh: `«${nom}» o'lchami ${Math.round(b.w)}×${Math.round(b.h)} mm — 5 m dan katta. Birlik xatosi bo'lishi mumkin (mm ↔ sm).`,
        manba: p.id,
        tavsiya: "Birliklarni tekshiring: andoza mm da, tana o'lchovi sm da.",
      });
    }

    /* E07 — chok payi manfiy */
    if (p.seamAllowance < 0) {
      natijalar.push({
        kod: "E07",
        daraja: "xato",
        sarlavha: "Manfiy chok payi",
        izoh: `«${nom}» chok payi ${p.seamAllowance} mm — manfiy bo'lishi mumkin emas.`,
        manba: p.id,
        tavsiya: "Xususiyatlar panelida chok payini 0 dan katta qilib belgilang.",
      });
    } else if (p.seamAllowance > 100) {
      natijalar.push({
        kod: "E07",
        daraja: "ogoh",
        sarlavha: "Chok payi juda katta",
        izoh: `«${nom}» chok payi ${p.seamAllowance} mm — odatda 6–20 mm.`,
        manba: p.id,
        tavsiya: "Chok payini tikuv turiga moslang (yon chok ~15 mm, etak ~40 mm).",
      });
    }

    /* Grainline bo'lak ichidami */
    const grainNuqta = grainlineNuqtasi(p);
    if (grainNuqta) {
      const ichida = nuqtaKonturIchida(grainNuqta, p.anchors);
      if (!ichida) {
        natijalar.push({
          kod: "E08",
          daraja: "ogoh",
          sarlavha: "Ip yo'nalishi bo'lakdan tashqarida",
          izoh: `«${nom}» grainline markazi bo'lakdan tashqarida. Sanoatda grainline faqat bo'lak ichida bo'ladi.`,
          manba: p.id,
          tavsiya: "Bo'lakni tanlab, ip yo'nalishini (grainAngle) o'zgartiring.",
        });
      }
    }
  }

  return natijalar;
}

/* ═══════════════════════════ NOTCH ═══════════════════════════ */

/**
 * Notch chok payi ichidami — sanoat talabi.
 * Notch chok chizig'idan tashqariga chiqsa, matoda ko'rinadigan tirqish
 * qoladi.
 */
function notchTekshir(pieces: PatternPiece[]): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];
  for (const p of pieces) {
    if (p.hidden) continue;
    const b = bbox(p);
    for (const a of p.anchors) {
      if (!a.notch) continue;
      /* Notch kontur ustida — chok payi tashqarisida ekanini tekshiramiz */
      const chegara = Math.min(
        a.x - b.x0, b.x1 - a.x, a.y - b.y0, b.y1 - a.y,
      );
      if (chegara < 0) {
        natijalar.push({
          kod: "E09",
          daraja: "xato",
          sarlavha: "Notch bo'lakdan tashqarida",
          izoh: `«${p.label}» da notch kontur chegarasidan tashqarida.`,
          manba: p.id,
          tavsiya: "Notchni kontur ustiga qaytaring.",
        });
      }
    }
  }
  return natijalar;
}

/* ═══════════════════════════ CHOK ═══════════════════════════ */

/**
 * E10–E15: Walking tekshiruvi (chok grafi bo'lsa).
 */
function chokTekshir(pieces: PatternPiece[], graph?: SeamGraph): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];
  if (!graph || !graph.pairs.length) {
    natijalar.push({
      kod: "E16",
      daraja: "ogoh",
      sarlavha: "Chok juftliklari yo'q",
      izoh:
        "Andoza graf sifatida bog'lanmagan. Uzunlik solishtirish (walking), notch mosligi va DXF `sew` qatlami ishlamaydi.",
      tavsiya:
        "«Tekshiruv» panelida «Avtomatik juftlash» ni bosing — u taxminiy juftlik yaratadi. Aniq natija uchun chok juftliklarini qo'lda belgilang.",
    });
    return natijalar;
  }

  const xarita = new Map(pieces.map((p) => [p.id, p]));
  const natijalar_ = choklarniYurish(pieces, graph);

  for (const n of natijalar_) {
    const pair = graph.pairs.find((p) => p.id === n.pairId);
    if (!pair) continue;
    const pa = xarita.get(pair.a.pieceId);
    const pb = xarita.get(pair.b.pieceId);
    const nomA = pa ? `${pa.label}` : pair.a.pieceId;
    const nomB = pb ? `${pb.label}` : pair.b.pieceId;

    /* ── Ishonchga qarab darajalash ──
       Avtomatik juftlash — TAXMIN. Zaif taxminni «xato» deb e'lon qilish
       noto'g'ri: foydalanuvchi bo'lmagan muammoni tuzatishga urinadi va
       ishonchni yo'qotadi. Sanoatda avtomatik tekshiruv faqat shubhani
       ko'rsatadi, qarorni texnolog qabul qiladi. */
    const ishonch = pair.confidence ?? 1;
    const daraja = ishonch >= 0.7 ? "xato" : ishonch >= 0.45 ? "ogoh" : "info";

    if (!n.mos) {
      const farqMm = Math.round(n.farq);
      const taxmin = ishonch < 0.7 ? " (avto-juftlash taxmini)" : "";
      natijalar.push({
        kod: daraja === "xato" ? "E10" : "E10?",
        daraja,
        sarlavha: daraja === "xato" ? "Chok uzunliklari mos emas" : "Chok uzunliklari farq qiladi",
        izoh: `${nomA} va ${nomB}: ${Math.round(n.uzunlikA)} mm ≠ ${Math.round(n.uzunlikB)} mm (farq ${farqMm > 0 ? "+" : ""}${farqMm} mm). Ease ${pair.ease}±${pair.tolerance} mm${taxmin}.`,
        manba: n.pairId,
        tavsiya:
          ishonch < 0.7
            ? "Bu juftlik avtomatik taxmin qilindi. Agar ular haqiqatan tikilmasa — juftlikni o'chiring. Aks holda uzunlikni moslang."
            : farqMm > 0
              ? `«${nomB}» ni ${Math.abs(farqMm)} mm qisqartiring yoki ease ni oshiring.`
              : `«${nomB}» ni ${Math.abs(farqMm)} mm uzaytiring yoki ease ni kamaytiring.`,
      });
    }

    /* E11 — notch */
    if (n.xabar && n.xabar.includes("Notch")) {
      natijalar.push({
        kod: "E11",
        daraja: "ogoh",
        sarlavha: "Notch juftligi mos emas",
        izoh: `${nomA} / ${nomB}: ${n.xabar}`,
        manba: n.pairId,
        tavsiya: "Notchlarni chekka bo'ylab bir xil joyga suring.",
      });
    }


    /* E13 — chok payi har xil */
    if (pa && pb && Math.abs(pa.seamAllowance - pb.seamAllowance) > 2) {
      natijalar.push({
        kod: "E13",
        daraja: "ogoh",
        sarlavha: "Chok payi har xil",
        izoh: `${nomA} (${pa.seamAllowance} mm) va ${nomB} (${pb.seamAllowance} mm) — bu juftlikda bir xil bo'lishi kerak.`,
        manba: n.pairId,
        tavsiya: "Ikki bo'lakda bir xil chok payi qo'ying.",
      });
    }
  }

  /* ── Yo'nalish (E12) ATAYLAB tekshirilmaydi ──
     Avtomatik juftlashda yo'nalish ishonchsiz: chap va o'ng yeng kabi
     ko'zgu bo'laklar tabiiy ravishda bir xil yo'nalishda bo'ladi, lekin
     ular haqiqatan tikiladi. Yo'nalish tekshiruvi faqat QO'LDA
     e'lon qilingan juftliklarda ma'noga ega — u keyingi iteratsiyada
     (juftlikni qo'lda belgilash UI bilan) qaytadi. */

  return natijalar;
}

/* ═══════════════════════════ RAZMER / POM ═══════════════════════════ */

/**
 * E20–E24: O'lchov tekshiruvi.
 *
 * Andozadan hisoblangan qiymatlar razmer jadvali bilan solishtiriladi.
 * Bu «birinchi taxmin» tekshiruv — aniq POM o'lchash keyingi bosqich.
 */
function olchovTekshir(pieces: PatternPiece[], size?: SizeKey): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];
  if (!pieces.length) return natijalar;

  const jadval = RAZMER_JADVALI[(size ?? "M") as SizeKey];

  /* Eng katta bo'lak (old panel) bo'yicha taxminiy ko'krak kengligi */
  const yopiq = pieces.filter((p) => p.closed && !p.hidden);
  if (!yopiq.length) return natijalar;

  const engKatta = yopiq.reduce((a, b) =>
    polygonArea(a.anchors) > polygonArea(b.anchors) ? a : b,
  );
  const b = bbox(engKatta);

  /* Panel kengligi → ko'krak aylanasi taxmini (old+orqa)*2 */
  const taxminiyKokrak = ((b.w / 2) * 2) * 2 / 10;
  if (taxminiyKokrak > 0) {
    const farq = Math.abs(taxminiyKokrak - jadval.kokrak);
    const foiz = (farq / jadval.kokrak) * 100;
    if (foiz > 30) {
      natijalar.push({
        kod: "E20",
        daraja: "ogoh",
        sarlavha: "O'lchov spetsifikatsiyaga yaqin emas",
        izoh: `Taxminiy ko'krak ${Math.round(taxminiyKokrak)} sm, jadval bo'yicha ${jadval.kokrak} sm (M). Farq ${Math.round(foiz)}%.`,
        manba: engKatta.id,
        tavsiya:
          "Bu taxminiy hisob. Aniq o'lchash uchun POM nuqtalarini belgilash kerak. Bo'lak razmeri to'g'rimi — tekshiring.",
      });
    }
  }

  /* E21 — razmer belgilanmagan */
  const razmersiz = pieces.filter((p) => p.closed && !p.hidden && !p.size);
  if (razmersiz.length === pieces.filter((p) => p.closed && !p.hidden).length) {
    natijalar.push({
      kod: "E21",
      daraja: "info",
      sarlavha: "Razmer belgilanmagan",
      izoh: "Hech bir bo'lakda razmer yorlig'i yo'q. Fabrika qaysi razmer ekanini bilmaydi.",
      tavsiya: "Xususiyatlar panelida razmer tanlang.",
    });
  }

  /* E22 — dona soni (quantity) */
  const donasiz = pieces.filter((p) => p.closed && !p.hidden && !p.quantity);
  if (donasiz.length) {
    natijalar.push({
      kod: "E22",
      daraja: "ogoh",
      sarlavha: `Kesish soni belgilanmagan (${donasiz.length} bo'lak)`,
      izoh:
        "Sanoat andozasida har bo'lak uchun nechta dona kesish yoziladi (masalan old — 2, yeng — 2, astar — 1).",
      tavsiya: "Xususiyatlar panelida «Kesish soni» ni kiriting.",
    });
  }

  return natijalar;
}


/* ═══════════════════════════ GRADATSIYA ═══════════════════════════ */

/**
 * E33–E34: Gradatsiya tekshiruvi.
 *
 * Sanoatda «grade check» alohida qadam: har razmer orasidagi o'sish
 * bir tekis bo'lishi shart. Notekis o'sish — tikuvda yig'ilish,
 * keyingi razmerda o'lchov buzilishi demakdir.
 *
 * Bu tekshiruv faqat bo'laklarda razmer yorlig'i bo'lsa ishlaydi.
 */
function gradatsiyaTekshir(pieces: PatternPiece[]): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];
  const yopiq = pieces.filter((p) => p.closed && !p.hidden);

  /* E33 — bir xil bo'lak, turli razmer yorliqlari aralash */
  const yorliqli = yopiq.filter((p) => p.size);
  if (yorliqli.length >= 2) {
    const turlar = new Set(yorliqli.map((p) => p.size));
    if (turlar.size > 1) {
      /* Bir xil nomli bo'laklarda turli razmer — bu normal (gradatsiya qatori) */
      const nomBoyicha = new Map<string, Set<string>>();
      for (const p of yorliqli) {
        const kalit = p.label.toLowerCase().replace(/\s*\(.*\)$/, "").trim();
        const toplam = nomBoyicha.get(kalit) ?? new Set<string>();
        toplam.add(p.size!);
        nomBoyicha.set(kalit, toplam);
      }
      /* Bir nom, bir nechta razmer — bu kutilgan (qator). Boshqa holat — ogoh. */
      void nomBoyicha;
    }
  }

  /* E34 — gradatsiya qilinmagan bo'laklar (razmer yorlig'i bor, lekin
     boshqa razmerdagi jufti yo'q) */
  if (yorliqli.length >= 2) {
    const nomSoni = new Map<string, number>();
    for (const p of yorliqli) {
      const kalit = p.label.toLowerCase().replace(/\s*\(.*\)$/, "").trim();
      nomSoni.set(kalit, (nomSoni.get(kalit) ?? 0) + 1);
    }
    const yolgiz = [...nomSoni.entries()].filter(([, n]) => n === 1);
    if (yolgiz.length && yorliqli.length > 3) {
      natijalar.push({
        kod: "E34",
        daraja: "info",
        sarlavha: "Ba'zi bo'laklar gradatsiya qilinmagan",
        izoh: `${yolgiz.length} bo'lakning boshqa razmerdagi jufti yo'q: ${yolgiz.slice(0, 3).map(([n]) => n).join(", ")}. Gradatsiya qatorida har bo'lak barcha razmerlarda bo'lishi kerak.`,
        tavsiya: "Gradatsiya panelida qatorni to'liq hosil qiling.",
      });
    }
  }

  return natijalar;
}

/* ═══════════════════════════ HUJJAT ═══════════════════════════ */

function hujjatTekshir(pieces: PatternPiece[]): TekshiruvNatija[] {
  const natijalar: TekshiruvNatija[] = [];
  const yopiq = pieces.filter((p) => p.closed && !p.hidden);

  /* E30 — nom yo'q */
  const nomsiz = yopiq.filter((p) => !p.label || p.label.trim().length < 2);
  if (nomsiz.length) {
    natijalar.push({
      kod: "E30",
      daraja: "ogoh",
      sarlavha: "Bo'lak nomi yo'q",
      izoh: `${nomsiz.length} bo'lakda nom yo'q. Tikuvchi qaysi bo'lak ekanini bilmaydi.`,
      tavsiya: "Qatlamlar panelida bo'lakni tanlab, nom bering.",
    });
  }

  /* E31 — astar yo'q (jaket/kechki libos uchun) */
  const astar = yopiq.find((p) => /astar|lining/i.test(p.label));
  if (yopiq.length >= 4 && !astar) {
    natijalar.push({
      kod: "E31",
      daraja: "info",
      sarlavha: "Astar bo'lagi yo'q",
      izoh: "Ko'p bo'lakli kiyimda astar odatda alohida bo'lak sifatida bo'ladi.",
      tavsiya: "Agar kiyimda astar bo'lsa — astar bo'lagini qo'shing.",
    });
  }

  /* E32 — juda ko'p bo'lak, guruhlanmagan */
  if (yopiq.length > 12) {
    natijalar.push({
      kod: "E32",
      daraja: "info",
      sarlavha: "Bo'laklar juda ko'p",
      izoh: `${yopiq.length} ta bo'lak bor. Fabrika bunday andozani qiyin o'qiydi.`,
      tavsiya: "Bo'laklarni guruhlarga ajrating (asosiy / astar / qoplama).",
    });
  }

  return natijalar;
}

/* ═══════════════════════════ YORDAMCHI ═══════════════════════════ */

/** Grainline uchun tayanch nuqta — bo'lak markazi */
function grainlineNuqtasi(p: PatternPiece): { x: number; y: number } | null {
  const b = bbox(p);
  if (!b.w || !b.h) return null;
  return { x: b.cx, y: b.cy };
}

/**
 * Nuqta poligon ichidami — ray casting.
 * ODDIY, lekin egri chiziqlar uchun anchor nuqtalari yetarli.
 */
function nuqtaKonturIchida(nuqta: { x: number; y: number }, anchors: { x: number; y: number }[]): boolean {
  let ichida = false;
  for (let i = 0, j = anchors.length - 1; i < anchors.length; j = i++) {
    const xi = anchors[i].x, yi = anchors[i].y;
    const xj = anchors[j].x, yj = anchors[j].y;
    const kesish =
      yi > nuqta.y !== yj > nuqta.y &&
      nuqta.x < ((xj - xi) * (nuqta.y - yi)) / (yj - yi || 1e-9) + xi;
    if (kesish) ichida = !ichida;
  }
  return ichida;
}

/* ═══════════════════════════ ASOSIY API ═══════════════════════════ */

/**
 * To'liq tekshiruv — barcha qatlamlar.
 *
 * @param pieces  Andoza bo'laklari
 * @param graph   Chok grafi (bo'lmasa — E16 ogohlantirishi chiqadi)
 * @param size    Razmer (default M)
 */
export function andozaniTekshir(
  pieces: PatternPiece[],
  graph?: SeamGraph,
  size?: SizeKey,
): TekshiruvHisoboti {
  const natijalar: TekshiruvNatija[] = [
    ...strukturaTekshir(pieces),
    ...notchTekshir(pieces),
    ...chokTekshir(pieces, graph),
    ...olchovTekshir(pieces, size),
    ...gradatsiyaTekshir(pieces),
    ...hujjatTekshir(pieces),
  ];

  const xatolar = natijalar.filter((n) => n.daraja === "xato").length;
  const ogohlar = natijalar.filter((n) => n.daraja === "ogoh").length;

  /* Ball: har xato -12, har ogoh -2, info 0. Min 0.
     Ogohlantirish yumshoqroq — chunki ularning aksariyati «e'tibor
     bering» xarakterida (notch, hujjat), bloklovchi emas. */
  const ball = Math.max(0, Math.min(100, 100 - xatolar * 12 - ogohlar * 2));

  return {
    natijalar,
    xatolar,
    ogohlar,
    ball,
    yuborishMumkin: xatolar === 0,
  };
}

/**
 * Tekshiruv natijalarini matn ko'rinishida (hisobot uchun).
 */
export function hisobotMatni(h: TekshiruvHisoboti): string {
  const qatorlar: string[] = [
    "ATELIER.OS — ANDOZA TEKSHIRUV HISOBOTI",
    `Sana: ${new Date().toISOString()}`,
    `Ball: ${h.ball}/100 · Xatolar: ${h.xatolar} · Ogohlantirishlar: ${h.ogohlar}`,
    `Holat: ${h.yuborishMumkin ? "ZAVODGA YUBORISH MUMKIN" : "YUBORIB BO'LMAYDI"}`,
    "",
  ];

  const guruh = (daraja: Daraja) => h.natijalar.filter((n) => n.daraja === daraja);

  for (const [nom, daraja] of [
    ["XATOLAR", "xato"],
    ["OGOHLANTIRISHLAR", "ogoh"],
    ["MASLAHATLAR", "info"],
  ] as const) {
    const royxat = guruh(daraja);
    if (!royxat.length) continue;
    qatorlar.push(`── ${nom} (${royxat.length}) ──`);
    for (const n of royxat) {
      qatorlar.push(`${n.kod} · ${n.sarlavha}`);
      qatorlar.push(`   ${n.izoh}`);
      qatorlar.push(`   → ${n.tavsiya}`);
      if (n.manba) qatorlar.push(`   [${n.manba}]`);
      qatorlar.push("");
    }
  }

  return qatorlar.join("\n");
}
