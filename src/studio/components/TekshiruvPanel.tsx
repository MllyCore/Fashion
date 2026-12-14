/**
 * ATELIER.OS Studio — Tekshiruv paneli
 * =====================================
 *
 * Sanoatning sifat nazorati: andoza fabrikaga yuborishdan oldin
 * tekshiriladi. Bu panel:
 *
 *   1. **Struktura** — yopiq kontur, o'z-o'zini kesish, dublikat;
 *   2. **Walking** — chok juftliklari uzunligi va notch mosligi;
 *   3. **O'lchov** — POM, ease, razmer;
 *   4. **Hujjat** — nom, kesish soni, mato.
 *
 * Har xato ANIQ kod (E01...) va TAVSIYA bilan ko'rsatiladi.
 * Foydalanuvchi nima qilishni biladi — "xato bor" degan noaniq
 * xabar emas.
 */

import { useMemo, useState } from "react";
import type { PatternPiece, SeamGraph, SizeKey } from "../../shared/types.ts";
import { SIZE_KEYS, RAZMER_JADVALI } from "../../shared/types.ts";
import { andozaniTekshir, hisobotMatni, type TekshiruvHisoboti } from "../lib/validate.ts";
import { avtoChokJuftlari, choklarniYurish } from "../lib/seam.ts";
import { Icon } from "../../shared/ui.tsx";

interface Props {
  pieces: PatternPiece[];
  seamGraph: SeamGraph;
  razmer: SizeKey;
  onSetSeamGraph: (g: SeamGraph) => void;
  onSetRazmer: (r: SizeKey) => void;
  onYuklab: (matn: string, fayl: string) => void;
}

/* ═══════════ Ranglar ═══════════ */

const DARAJA_RANG: Record<string, { bg: string; text: string; border: string; nom: string }> = {
  xato: { bg: "bg-red-500/10", text: "text-red-300", border: "border-red-500/30", nom: "XATO" },
  ogoh: { bg: "bg-amber-500/10", text: "text-amber-300", border: "border-amber-500/30", nom: "OGOH" },
  info: { bg: "bg-sky-500/10", text: "text-sky-300", border: "border-sky-500/30", nom: "MASLAHAT" },
};

