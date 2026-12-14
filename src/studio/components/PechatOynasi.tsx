/**
 * ATELIER.OS Studio — Pechatga yuborish (sodda)
 * ==============================================
 * Bitta oyna · bitta tugma. Kalitlar serverda (env) — bu yerda
 * hech qanday sozlama yo'q.
 *
 * Yuborish: preview (PDF) + cut (DXF) + ish varaqasi (JSON) →
 * Tikuv / materiallar bo'limi (Factory Ops). Har bir ish dizayner
 * ID kartasi bilan muhrlanadi. AI oldindan sifatni tekshiradi.
 */

import { useState } from "react";
import type { PatternPiece, SizeMap, GarmentType, FreeStroke } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import { useProfilStore, boshHarflar } from "../../modules/profile/store.ts";
import { aiTahlil } from "../lib/aiTahlil.ts";
import { aiVaraqaTahlil } from "../lib/aiVaraqa.ts";
import { pechatgaYubor, type PechatNatija } from "../lib/pechat.ts";
import type { EksportOpsiya } from "../lib/export.ts";
import { Icon } from "../../shared/ui.tsx";

interface Props {
  onClose: () => void;
  pieces: PatternPiece[];
  w: number;
  h: number;
  sizes: SizeMap;
  garmentType: GarmentType;
  mato: { nom: string; hex: string };
  loyihaKodi: string;
  chiziqlar?: FreeStroke[];
}

