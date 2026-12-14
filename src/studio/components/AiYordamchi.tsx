/**
 * ATELIER.OS Studio — AI Yordamchisi paneli
 * ==========================================
 * Tabiiy tilda buyruq yozing — yordamchi tushunib bajaradi.
 * Ekspert parser + (ulanmagan bo'lsa) lokal LLM (ai.ts gateway).
 * Har bir so'rov audit jurnaliga yoziladi (faqat meta).
 */

import { useRef, useState } from "react";
import { useStudioStore } from "../store.ts";
import type { SizeKey } from "../../shared/types.ts";
import { useUIStore } from "../../shared/uiStore.ts";
import { useProfilStore } from "../../modules/profile/store.ts";
import { aiSoRa, geminiSoRa, type AiJavob } from "../../shared/ai.ts";
import { buyruqTahlil, type BuyruqNatija } from "../lib/aiBuyruq.ts";
import { bashoratQil } from "../lib/aiBashorat.ts";
import { andozaniTekshir } from "../lib/validate.ts";
import { uzunlikOzgartir, uzunlikXavfsiz } from "../lib/geometry.ts";
import { qadamHisobla } from "../lib/grading.ts";
import { avtoChokJuftlari, choklarniYurish } from "../lib/seam.ts";
import { polygonArea } from "../lib/geometry.ts";
import { Icon } from "../../shared/ui.tsx";

interface Xabar {
  kim: "siz" | "ai";
  matn: string;
  manba?: string;
}

