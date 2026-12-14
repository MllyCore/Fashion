/**
 * ATELIER.OS Studio — AI Yordamchisi paneli
 * ==========================================
 * Tabiiy tilda buyruq yozing — yordamchi tushunib bajaradi.
 * Ekspert parser + (ulanmagan bo'lsa) lokal LLM (ai.ts gateway).
 * Har bir so'rov audit jurnaliga yoziladi (faqat meta).
 */

import { useRef, useState } from "react";
import { useStudioStore } from "../store.ts";
import { useUIStore } from "../../shared/uiStore.ts";
import { useProfilStore } from "../../modules/profile/store.ts";
import { aiSoRa, geminiSoRa, aiAuditYoz, type AiJavob } from "../../shared/ai.ts";
import { bilimTop } from "../../shared/bilim.ts";
import { buyruqTahlil, type BuyruqNatija } from "../lib/aiBuyruq.ts";
import { bashoratQil } from "../lib/aiBashorat.ts";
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

    return {
      manba: "ekspert-tizimi",
      javob: bajarildi ? `✓ ${natija.tushuntirish}` : natija.tushuntirish,
      tafsilot: natija,
    };
  };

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
      default:
        return false;
    }
  };

  const yubor = async (tayyor?: string) => {
    const so_rov = (tayyor ?? matn).trim();
    if (!so_rov || band) return;
    setMatn("");
    qosh({ kim: "siz", matn: so_rov });
    setBand(true);
    try {
      const foydalanuvchi = useProfilStore.getState().dizaynerId;
      const bolakNomlari = useStudioStore.getState().pieces.map((p) => p.label);
      const dastlabki = buyruqTahlil(so_rov, bolakNomlari);
      const amalBor = dastlabki.niyat !== "nomalum" && dastlabki.niyat !== "yordam";

      if (amalBor) {
        /* BUYRUQLAR doimo lokal — hech qanday AI'ga yuborilmaydi */
        const javob = await aiSoRa("buyruq", so_rov, () => ekspert(so_rov), foydalanuvchi);
        qosh({ kim: "ai", matn: javob.javob, manba: javob.manba });
      } else {
        /* SAVOLLAR — 1) bilim bazasi (lokal) 2) Gemini (redaktlangan) 3) ekspert */
        const bilim = bilimTop(so_rov, 1)[0];
        if (bilim && bilim.ishonch >= 0.5) {
          aiAuditYoz({ modul: "savol", manba: "ekspert-tizimi", natija: "ok", foydalanuvchi, izoh: `bilim: ${bilim.nom}` });
          qosh({ kim: "ai", matn: bilim.javob, manba: `bilim bazasi · ${bilim.nom}` });
        } else {
          const g = await geminiSoRa(so_rov, foydalanuvchi);
          if (g.ok) {
            qosh({ kim: "ai", matn: g.javob, manba: "gemini · redaktlangan" });
          } else {
            const javob = await aiSoRa("savol", so_rov, () => ekspert(so_rov), foydalanuvchi);
            qosh({ kim: "ai", matn: javob.javob, manba: javob.manba });
          }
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

          <div className="border-t border-cad-line p-2">
            {/* Tez savollar */}
            <div className="mb-1.5 flex flex-wrap gap-1">
              {["Tizim nima?", "Cut fayl nima?", "Sarfi qancha?", "Chok paylayi nima?", "Xavfsizlik qanday?"].map((s) => (
                <button key={s} onClick={() => yubor(s)} disabled={band}
                  className="idx rounded-full border border-cad-line bg-cad-surface px-2 py-0.5 text-[8px] text-cad-mute smooth hover:border-accent-bright/50 hover:text-accent-bright disabled:opacity-40">
                  {s}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input value={matn} onChange={(e) => setMatn(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") yubor(); }}
                placeholder="Savol yozing… (yordam)"
                className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
              <button onClick={() => yubor()} disabled={band}
                className="smooth flex h-8 w-8 items-center justify-center rounded-md bg-accent-bright text-cad-deep disabled:opacity-40">
                <Icon name="arrow" className="h-3.5 w-3.5" />
              </button>
            </div>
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