export function PechatOynasi({ onClose, pieces, w, h, sizes, garmentType, mato, loyihaKodi, chiziqlar = [] }: Props) {
  const ism = useProfilStore((s) => s.ism);
  const familiya = useProfilStore((s) => s.familiya);
  const dizaynerId = useProfilStore((s) => s.dizaynerId);
  const kasb = useProfilStore((s) => s.kasb);
  const kompaniya = useProfilStore((s) => s.kompaniya);
  const avatarRang = useProfilStore((s) => s.avatarRang);

  const [band, setBand] = useState(false);
  const [natija, setNatija] = useState<PechatNatija | null>(null);

  const korinadigan = pieces.filter((p) => !p.hidden);
  const jami = Object.values(sizes).reduce((s, n) => s + (Number(n) || 0), 0);

  const kiritish = {
    designCode: loyihaKodi,
    name: `${GARMENTS[garmentType]?.labelUz ?? "Dizayn"} · ${loyihaKodi}`,
    version: 1,
    designer: `${ism} ${familiya} · ID: ${dizaynerId}`,
    garmentType,
    sizes,
    fabric: { type: mato.nom, colorName: mato.nom, colorHex: mato.hex, widthCm: 150 },
    consumption: {
      metersPerUnit: GARMENTS[garmentType]?.fabricBase ?? 1.85,
      wastePercent: GARMENTS[garmentType]?.wasteBase ?? 7.4,
    },
    marker: { ratio: "1:2:3:1:1", lengthMeters: 12.4 },
    notes: `ID karta: ${dizaynerId} · ${ism} ${familiya}`,
  };

  /* AI — avvaldan sifat tekshiruvi */
  const tahlil = aiTahlil({
    pieces,
    sizes,
    consumption: kiritish.consumption,
    marker: kiritish.marker,
    matoEniMm: 1500,
  });
  const varaqa = aiVaraqaTahlil(kiritish, pieces);
  const topilmalar = [...tahlil.topilmalar, ...varaqa.topilmalar];
  const ball = Math.min(tahlil.ball, varaqa.ball);
  const ochiq = topilmalar.filter((t) => t.holat !== "ok");
  const holat = ochiq.some((t) => t.holat === "err") ? "tuzatish kerak"
    : ochiq.length ? "ko'rib chiqish" : "tayyor";

  const opsiya: EksportOpsiya = {
    w, h, miqyos: 1, fon: true, chokPaylayi: true,
    sarlavha: loyihaKodi.toLowerCase(), kiyimTuri: garmentType, chiziqlar,
  };

  const yubor = async () => {
    setBand(true);
    setNatija(null);
    try {
      const nat = await pechatgaYubor(kiritish, pieces, opsiya,
        { ism, familiya, dizaynerId, lavozim: kasb, kompaniya });
      setNatija(nat);
    } catch (e) {
      setNatija({ ok: false, xabar: (e as Error).message });
    } finally {
      setBand(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">

        {/* Sarlavha */}
        <div className="flex shrink-0 items-center justify-between border-b border-cad-line px-4 py-3">
          <div>
            <div className="text-[13px] font-bold text-cad-text">Pechatga yuborish</div>
            <div className="idx text-[9.5px] text-cad-mute">Tikuv / materiallar bo'limi</div>
          </div>
          <button onClick={onClose} aria-label="Yopish"
            className="flex h-7 w-7 items-center justify-center rounded-md text-cad-mute smooth hover:bg-cad-hover hover:text-white">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">

          {/* ID karta */}
          <div className="flex items-center gap-3 rounded-xl border border-accent-bright/30 bg-accent-bright/[0.07] p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg text-[13px] font-bold text-white"
              style={{ background: avatarRang }}>
              {boshHarflar(ism, familiya)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-bold text-cad-text">{ism} {familiya}</div>
              <div className="idx text-[9px] text-cad-mute">{kasb} · {kompaniya}</div>
            </div>
            <div className="idx rounded-md border border-accent-bright/40 bg-accent-bright/15 px-2 py-1 text-[9.5px] font-bold text-accent-bright">
              {dizaynerId}
            </div>
          </div>

          {/* Qisqa ma'lumot */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              ["Dizayn", loyihaKodi],
              ["Jami", `${jami} dona · ${korinadigan.length} bo'lak`],
              ["AI sifat", `${ball}/100 · ${holat}`],
            ].map(([q, b]) => (
              <div key={q} className="rounded-lg border border-cad-line bg-cad-surface/60 px-2.5 py-2">
                <div className="idx text-[8px] uppercase tracking-wider text-cad-faint">{q}</div>
                <div className="mt-0.5 text-[10.5px] font-semibold text-cad-text">{b}</div>
              </div>
            ))}
          </div>

          {/* Yuboriladigan fayllar */}
          <div className="mt-3 space-y-1 rounded-lg border border-cad-line bg-cad-surface/60 p-3">
            {[
              `${loyihaKodi.toLowerCase()}-preview.pdf`,
              `${loyihaKodi.toLowerCase()}-marker.dxf`,
              `${loyihaKodi.toLowerCase()}-job.json`,
            ].map((f) => (
              <div key={f} className="flex items-center gap-2 text-[9.5px] text-cad-mute">
                <Icon name="check" className="h-3 w-3 text-emerald-400" />
                <span className="idx text-cad-text">{f}</span>
              </div>
            ))}
          </div>

          {/* AI ogohlantirish (faqat muammo bo'lsa) */}
          {ochiq.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2">
              {ochiq.slice(0, 3).map((t) => (
                <div key={t.id} className="flex items-start gap-1.5 py-0.5 text-[9.5px] text-cad-mute">
                  <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${t.holat === "err" ? "bg-red-400" : "bg-amber-400"}`} />
                  <span><b className="text-cad-text">{t.sarlavha}:</b> {t.izoh}</span>
                </div>
              ))}
            </div>
          )}

          {/* Natija */}
          {natija && (
            <div className={`mt-3 rounded-lg border p-3 ${
              natija.ok ? "border-emerald-500/25 bg-emerald-500/[0.06]" : "border-red-400/25 bg-red-400/[0.06]"
            }`}>
              <div className="flex items-start gap-2">
                <Icon name={natija.ok ? "check" : "alert"}
                  className={`mt-0.5 h-4 w-4 shrink-0 ${natija.ok ? "text-emerald-400" : "text-red-400"}`} />
                <div className="text-[10px] leading-relaxed text-cad-mute">{natija.xabar}</div>
              </div>
            </div>
          )}
        </div>

        {/* Footer — bitta tugma */}
        <div className="flex shrink-0 items-center gap-2 border-t border-cad-line px-4 py-3">
          <span className="idx hidden text-[9px] text-cad-faint sm:block">
            Kalitlar serverda himoyalangan
          </span>
          <div className="ml-auto flex gap-2">
            <button onClick={onClose}
              className="smooth h-9 rounded-full border border-cad-line px-4 text-[11px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
              Yopish
            </button>
            <button onClick={yubor} disabled={band || jami === 0}
              className="smooth flex h-9 min-w-[180px] items-center justify-center gap-2 rounded-full bg-accent-bright px-4 text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8] disabled:opacity-50">
              {band ? (
                <><span className="h-3 w-3 animate-spin rounded-full border-2 border-cad-deep/30 border-t-cad-deep" /> Yuborilmoqda…</>
              ) : (
                <><Icon name="arrow" className="h-3.5 w-3.5" /> ID karta bilan yuborish</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