export function AiYordamchi() {
  const [ochiq, setOchiq] = useState(false);
  const [matn, setMatn] = useState("");
  const [xabarlar, setXabarlar] = useState<Xabar[]>([
    { kim: "ai", matn: "Salom! Men AI yordamchiman. «yordam» deb yozing — nima qila olishimni ko'rsataman." },
  ]);
  const [band, setBand] = useState(false);
  const oxiriRef = useRef<HTMLDivElement>(null);
  const toast = useUIStore((s) => s.toast);

  const qosh = (x: Xabar) => setXabarlar((l) => [...l, x]);

  /** Ekspert javobi — buyruqni bajarish + tushuntirish */
  const ekspert = (so_rov: string): AiJavob => {
    const store = useStudioStore.getState();
    const bolakNomlari = store.pieces.map((p) => p.label);
    const natija = buyruqTahlil(so_rov, bolakNomlari);
    const bajarildi = buyruqBajar(natija);

    /* ── CHOK YURISHI — natija hisoboti ── */
    if (natija.niyat === "chok-yurish") {
      const r = sonNatijaRef.current;
      if (!r) {
        return {
          manba: "ekspert-tizimi",
          javob: "Chok juftliklari topilmadi. Har bo'lakda kamida 2 ta ochiq chekka bo'lishi kerak.",
          tafsilot: natija,
        };
      }
      const qatorlar = [
        `Chok yurishi: ${r.jami} juftlik tekshirildi.`,
        "",
        `✅ Mos: ${r.okSoni}`,
        `⚠️ Ogoh: ${r.xato.length}`,
        r.notchXato ? `🔺 Notch mos emas: ${r.notchXato}` : "",
      ];
      if (r.xato.length) {
        qatorlar.push("", "Muammolar:");
        r.xato.slice(0, 6).forEach((x) => qatorlar.push(`• ${x}`));
        if (r.xato.length > 6) qatorlar.push(`… va yana ${r.xato.length - 6} ta`);
      } else {
        qatorlar.push("", "Barcha choklar uzunlik, notch va yo'nalish bo'yicha mos.");
      }
      return {
        manba: "ekspert-tizimi",
        javob: qatorlar.filter((x) => x !== null).join("\n"),
        tafsilot: natija,
      };
    }

    /* ── GRADATSIYA — natija ── */
    if (natija.niyat === "gradatsiya") {
      const st = useStudioStore.getState();
      const maqsad = natija.matn ?? st.razmer;
      const q = qadamHisobla(st.bazaRazmer, maqsad as never);
      return {
        manba: "ekspert-tizimi",
        javob: [
          `Gradatsiya bajarildi: ${st.bazaRazmer} → ${maqsad}`,
          "",
          `Kenglik qadami: ${q.dxYon > 0 ? "+" : ""}${q.dxYon.toFixed(1)} mm (bir yon chok)`,
          `Uzunlik qadami: ${q.dUzunlik > 0 ? "+" : ""}${q.dUzunlik.toFixed(1)} mm`,
          `Ko'krak farqi: ${q.dKokrak > 0 ? "+" : ""}${q.dKokrak} sm`,
          "",
          "Gradatsiya panelida to'liq jadval va grade-check ko'rinadi.",
        ].join("\n"),
        tafsilot: natija,
      };
    }

    /* ── YORDAM — nima qila olaman ── */
    if (natija.niyat === "yordam") {
      return {
        manba: "ekspert-tizimi",
        javob: [
          "Quyidagilarni tushunaman — tabiiy tilda yozing:",
          "",
          "BUYRUQLAR (bajaraman):",
          "• «chok payi 12 mm» — chok payini o'zgartirish",
          "• «notch qo'sh» — nuqtaga notch",
          "• «yashir» / «ko'rsat» — bo'lakni yashirish/ko'rsatish",
          "• «nusxa ol» — bo'lakni nusxalash",
          "• «o'chir» — bo'lakni o'chirish",
          "• «tanla» — bo'lakni tanlash",
          "• «aylantir 90» — bo'lakni aylantirish",
          "• «yengni 20 mm qisqartir» — uzunlik o'zgarishi",
          "• «L razmerga o'tkaz» — gradatsiya",
          "• «choklarni tekshir» — seam walk",
          "",
          "MA'LUMOT (hisoblab beraman):",
          "• «sarf qancha» — mato sarfi (m/dona)",
          "• «tannarx» — dona tannarxi",
          "• «tekshir» — andoza tekshiruvi (ball, xatolar)",
          "• «nechta bo'lak» — statistika",
          "• «razmer» — joriy razmer va hajm",
          "• «choklarni tekshir» — chok mosligi",
          "",
          "Bo'lak nomini ham qo'shishingiz mumkin: «OLD PANEL yashir».",
        ].join("\n"),
        tafsilot: natija,
      };
    }

    /* Bashorat so'ralsa («sarfi», «tannarx», «bashorat») */
    if (/sarf|tannarx|bashorat|chiqindi|necha\s*metr/.test(so_rov.toLowerCase())) {
      const b = bashoratQil({
        pieces: store.pieces,
        sizes: store.sizes,
        matoEniMm: 1500,
      });
      return {
        manba: "ekspert-tizimi",
        javob: `Bashorat (ML model): sarf ≈ ${b.sarfM} m/dona · chiqindi ≈ ${b.chiqindiFoiz}% · tannarx ≈ ${b.tannarx.toLocaleString("uz-UZ")} so'm/dona · ishonch ${Math.round(b.ishonch * 100)}%`,
        tafsilot: b,
      };
    }

    /* ── TEKSHIRUV ── */
    if (natija.niyat === "tekshir") {
      const t = andozaniTekshir(store.pieces, store.seamGraph, store.razmer);
      const xatolar = t.natijalar.filter((n) => n.daraja === "xato");
      const ogohlar = t.natijalar.filter((n) => n.daraja === "ogoh");
      return {
        manba: "ekspert-tizimi",
        javob: t.yuborishMumkin
          ? `Tekshiruv: ${t.ball}/100 ✅ Yuborish mumkin. ${ogohlar.length} ogohlantirish.`
          : `Tekshiruv: ${t.ball}/100 ❌ ${xatolar.length} bloklovchi xato:\n${xatolar
              .slice(0, 5)
              .map((n) => `• ${n.kod}: ${n.sarlavha} — ${n.tavsiya}`)
              .join("\n")}`,
        tafsilot: t,
      };
    }

    /* ── STATISTIKA ── */
    if (natija.niyat === "statistika") {
      const jami = store.pieces.length;
      const yashirilgan = store.pieces.filter((p) => p.hidden).length;
      const anchorlar = store.pieces.reduce((s, p) => s + p.anchors.length, 0);
      const notclar = store.pieces.reduce(
        (s, p) => s + p.anchors.filter((a) => a.notch).length, 0,
      );
      const yuza = store.pieces.reduce((s, p) => s + Math.abs(polygonArea(p.anchors)), 0);
      return {
        manba: "ekspert-tizimi",
        javob:
          `Andoza: ${jami} bo'lak${yashirilgan ? ` (${yashirilgan} yashirilgan)` : ""} · ` +
          `${anchorlar} anchor · ${notclar} notch · ` +
          `${(yuza / 1e6).toFixed(3)} m² umumiy yuza · ` +
          `kiyim: ${store.garmentType} · razmer: ${store.razmer}`,
        tafsilot: { jami, yashirilgan, anchorlar, notclar, yuza },
      };
    }

    /* ── RAZMER ── */
    if (natija.niyat === "razmer") {
      const active = store.pieces.filter((p) => !p.hidden);
      const balandlik = active.length
        ? Math.max(...active.map((p) => Math.max(...p.anchors.map((a) => a.y))) ) -
          Math.min(...active.map((p) => Math.min(...p.anchors.map((a) => a.y))))
        : 0;
      return {
        manba: "ekspert-tizimi",
        javob:
          `Joriy razmer: ${store.razmer} · kiyim: ${store.garmentType}. ` +
          `Andoza balandligi ${Math.round(balandlik)} mm. ` +
          `Ishlab chiqarish hajmi: ` +
          Object.entries(store.sizes)
            .filter(([, v]) => Number(v) > 0)
            .map(([k, v]) => `${k}:${v}`)
            .join(" · ") || "belgilanmagan",
        tafsilot: { razmer: store.razmer, balandlik, sizes: store.sizes },
      };
    }

    return {
      manba: "ekspert-tizimi",
      javob: bajarildi ? `✓ ${natija.tushuntirish}` : natija.tushuntirish,
      tafsilot: natija,
    };
  };

  /** Chok yurishi natijasi — AI javobiga uzatiladi */
  const sonNatijaRef = useRef<{ jami: number; okSoni: number; xato: string[]; notchXato: number } | null>(null);

  /** Buyruqni store'ga tatbiq etish */
  const buyruqBajar = (n: BuyruqNatija): boolean => {
    const store = useStudioStore.getState();
    const bolaklar = store.pieces;
    const maqsad = n.qidiruv
      ? bolaklar.find((p) => p.label.toLowerCase() === n.qidiruv!.toLowerCase()) ??
        bolaklar.find((p) => p.label.toLowerCase().includes(n.qidiruv!.toLowerCase()))
      : store.selectedPieceId
        ? bolaklar.find((p) => p.id === store.selectedPieceId)
        : undefined;

    switch (n.niyat) {
      case "chok-paylayi": {
        if (n.qiymat === undefined) return false;
        const nishonlar = maqsad ? [maqsad] : bolaklar.filter((p) => p.closed);
        if (!nishonlar.length) return false;
        nishonlar.forEach((p) => store.updatePiece(p.id, { seamAllowance: n.qiymat! }));
        toast("AI yordamchi", `Chok paylayi ${n.qiymat} mm — ${nishonlar.length} ta bo'lakda`, "ok");
        return true;
      }
      case "notch-qosh": {
        const p = maqsad ?? (store.selectedPieceId ? bolaklar.find((x) => x.id === store.selectedPieceId) : undefined);
        if (!p || !p.anchors.length) return false;
        store.updateAnchor(p.id, p.anchors.length - 1, { notch: true });
        toast("AI yordamchi", `${p.label} oxirgi nuqtaga notch qo'shildi`, "ok");
        return true;
      }
      case "yashir": {
        const nishonlar = maqsad ? [maqsad] : store.selectedPieceId ? bolaklar.filter((p) => p.id === store.selectedPieceId) : [];
        nishonlar.forEach((p) => store.updatePiece(p.id, { hidden: true }));
        toast("AI yordamchi", `${nishonlar.length || 0} ta bo'lak yashirildi`, "ok");
        return nishonlar.length > 0;
      }
      case "korsat": {
        if (maqsad) store.updatePiece(maqsad.id, { hidden: false });
        else bolaklar.forEach((p) => store.updatePiece(p.id, { hidden: false }));
        toast("AI yordamchi", "Bo'laklar ko'rsatildi", "ok");
        return true;
      }
      case "nusxa": {
        const p = maqsad ?? (store.selectedPieceId ? bolaklar.find((x) => x.id === store.selectedPieceId) : undefined);
        if (!p) return false;
        const nusxa = {
          ...p,
          id: `${p.id}-nusxa-${Date.now().toString(36)}`,
          label: `${p.label} (nusxa)`,
          ox: p.ox + 40,
          oy: p.oy + 40,
          anchors: p.anchors.map((a, i) => ({ ...a, id: `${p.id}-n-${i}` })),
        };
        store.setPieces([...bolaklar, nusxa]);
        store.selectPiece(nusxa.id);
        toast("AI yordamchi", `${p.label} nusxalandi`, "ok");
        return true;
      }
      case "ochir": {
        const p = maqsad ?? (store.selectedPieceId ? bolaklar.find((x) => x.id === store.selectedPieceId) : undefined);
        if (!p) return false;
        store.setPieces(bolaklar.filter((x) => x.id !== p.id));
        store.selectPiece(null);
        toast("AI yordamchi", `${p.label} o'chirildi`, "ok");
        return true;
      }
      case "tanla": {
        if (!maqsad) return false;
        store.selectPiece(maqsad.id);
        toast("AI yordamchi", `${maqsad.label} tanlandi`, "ok");
        return true;
      }
      case "aylantir": {
        const p = maqsad ?? (store.selectedPieceId ? bolaklar.find((x) => x.id === store.selectedPieceId) : undefined);
        if (!p) return false;
        store.updatePiece(p.id, { rotation: (p.rotation || 0) + (n.qiymat ?? 90) });
        toast("AI yordamchi", `${p.label} ${n.qiymat ?? 90}° aylantirildi`, "ok");
        return true;
      }
      case "gradatsiya": {
        /* Razmerga o'tish — o'lchov jadvali bo'yicha gradatsiya */
        const maqsad = n.matn as SizeKey | undefined;
        if (!maqsad) {
          toast("AI yordamchi", "Qaysi razmer? «L razmerga o'tkaz» deb yozing", "warn");
          return false;
        }
        const baza = store.bazaPieces ?? store.pieces;
        const bazaR = store.bazaPieces ? store.bazaRazmer : store.razmer;
        const q = qadamHisobla(bazaR, maqsad);
        store.razmergaOt(maqsad);
        toast(
          "AI yordamchi",
          `${bazaR} → ${maqsad}: kenglik ${q.dxYon > 0 ? "+" : ""}${q.dxYon.toFixed(0)} mm, uzunlik ${q.dUzunlik > 0 ? "+" : ""}${q.dUzunlik.toFixed(0)} mm`,
          "ok",
        );
        void baza;
        return true;
      }

      case "chok-yurish": {
        /* Seam walk — chok juftliklarini yurib tekshirish.
           Grafi bo'sh bo'lsa avtomatik juftlash ishlatiladi. */
        const graf = store.seamGraph.pairs.length
          ? store.seamGraph
          : { ...store.seamGraph, pairs: avtoChokJuftlari(bolaklar) };
        if (!graf.pairs.length) {
          toast("AI yordamchi", "Chok juftliklari topilmadi — andozada kamida 2 bo'lak kerak", "warn");
          return false;
        }
        const natijalar = choklarniYurish(bolaklar, graf);
        const xato = natijalar.filter((r) => !r.mos || !r.yonalishOk);
        const notchXato = natijalar.filter((r) => r.xabar?.includes("Notch"));
        const jami = natijalar.length;
        const okSoni = jami - xato.length;

        if (jami === 0) {
          toast("AI yordamchi", "Tekshirish uchun chok juftligi yo'q", "warn");
          return false;
        }

        /* Batafsil javob — AI paneliga yoziladi */
        sonNatijaRef.current = {
          jami, okSoni,
          xato: xato.map((r) => r.xabar ?? `Juftlik ${r.pairId}: farq ${Math.round(r.farq)} mm`),
          notchXato: notchXato.length,
        };

        toast(
          "AI yordamchi",
          `${jami} juftlik: ${okSoni} mos, ${xato.length} ogoh${notchXato.length ? `, ${notchXato.length} notch` : ""}`,
          xato.length ? "warn" : "ok",
        );
        return true;
      }

      case "uzunlik": {
        /* Uzunlik o'zgarishi — grading usuli:
           pastki chet suriladi, yuqori chet qotib turadi.
           Bo'lak ko'rsatilmagan bo'lsa — tanlangan yoki barcha yopiq. */
        const nishonlar = maqsad
          ? [maqsad]
          : store.selectedPieceId
            ? bolaklar.filter((p) => p.id === store.selectedPieceId)
            : bolaklar.filter((p) => p.closed && !p.hidden);
        if (!nishonlar.length) return false;

        if (n.qiymat === undefined || n.qiymat <= 0) {
          toast("AI yordamchi", "Miqdor ko'rsatilmagan — «20 mm qisqartir» deb yozing", "warn");
          return false;
        }

        const delta = n.yonalish === "uzaytir" ? n.qiymat : -n.qiymat;

        /* Xavfsizlik: qisqartirish bo'lak balandligining 80% idan oshmasin */
        const xavfli = nishonlar.filter((p) => !uzunlikXavfsiz(p, delta));
        if (xavfli.length) {
          toast(
            "AI yordamchi",
            `${xavfli.map((p) => p.label).join(", ")} juda qisqaradi — miqdorni kamaytiring`,
            "warn",
          );
          return false;
        }

        let bajarildi = 0;
        nishonlar.forEach((p) => {
          const yangi = uzunlikOzgartir(p, delta);
          /* Qo'lda yangilash — updatePiece butun anchors massivini oladi */
          store.updatePiece(p.id, { anchors: yangi.anchors });
          bajarildi++;
        });

        toast(
          "AI yordamchi",
          `${bajarildi} ta bo'lak ${n.qiymat} mm ${n.yonalish === "uzaytir" ? "uzaytirildi" : "qisqartirildi"}`,
          "ok",
        );
        return true;
      }
      default:
        return false;
    }
  };

  const yubor = async () => {
    const so_rov = matn.trim();
    if (!so_rov || band) return;
    setMatn("");
    qosh({ kim: "siz", matn: so_rov });
    setBand(true);
    try {
      const foydalanuvchi = useProfilStore.getState().dizaynerId;
      const bolakNomlari = useStudioStore.getState().pieces.map((p) => p.label);
      const dastlabki = buyruqTahlil(so_rov, bolakNomlari);

      /* ── LOKAL EKSPERT QAMROVI ──
         Quyidagilar bazadan (tarmoqsiz) hal qilinadi — model shart emas:
           · BUYRUQLAR (chok payi, notch, yashir...)
           · SO'ROVLAR (sarf, tannarx, tekshir, statistika, razmer)
           · YORDAM (nima qila olaman)

         Ilgari faqat buyruqlar lokal edi va «yordam» Gemini'ga ketardi.
         Gemini esa aniq ro'yxatni bilmaydi — «help» yoki umumiy javob
         qaytarardi. Foydalanuvchi aynan shundan shikoyat qilgan. */
      const LOKAL = new Set([
        "chok-paylayi", "notch-qosh", "yashir", "korsat", "nusxa",
        "ochir", "tanla", "aylantir",
        "sarf", "tannarx", "tekshir", "statistika", "razmer", "yordam",
        "uzunlik", "gradatsiya", "chok-yurish",
      ]);
      const lokalBor = LOKAL.has(dastlabki.niyat);

      if (lokalBor) {
        /* Ekspert tizimi — darhol, tarmoqsiz, ishonchli javob */
        const javob = await aiSoRa("buyruq", so_rov, () => ekspert(so_rov), foydalanuvchi);
        qosh({ kim: "ai", matn: javob.javob, manba: javob.manba });
      } else {
        /* ERKIN SAVOL — Gemini (redaktlangan matn), bo'lmasa ekspert */
        const g = await geminiSoRa(so_rov, foydalanuvchi);
        if (g.ok && g.javob) {
          qosh({ kim: "ai", matn: g.javob, manba: "gemini · redaktlangan" });
        } else {
          const javob = await aiSoRa("savol", so_rov, () => ekspert(so_rov), foydalanuvchi);
          const sabab = g.ok ? "" : `\n\n(Gemini javob bermadi: ${g.javob.slice(0, 120)})`;
          qosh({ kim: "ai", matn: javob.javob + sabab, manba: javob.manba });
        }
      }
    } catch (e) {
      qosh({ kim: "ai", matn: `Xato: ${(e as Error).message}` });
    } finally {
      setBand(false);
    }
  };

  return (
    <div className="fixed bottom-10 right-4 z-[120] flex flex-col items-end gap-2">
      {ochiq && (
        <div className="flex h-[380px] w-[330px] flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">
          <div className="flex items-center justify-between border-b border-cad-line px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent-bright/15 text-accent-bright">
                <Icon name="spark" className="h-3 w-3" />
              </span>
              <div>
                <div className="text-[11px] font-bold text-cad-text">AI Yordamchi</div>
                <div className="idx text-[8px] text-cad-faint">
                  savollar → Gemini · buyruqlar → lokal
                </div>
              </div>
            </div>
            <button onClick={() => setOchiq(false)}
              className="flex h-6 w-6 items-center justify-center rounded text-cad-mute hover:bg-cad-hover hover:text-white">
              <Icon name="close" className="h-3 w-3" />
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {xabarlar.map((x, i) => (
              <div key={i} className={`flex ${x.kim === "siz" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] rounded-xl px-2.5 py-1.5 text-[9.5px] leading-relaxed ${
                  x.kim === "siz"
                    ? "bg-accent-bright/20 text-cad-text"
                    : "bg-cad-surface text-cad-mute"
                }`}>
                  {x.matn}
                  {x.manba && <div className="idx mt-0.5 text-[7.5px] text-cad-faint">{x.manba}</div>}
                </div>
              </div>
            ))}
            <div ref={oxiriRef} />
          </div>

          <div className="flex gap-1.5 border-t border-cad-line p-2">
            <input value={matn} onChange={(e) => setMatn(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") yubor(); }}
              placeholder="Buyruq yozing… (yordam)"
              className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
            <button onClick={yubor} disabled={band}
              className="smooth flex h-8 w-8 items-center justify-center rounded-md bg-accent-bright text-cad-deep disabled:opacity-40">
              <Icon name="arrow" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <button onClick={() => setOchiq(!ochiq)}
        className="smooth flex h-11 w-11 items-center justify-center rounded-full bg-accent-bright text-cad-deep shadow-lg hover:bg-[#84dbe8]"
        title="AI Yordamchi">
        <Icon name="spark" className="h-5 w-5" />
      </button>
    </div>
  );
}
