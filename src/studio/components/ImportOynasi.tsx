/**
 * ATELIER.OS Studio — Fayl import oynasi
 * =======================================
 * .svg va .dxf to'liq qo'llab-quvvatlanadi.
 * .cdr / .ai / .pdf / .psd uchun aniq eksport yo'riqnomasi.
 */

import { useRef, useState } from "react";
import { faylImport, FORMATLAR, YORIQNOMA, type ImportXato } from "../lib/import.ts";
import type { PatternPiece } from "../../shared/types.ts";
import { Icon } from "../../shared/ui.tsx";

type Holat = "bosh" | "yuklanmoqda" | "xato" | "tayyor";

export function ImportOynasi({
  onClose,
  onImport,
  mavjudSoni,
}: {
  onClose: () => void;
  onImport: (pieces: PatternPiece[]) => void;
  mavjudSoni: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [holat, setHolat] = useState<Holat>("bosh");
  const [sudrab, setSudrab] = useState(false);
  const [xato, setXato] = useState<ImportXato | null>(null);
  const [natija, setNatija] = useState<{ pieces: PatternPiece[]; xabarlar: string[]; fayl: string } | null>(null);

  const qayta = async (file: File) => {
    setHolat("yuklanmoqda");
    setXato(null);
    setNatija(null);
    try {
      const res = await faylImport(file);
      setNatija({ pieces: res.pieces, xabarlar: res.xabarlar, fayl: file.name });
      setHolat("tayyor");
    } catch (e) {
      setXato(e as ImportXato);
      setHolat("xato");
    }
  };

  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    setSudrab(false);
    const f = e.dataTransfer.files?.[0];
    if (f) qayta(f);
  };

  const tasdiqla = () => {
    if (!natija) return;
    onImport(natija.pieces);
    onClose();
  };

  const yoriqnoma = xato ? YORIQNOMA[xato.format] : null;

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">
        {/* Sarlavha */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-cad-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
              <Icon name="upload" className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13px] font-bold text-cad-text">Fayl import qilish</div>
              <div className="idx text-[9.5px] text-cad-mute">SVG · DXF · JSON · CDR · AI</div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Yopish"
            className="flex h-7 w-7 items-center justify-center rounded-md text-cad-mute smooth hover:bg-cad-hover hover:text-white"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Kontent */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">

          {/* Bosh holat — drop zone */}
          {holat === "bosh" && (
            <>
              <div
                onDragOver={(e) => { e.preventDefault(); setSudrab(true); }}
                onDragLeave={() => setSudrab(false)}
                onDrop={drop}
                onClick={() => inputRef.current?.click()}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-9 text-center smooth ${
                  sudrab
                    ? "border-accent-bright bg-accent-bright/10"
                    : "border-cad-line-2 bg-cad-surface/40 hover:border-accent-bright/60 hover:bg-cad-surface"
                }`}
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
                  sudrab ? "bg-accent-bright text-cad-deep" : "bg-cad-raised text-accent-bright"
                }`}>
                  <Icon name="upload" className="h-5 w-5" />
                </div>
                <div className="mt-3 text-[13px] font-semibold text-cad-text">
                  {sudrab ? "Qo'yib yuboring" : "Faylni tashlang yoki bosing"}
                </div>
                <div className="mt-1 text-[11px] text-cad-mute">
                  .svg · .dxf · .json · .cdr · .ai · .pdf
                </div>
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".svg,.dxf,.json,.cdr,.ai,.pdf,.psd,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) qayta(f);
                }}
              />

              {/* Formatlar jadvali */}
              <div className="mt-4">
                <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">
                  Formatlar
                </div>
                <div className="space-y-1">
                  {FORMATLAR.map((f) => {
                    const rang =
                      f.holat === "to'liq" ? "text-emerald-400 bg-emerald-400/10"
                        : f.holat === "eksport" ? "text-amber-400 bg-amber-400/10"
                        : "text-cad-mute bg-cad-raised";
                    const yorliq =
                      f.holat === "to'liq" ? "to'liq"
                        : f.holat === "eksport" ? "eksport kerak"
                        : "faqat fon";
                    return (
                      <div key={f.ext} className="flex items-center gap-2.5 rounded-md border border-cad-line bg-cad-surface/60 px-2.5 py-1.5">
                        <span className={`idx flex h-6 min-w-11 items-center justify-center rounded ${rang} px-1.5 text-[9px] font-bold`}>
                          {f.ext}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[10.5px] font-medium text-cad-text">{f.nom}</span>
                          <span className="block text-[9px] text-cad-faint">{f.izoh}</span>
                        </span>
                        <span className={`idx shrink-0 rounded px-1.5 py-0.5 text-[8px] font-semibold ${rang}`}>
                          {yorliq}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-accent-bright/20 bg-accent-bright/5 px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <Icon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-bright" />
                  <p className="text-[10.5px] leading-relaxed text-cad-mute">
                    <b className="text-cad-text">CDR va AI fayllar to'g'ridan-to'g'ri ochilmaydi</b> — bular yopiq
                    format. CorelDRAW yoki Illustrator'da <b className="text-accent-bright">SVG</b> ga eksport qiling
                    (30 soniya), so'ng shu yerga yuklang. Barcha konturlar 100% saqlanadi.
                  </p>
                </div>
              </div>
            </>
          )}

          {/* Yuklanmoqda */}
          {holat === "yuklanmoqda" && (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-2 border-cad-line-2 border-t-accent-bright" />
              <div className="mt-4 text-[12.5px] font-medium text-cad-text">Fayl o'qilmoqda…</div>
              <div className="mt-1 text-[10.5px] text-cad-mute">Konturlar ajratilmoqda</div>
            </div>
          )}

          {/* Xato + yo'riqnoma */}
          {holat === "xato" && xato && (
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-3">
                <div className="flex items-start gap-2.5">
                  <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <div className="text-[12px] font-semibold text-amber-300">{xato.xato}</div>
                    {xato.yoriqnoma && (
                      <p className="mt-1 text-[11px] leading-relaxed text-cad-mute">{xato.yoriqnoma}</p>
                    )}
                  </div>
                </div>
              </div>

              {yoriqnoma && (
                <div className="rounded-lg border border-cad-line bg-cad-surface/60 p-3.5">
                  <div className="flex items-center gap-2">
                    <Icon name="palette" className="h-3.5 w-3.5 text-accent-bright" />
                    <div className="text-[11px] font-bold text-cad-text">{yoriqnoma.sarlavha}</div>
                  </div>
                  <ol className="mt-2.5 space-y-1.5">
                    {yoriqnoma.qadamlar.map((q, i) => (
                      <li key={i} className="flex gap-2 text-[10.5px] leading-relaxed text-cad-mute">
                        <span className="idx flex h-4 w-4 shrink-0 items-center justify-center rounded bg-cad-raised text-[8.5px] font-bold text-cad-text">
                          {i + 1}
                        </span>
                        {q}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-2.5 flex items-start gap-1.5 border-t border-cad-line pt-2.5">
                    <Icon name="check" className="mt-0.5 h-3 w-3 shrink-0 text-emerald-400" />
                    <p className="text-[9.5px] leading-relaxed text-cad-faint">{yoriqnoma.izoh}</p>
                  </div>
                </div>
              )}

              <button
                onClick={() => { inputRef.current?.click(); }}
                className="smooth flex h-9 w-full items-center justify-center gap-2 rounded-md bg-accent-bright text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8]"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                Boshqa fayl tanlash
              </button>
              <input
                ref={inputRef}
                type="file"
                accept=".svg,.dxf,.json,.cdr,.ai,.pdf,.psd"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) qayta(f); }}
              />
            </div>
          )}

          {/* Tayyor */}
          {holat === "tayyor" && natija && (
            <div className="flex flex-col gap-3">
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <div className="text-[12px] font-semibold text-emerald-300">
                      {natija.pieces.length} ta kontur topildi
                    </div>
                    <div className="idx text-[9.5px] text-cad-mute">{natija.fayl}</div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-cad-line bg-cad-surface/60 p-3">
                <div className="mb-2 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Natija</div>
                <ul className="space-y-1">
                  {natija.xabarlar.map((x, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[10.5px] text-cad-mute">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-bright" />
                      {x}
                    </li>
                  ))}
                  <li className="flex items-start gap-1.5 text-[10.5px] text-cad-mute">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent-bright" />
                    Mavjud obyektlar: {mavjudSoni} → yangi jami {mavjudSoni + natija.pieces.length}
                  </li>
                </ul>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => { setHolat("bosh"); setNatija(null); }}
                  className="smooth h-9 flex-1 rounded-md border border-cad-line bg-transparent text-[11.5px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text"
                >
                  Bekor
                </button>
                <button
                  onClick={tasdiqla}
                  className="smooth flex h-9 flex-[2] items-center justify-center gap-2 rounded-md bg-accent-bright text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8]"
                >
                  <Icon name="check" className="h-3.5 w-3.5" />
                  Artboardga qo'shish
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pastki eslatma */}
        <div className="flex shrink-0 items-center justify-between border-t border-cad-line px-4 py-2">
          <span className="idx text-[9px] text-cad-faint">
            Fayl brauzerda qayta ishlanadi — serverga yuborilmaydi
          </span>
          <span className="idx text-[9px] text-cad-faint">SVG 1.1 · DXF 2000+</span>
        </div>
      </div>
    </div>
  );
}