export function TekshiruvPanel({
  pieces, seamGraph, razmer, onSetSeamGraph, onSetRazmer, onYuklab,
}: Props) {
  const [filtr, setFiltr] = useState<"hammasi" | "xato" | "ogoh">("hammasi");
  const [ochiq, setOchiq] = useState<string | null>(null);

  /* Asosiy tekshiruv */
  const hisobot: TekshiruvHisoboti = useMemo(
    () => andozaniTekshir(pieces, seamGraph, razmer),
    [pieces, seamGraph, razmer],
  );

  /* Walking natijalari (chok juftlari bo'lsa) */
  const walking = useMemo(
    () => (seamGraph.pairs.length ? choklarniYurish(pieces, seamGraph) : []),
    [pieces, seamGraph],
  );

  const korgaziladigan = hisobot.natijalar.filter(
    (n) => filtr === "hammasi" || n.daraja === filtr,
  );

  /** Avtomatik juftlash */
  const avtoJuftlash = () => {
    const juftlar = avtoChokJuftlari(pieces);
    onSetSeamGraph({ edges: [], pairs: juftlar });
  };

  const ballRangi =
    hisobot.ball >= 85 ? "text-emerald-400"
      : hisobot.ball >= 60 ? "text-amber-400"
        : "text-red-400";

  return (
    <div className="p-2.5">
      {/* ── Umumiy ball ── */}
      <div className="flex items-center gap-3 rounded-lg border border-cad-line bg-cad-raised p-3">
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
          <svg viewBox="0 0 36 36" className="absolute inset-0 h-12 w-12 -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor"
              className="text-cad-line" strokeWidth="3" />
            <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(hisobot.ball / 100) * 94.2} 94.2`}
              className={ballRangi} />
          </svg>
          <span className={`idx relative text-[11px] font-bold tnum ${ballRangi}`}>
            {hisobot.ball}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold text-cad-text">
            {hisobot.yuborishMumkin ? "Zavodga yuborish mumkin" : "Tuzatish kerak"}
          </div>
          <div className="idx mt-0.5 text-[9px] text-cad-mute">
            {hisobot.xatolar} xato · {hisobot.ogohlar} ogohlantirish
          </div>
        </div>
      </div>

      {/* ── Chok grafi ── */}
      <div className="mt-2.5 rounded-lg border border-cad-line bg-cad-bg p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider text-cad-faint">
            Chok juftliklari
          </span>
          <span className="idx text-[9.5px] font-semibold text-cad-text tnum">
            {seamGraph.pairs.length}
          </span>
        </div>

        {seamGraph.pairs.length === 0 ? (
          <div className="mt-2">
            <p className="text-[9px] leading-relaxed text-cad-mute">
              Chok juftliklari yo'q — uzunlik solishtirish (walking) ishlamaydi.
            </p>
            <button onClick={avtoJuftlash}
              className="smooth mt-2 flex h-7 w-full items-center justify-center gap-1.5 rounded-md bg-accent-bright text-[9.5px] font-bold text-cad-deep hover:bg-[#84dbe8]">
              <Icon name="refresh" className="h-3 w-3" />
              Avtomatik juftlash
            </button>
          </div>
        ) : (
          <>
          <p className="mt-1.5 text-[8px] leading-relaxed text-cad-faint">
            Avtomatik taxmin. «Taxmin» belgisi — uzunlikka qarab juftlangan,
            haqiqiy tikuv bo'lmasligi mumkin.
          </p>
          <div className="mt-2 space-y-1">
            {walking.slice(0, 8).map((w) => {
              const pair = seamGraph.pairs.find((p) => p.id === w.pairId);
              const nomA = pieces.find((p) => p.id === pair?.a.pieceId)?.label ?? "?";
              const nomB = pieces.find((p) => p.id === pair?.b.pieceId)?.label ?? "?";
              return (
                <div key={w.pairId}
                  className={`rounded-md border px-2 py-1.5 ${
                    w.mos ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                      : "border-red-500/30 bg-red-500/[0.06]"
                  }`}>
                  <div className="flex items-center gap-1.5">
                    <Icon name={w.mos ? "check" : "alert"}
                      className={`h-3 w-3 shrink-0 ${w.mos ? "text-emerald-400" : "text-red-400"}`} />
                    <span className="min-w-0 flex-1 truncate text-[9px] font-medium text-cad-text">
                      {nomA} ↔ {nomB}
                    </span>
                    <span className={`idx text-[8.5px] tnum ${w.mos ? "text-emerald-400" : "text-red-400"}`}>
                      {w.farq > 0 ? "+" : ""}{Math.round(w.farq)}
                    </span>
                  </div>
                  <div className="idx mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[8px] text-cad-faint">
                    <span>{Math.round(w.uzunlikA)} / {Math.round(w.uzunlikB)} mm</span>
                    {w.notclar.length > 0 && <span>· {w.notclar.length} notch</span>}
                    <span className={`ml-auto rounded px-1 text-[7px] font-bold ${
                      (pair?.confidence ?? 1) >= 0.7
                        ? "bg-emerald-400/15 text-emerald-300"
                        : "bg-amber-400/15 text-amber-300"
                    }`} title="Avtomatik juftlash ishonchi">
                      {(pair?.confidence ?? 1) >= 0.7 ? "aniq" : "taxmin"}
                    </span>
                  </div>
                </div>
              );
            })}
            {walking.length > 8 && (
              <div className="idx text-center text-[8px] text-cad-faint">
                +{walking.length - 8} ta yana
              </div>
            )}
            <div className="flex gap-1 pt-1">
              <button onClick={avtoJuftlash}
                className="smooth flex h-6 flex-1 items-center justify-center gap-1 rounded-md border border-cad-line text-[8.5px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
                <Icon name="refresh" className="h-2.5 w-2.5" /> Qayta
              </button>
              <button onClick={() => onSetSeamGraph({ edges: [], pairs: [] })}
                className="smooth flex h-6 flex-1 items-center justify-center gap-1 rounded-md border border-cad-line text-[8.5px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
                <Icon name="trash" className="h-2.5 w-2.5" /> Tozalash
              </button>
            </div>
          </div>
          </>
        )}
      </div>

      {/* ── Razmer ── */}
      <div className="mt-2.5 rounded-lg border border-cad-line bg-cad-bg p-2.5">
        <div className="text-[9px] font-bold uppercase tracking-wider text-cad-faint">
          Andoza razmeri
        </div>
        <div className="mt-1.5 grid grid-cols-6 gap-1">
          {SIZE_KEYS.map((s) => (
            <button key={s} onClick={() => onSetRazmer(s)}
              className={`smooth h-7 rounded-md text-[9px] font-bold ${
                razmer === s
                  ? "bg-accent-bright text-cad-deep"
                  : "border border-cad-line text-cad-mute hover:bg-cad-hover hover:text-cad-text"
              }`}>
              {s}
            </button>
          ))}
        </div>
        <div className="idx mt-1.5 flex justify-between text-[8px] text-cad-faint">
          <span>Ko'krak</span>
          <span className="text-cad-text tnum">{RAZMER_JADVALI[razmer].kokrak} sm</span>
        </div>
        <div className="idx flex justify-between text-[8px] text-cad-faint">
          <span>Bel</span>
          <span className="text-cad-text tnum">{RAZMER_JADVALI[razmer].bel} sm</span>
        </div>
      </div>

      {/* ── Filtr ── */}
      <div className="mt-2.5 flex gap-1">
        {([
          ["hammasi", "Hammasi", hisobot.natijalar.length],
          ["xato", "Xato", hisobot.xatolar],
          ["ogoh", "Ogoh", hisobot.ogohlar],
        ] as const).map(([id, nom, soni]) => (
          <button key={id} onClick={() => setFiltr(id)}
            className={`smooth h-6 flex-1 rounded-md text-[8.5px] font-semibold ${
              filtr === id
                ? "bg-cad-hover text-cad-text"
                : "text-cad-faint hover:bg-cad-surface"
            }`}>
            {nom} {soni > 0 && <span className="tnum">·{soni}</span>}
          </button>
        ))}
      </div>

      {/* ── Natijalar ── */}
      <div className="mt-1.5 space-y-1">
        {korgaziladigan.length === 0 ? (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.05] p-3 text-center">
            <Icon name="check" className="mx-auto h-5 w-5 text-emerald-400" />
            <div className="mt-1 text-[10px] font-semibold text-emerald-300">
              {filtr === "xato" ? "Xato yo'q" : filtr === "ogoh" ? "Ogohlantirish yo'q" : "Hammasi joyida"}
            </div>
          </div>
        ) : (
          korgaziladigan.map((n, i) => {
            const r = DARAJA_RANG[n.daraja];
            const kalit = `${n.kod}-${i}`;
            const och = ochiq === kalit;
            return (
              <button key={kalit} onClick={() => setOchiq(och ? null : kalit)}
                className={`w-full rounded-md border p-2 text-left smooth ${r.border} ${r.bg} ${
                  och ? "" : "hover:brightness-110"
                }`}>
                <div className="flex items-start gap-1.5">
                  <span className={`idx mt-0.5 shrink-0 rounded px-1 text-[7.5px] font-bold ${r.text} bg-black/20`}>
                    {n.kod}
                  </span>
                  <span className="min-w-0 flex-1 text-[9.5px] font-semibold leading-snug text-cad-text">
                    {n.sarlavha}
                  </span>
                  <Icon name={och ? "chevronDown" : "chevronRight"}
                    className="mt-0.5 h-2.5 w-2.5 shrink-0 text-cad-faint" />
                </div>
                {och && (
                  <div className="mt-1.5 space-y-1 border-t border-white/[0.06] pt-1.5">
                    <p className="text-[8.5px] leading-relaxed text-cad-mute">{n.izoh}</p>
                    <p className={`text-[8.5px] leading-relaxed ${r.text}`}>
                      → {n.tavsiya}
                    </p>
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* ── Hisobot yuklab olish ── */}
      <button
        onClick={() => onYuklab(hisobotMatni(hisobot), "andoza-tekshiruv.txt")}
        className="smooth mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-cad-line bg-cad-bg text-[9.5px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
        <Icon name="download" className="h-3 w-3" />
        Hisobotni yuklab olish
      </button>
    </div>
  );
}
