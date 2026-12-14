/**
 * ATELIER.OS Studio — Eksport oynasi
 * ====================================
 * SVG · PDF · EPS · AI · PSD · PNG · JSON · DXF · HPGL — haqiqiy fayl saqlash.
 * Ish paketi: preview (PDF) + cut (DXF) + ish varaqasi (JSON) + ixtiyoriy fayllar.
 * CDR — yopiq format, manba sifatida qabul qilinadi (SVG/EPS tavsiya etiladi).
 */

import { useMemo, useState } from "react";
import type { PatternPiece, SizeMap, GarmentType, FreeStroke } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import {
  svgYasash, pdfYasash, epsYasash, psdYasash, rasterYasash, yuklabOl,
  EKSPORT_FORMATLAR, HOLAT_YORLIGI, type EksportFormat, type EksportOpsiya,
} from "../lib/export.ts";
import { dxfYasash, hpglYasash } from "../lib/cut.ts";
import { aiTahlil, type TopilmaHolat } from "../lib/aiTahlil.ts";
import { faoliyatQosh } from "../../shared/faoliyat.ts";
import {
  paketYasash, jobSheetYasash, paketNomlari, type ManbaFormat, type IshVaraqasiKiritish,
} from "../lib/jobSheet.ts";
import { Icon } from "../../shared/ui.tsx";

interface Props {
  onClose: () => void;
  pieces: PatternPiece[];
  manba: HTMLCanvasElement | null;
  w: number;
  h: number;
  sizes: SizeMap;
  garmentType: GarmentType;
  mato: { nom: string; hex: string };
  loyihaKodi: string;
  chiziqlar?: FreeStroke[];
}

export function ExportOynasi({ onClose, pieces, manba, w, h, sizes, garmentType, mato, loyihaKodi, chiziqlar = [] }: Props) {
  const [format, setFormat] = useState<EksportFormat>("svg");
  const [miqyos, setMiqyos] = useState(2);
  const [fon, setFon] = useState(true);
  const [chok, setChok] = useState(true);
  const [sarlavha, setSarlavha] = useState(`atelier-${loyihaKodi.toLowerCase()}`);
  const [natija, setNatija] = useState<{ fayl: string; hajm: string; format: EksportFormat; royxat?: string[] } | null>(null);
  const [band, setBand] = useState(false);
  const [xato, setXato] = useState<string | null>(null);

  /* ── Ish varaqasi (job sheet) maydonlari ── */
  const [designCode, setDesignCode] = useState(loyihaKodi);
  const [designName, setDesignName] = useState(GARMENTS[garmentType]?.labelUz ?? "Dizayn");
  const [versiya, setVersiya] = useState(1);
  const [dizayner, setDizayner] = useState("");
  const [matoTuri, setMatoTuri] = useState("");
  const [matoEni, setMatoEni] = useState(150);
  const [markerNisbat, setMarkerNisbat] = useState("1:2:3:1:1");
  const [markerUzunlik, setMarkerUzunlik] = useState(12.4);
  const [eslatma, setEslatma] = useState("Chok paylayi 10 mm; armhole bo'yida notchlar.");

  /* ── Paket sozlamalari ── */
  const [qoshPlt, setQoshPlt] = useState(false);
  const [qoshThumb, setQoshThumb] = useState(true);
  const [manbaFormat, setManbaFormat] = useState<ManbaFormat>(null);

  const meta = EKSPORT_FORMATLAR.find((f) => f.id === format)!;
  const korinadigan = useMemo(() => pieces.filter((p) => !p.hidden), [pieces]);
  const cdr = format === "cdr";
  const ishKitobi = format === "job" || format === "paket";

  const tahlil = useMemo(
    () => aiTahlil({
      pieces,
      sizes,
      consumption: {
        metersPerUnit: GARMENTS[garmentType]?.fabricBase ?? 1.85,
        wastePercent: GARMENTS[garmentType]?.wasteBase ?? 7.4,
      },
      marker: { ratio: markerNisbat || "1:1", lengthMeters: markerUzunlik },
      matoEniMm: matoEni * 10,
    }),
    [pieces, sizes, garmentType, markerNisbat, markerUzunlik, matoEni],
  );

  const opsiya: EksportOpsiya = {
    w, h, miqyos, fon, chokPaylayi: chok,
    sarlavha, kiyimTuri: garmentType, chiziqlar,
  };

  const faylNomi = (ext: string) =>
    `${sarlavha.replace(/[^\w\u0400-\u04FF.-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "atelier"}.${ext}`;

  const hajmMatni = (bayt: number) =>
    bayt < 1024 ? `${bayt} B` : bayt < 1024 * 1024 ? `${(bayt / 1024).toFixed(1)} KB` : `${(bayt / 1024 / 1024).toFixed(2)} MB`;

  const loyiha = () => ({
    versiya: 1,
    platforma: "ATELIER.OS AI Studio",
    kod: loyihaKodi,
    yaratilgan: new Date().toISOString(),
    kiyimTuri: garmentType,
    mato,
    razmerlar: sizes,
    olcham: { w, h, birlik: "mm" },
    bo_laklar: pieces.map((p) => ({
      id: p.id, nom: p.label, yopiq: p.closed,
      x: p.ox, y: p.oy, aylantirish: p.rotation,
      chokPaylayi: p.seamAllowance, ipYonalishi: p.grainAngle,
      korinadi: !p.hidden,
      nuqtalar: p.anchors.map((a) => ({
        id: a.id, x: a.x, y: a.y, cpIn: a.cpIn, cpOut: a.cpOut, notch: a.notch ?? false,
      })),
    })),
  });

  const ishVaraqasiKiritish = (): IshVaraqasiKiritish => ({
    designCode: designCode.trim() || loyihaKodi,
    name: designName.trim() || "Dizayn",
    version: versiya,
    designer: dizayner.trim(),
    garmentType,
    sizes,
    fabric: { type: matoTuri.trim(), colorName: mato.nom, colorHex: mato.hex, widthCm: matoEni },
    consumption: {
      metersPerUnit: GARMENTS[garmentType]?.fabricBase ?? 1.85,
      wastePercent: GARMENTS[garmentType]?.wasteBase ?? 7.4,
    },
    marker: { ratio: markerNisbat.trim() || "1:1", lengthMeters: markerUzunlik },
    notes: eslatma,
  });

  const thumbYasash = async (): Promise<Blob | null> => {
    if (!manba) return null;
    const cv = rasterYasash(manba, { ...opsiya, miqyos: 1 }, "png");
    if (!cv) return null;
    return new Promise((res) => cv.toBlob(res, "image/png"));
  };

  const saqla = async () => {
    setXato(null);
    setNatija(null);
    setBand(true);

    try {
      if (!korinadigan.length && format !== "json" && format !== "job") {
        setXato("Sahnada ko'rinadigan obyekt yo'q. Avval lekalo chizing yoki import qiling.");
        setBand(false);
        return;
      }

      if (format === "svg") {
        const matn = svgYasash(pieces, opsiya);
        yuklabOl(matn, faylNomi("svg"), meta.mime);
        setNatija({ fayl: faylNomi("svg"), hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "pdf") {
        const bayt = pdfYasash(pieces, opsiya);
        yuklabOl(bayt, faylNomi("pdf"), "application/pdf");
        setNatija({ fayl: faylNomi("pdf"), hajm: hajmMatni(bayt.byteLength), format });
      } else if (format === "eps") {
        const matn = epsYasash(pieces, opsiya);
        yuklabOl(matn, faylNomi("eps"), "application/postscript");
        setNatija({ fayl: faylNomi("eps"), hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "ai") {
        const bayt = pdfYasash(pieces, opsiya);
        yuklabOl(bayt, faylNomi("ai"), "application/pdf");
        setNatija({ fayl: faylNomi("ai"), hajm: hajmMatni(bayt.byteLength), format });
      } else if (format === "json") {
        const matn = JSON.stringify(loyiha(), null, 2);
        yuklabOl(matn, faylNomi("json"), "application/json");
        setNatija({ fayl: faylNomi("json"), hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "png") {
        const cv = rasterYasash(manba, opsiya, "png");
        if (!cv) { setXato("Raster manba topilmadi. Sahifani yangilab ko'ring."); setBand(false); return; }
        const blob: Blob | null = await new Promise((res) => cv.toBlob(res, "image/png"));
        if (!blob) { setXato("PNG yaratilmadi."); setBand(false); return; }
        yuklabOl(blob, faylNomi("png"), "image/png");
        setNatija({ fayl: faylNomi("png"), hajm: hajmMatni(blob.size), format });
      } else if (format === "psd") {
        const cv = rasterYasash(manba, opsiya, "psd");
        if (!cv) { setXato("Raster manba topilmadi."); setBand(false); return; }
        const ctx = cv.getContext("2d")!;
        const img = ctx.getImageData(0, 0, cv.width, cv.height);
        const bayt = psdYasash(img);
        yuklabOl(bayt, faylNomi("psd"), meta.mime);
        setNatija({ fayl: faylNomi("psd"), hajm: hajmMatni(bayt.byteLength), format });
      } else if (format === "dxf") {
        const matn = dxfYasash(pieces, opsiya);
        yuklabOl(matn, faylNomi("dxf"), meta.mime);
        setNatija({ fayl: faylNomi("dxf"), hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "plt") {
        const matn = hpglYasash(pieces, opsiya);
        yuklabOl(matn, faylNomi("plt"), meta.mime);
        setNatija({ fayl: faylNomi("plt"), hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "job") {
        const k = ishVaraqasiKiritish();
        const nomlar = paketNomlari(k.designCode, manbaFormat);
        const varaq = jobSheetYasash(k, { preview: nomlar.preview, cut: nomlar.cut, source: nomlar.source });
        const matn = JSON.stringify(varaq, null, 2);
        yuklabOl(matn, nomlar.job, "application/json");
        setNatija({ fayl: nomlar.job, hajm: hajmMatni(new Blob([matn]).size), format });
      } else if (format === "paket") {
        const k = ishVaraqasiKiritish();
        const thumb = qoshThumb ? await thumbYasash() : null;
        let rasm: HTMLCanvasElement | null = null;
        if (manbaFormat === "psd") rasm = rasterYasash(manba, opsiya, "psd");

        const fayllar = paketYasash(k, pieces, opsiya, {
          plt: qoshPlt,
          thumb,
          manba: manbaFormat,
          rasm,
        });

        let jami = 0;
        const royxat: string[] = [];
        for (const f of fayllar) {
          const blob = f.mazmun instanceof Blob ? f.mazmun : new Blob([f.mazmun as BlobPart], { type: f.mime });
          jami += blob.size;
          royxat.push(`${f.nom} (${hajmMatni(blob.size)})`);
          yuklabOl(blob, f.nom, f.mime);
          await new Promise((r) => setTimeout(r, 300));
        }
        setNatija({ fayl: `${k.designCode} · ${fayllar.length} ta fayl`, hajm: hajmMatni(jami), format, royxat });
        faoliyatQosh("eksport", `Ish paketi yaratildi: ${k.designCode} (${fayllar.length} fayl)`);
      } else if (format === "cdr") {
        /* CDR yaratilmaydi — tavsiya beriladi */
        setBand(false);
        return;
      }
    } catch (e) {
      setXato(`Eksport xatosi: ${(e as Error).message}`);
    }
    setBand(false);
  };

  const svgYuklab = () => {
    const matn = svgYasash(pieces, opsiya);
    yuklabOl(matn, faylNomi("svg"), "image/svg+xml");
    setNatija({ fayl: faylNomi("svg"), hajm: hajmMatni(new Blob([matn]).size), format: "svg" });
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">
        {/* Sarlavha */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-cad-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
              <Icon name="download" className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13px] font-bold text-cad-text">Eksport</div>
              <div className="idx text-[9.5px] text-cad-mute">
                {korinadigan.length} obyekt · {w}×{h} mm
              </div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Yopish"
            className="flex h-7 w-7 items-center justify-center rounded-md text-cad-mute smooth hover:bg-cad-hover hover:text-white">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {/* Formatlar */}
          <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Format</div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {EKSPORT_FORMATLAR.map((f) => {
              const on = format === f.id;
              const h2 = HOLAT_YORLIGI[f.holat];
              return (
                <button key={f.id} onClick={() => { setFormat(f.id); setNatija(null); setXato(null); }}
                  className={`group relative flex flex-col items-start gap-1 rounded-lg border p-2.5 text-left smooth ${
                    on ? "border-accent-bright/60 bg-accent-bright/10" : "border-cad-line bg-cad-surface/50 hover:border-cad-line-2 hover:bg-cad-surface"
                  }`}>
                  <div className="flex w-full items-center justify-between">
                    <span className={`idx text-[11px] font-bold ${on ? "text-accent-bright" : "text-cad-text"}`}>{f.nom}</span>
                    <span className={`idx rounded px-1 py-0.5 text-[7px] font-semibold ${h2.rang}`}>{h2.matn}</span>
                  </div>
                  <span className="text-[9px] leading-snug text-cad-mute">{f.tur}</span>
                </button>
              );
            })}
          </div>

          {/* Format ma'lumoti */}
          <div className="mt-3 rounded-lg border border-cad-line bg-cad-surface/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-semibold text-cad-text">{meta.nom} · {meta.izoh}</div>
              <span className={`idx shrink-0 rounded px-1.5 py-0.5 text-[8px] font-semibold ${HOLAT_YORLIGI[meta.holat].rang}`}>
                {HOLAT_YORLIGI[meta.holat].matn}
              </span>
            </div>
            <div className="idx mt-1.5 text-[9.5px] text-cad-faint">Ochadi: {meta.dasturlar}</div>
            {meta.tavsiya && (
              <div className="mt-2 flex items-start gap-1.5 border-t border-cad-line pt-2">
                <Icon name="info" className="mt-0.5 h-3 w-3 shrink-0 text-amber-400" />
                <p className="text-[9.5px] leading-relaxed text-cad-mute">{meta.tavsiya}</p>
              </div>
            )}
          </div>

          {/* CDR maxsus holat */}
          {cdr && (
            <div className="mt-3 rounded-lg border border-red-400/25 bg-red-400/[0.06] p-3">
              <div className="flex items-start gap-2">
                <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                <div>
                  <div className="text-[11px] font-semibold text-red-300">CDR — faqat manba (source) sifatida</div>
                  <p className="mt-1 text-[10px] leading-relaxed text-cad-mute">
                    CorelDRAW formati yopiq — brauzerda yaratilmaydi. Ishchilarga ham ko'rsatilmaydi
                    (brauzer ochmaydi). Uni <b className="text-cad-text">manba fayl</b> sifatida saqlang:
                    CorelDRAW'da <b className="text-cad-text">SVG yoki EPS ni ochib</b>,
                    <b className="text-cad-text"> File → Save As → CDR</b> qiling va ish paketi bilan yuboring.
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button onClick={svgYuklab}
                      className="smooth flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-accent-bright text-[10px] font-bold text-cad-deep hover:bg-[#84dbe8]">
                      <Icon name="download" className="h-3 w-3" /> SVG yuklab olish
                    </button>
                    <button onClick={() => { setFormat("eps"); setNatija(null); }}
                      className="smooth flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border border-cad-line bg-transparent text-[10px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
                      EPS tanlash
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* AI tahlil — ishlab chiqarishga topshirishdan oldin */}
          {ishKitobi && (
            <div className="mt-3 rounded-lg border border-cad-line bg-cad-surface/60 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Icon name="spark" className="h-3.5 w-3.5 text-accent-bright" />
                  <span className="text-[11px] font-semibold text-cad-text">AI tahlil — ish tayyorligi</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`idx rounded px-1.5 py-0.5 text-[9px] font-semibold ${
                    tahlil.xulosa === "tayyor" ? "text-emerald-400 bg-emerald-400/10"
                    : tahlil.xulosa === "ko'rib chiqish" ? "text-amber-400 bg-amber-400/10"
                    : "text-red-400 bg-red-400/10"}`}>
                    {tahlil.xulosa}
                  </span>
                  <span className="idx text-[11px] font-bold text-cad-text">{tahlil.ball}/100</span>
                </div>
              </div>
              <div className="mt-2 space-y-1">
                {tahlil.topilmalar.map((t) => {
                  const rang: Record<TopilmaHolat, string> = {
                    ok: "text-emerald-400", warn: "text-amber-400", err: "text-red-400",
                  };
                  return (
                    <div key={t.id} className="flex items-start gap-1.5 text-[9.5px] leading-relaxed">
                      <span className={`mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        t.holat === "ok" ? "bg-emerald-400" : t.holat === "warn" ? "bg-amber-400" : "bg-red-400"
                      }`} />
                      <div className="min-w-0">
                        <span className={`font-semibold ${rang[t.holat]}`}>{t.sarlavha}:</span>{" "}
                        <span className="text-cad-mute">{t.izoh}</span>
                        {t.tavsiya && <div className="text-cad-faint">→ {t.tavsiya}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="idx mt-2 border-t border-cad-line pt-2 text-[9px] text-cad-faint">
                Geometriya bo'yicha: sarf ≈ {tahlil.hisoblanganSarf.toFixed(2)} m/dona ·
                marker ≈ {tahlil.hisoblanganMarker.toFixed(1)} m ·
                bandlik {(tahlil.hisoblanganBandlik * 100).toFixed(0)}%
              </div>
            </div>
          )}

          {/* Ish varaqasi maydonlari */}
          {ishKitobi && (
            <div className="mt-3 space-y-2.5">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Ish varaqasi (job sheet)</div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Dizayn kodi</span>
                  <input value={designCode} onChange={(e) => setDesignCode(e.target.value)}
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Nomi</span>
                  <input value={designName} onChange={(e) => setDesignName(e.target.value)}
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Versiya</span>
                  <input type="number" min={1} value={versiya} onChange={(e) => setVersiya(Number(e.target.value) || 1)}
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Dizayner</span>
                  <input value={dizayner} onChange={(e) => setDizayner(e.target.value)} placeholder="ism"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Mato turi</span>
                  <input value={matoTuri} onChange={(e) => setMatoTuri(e.target.value)} placeholder="Oxford cotton"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Mato eni (sm)</span>
                  <input type="number" min={1} value={matoEni} onChange={(e) => setMatoEni(Number(e.target.value) || 150)}
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Marker nisbati</span>
                  <input value={markerNisbat} onChange={(e) => setMarkerNisbat(e.target.value)} placeholder="1:2:3:1:1"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Marker (m)</span>
                  <input type="number" min={0} step={0.1} value={markerUzunlik} onChange={(e) => setMarkerUzunlik(Number(e.target.value) || 0)}
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                </label>
              </div>
              <label className="flex items-start gap-2">
                <span className="idx w-20 shrink-0 pt-2 text-[9.5px] text-cad-mute">Eslatma</span>
                <textarea value={eslatma} onChange={(e) => setEslatma(e.target.value)} rows={2}
                  className="min-w-0 flex-1 resize-none rounded-md border border-cad-line bg-cad-deep px-2.5 py-1.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
              </label>
              <div className="idx text-[9px] text-cad-faint">
                Sarf: {GARMENTS[garmentType]?.fabricBase ?? 1.85} m/dona · chiqindi {GARMENTS[garmentType]?.wasteBase ?? 7.4}% ·
                mato: {mato.nom} {mato.hex}
              </div>
            </div>
          )}

          {/* Paket sozlamalari */}
          {format === "paket" && (
            <div className="mt-3 space-y-2">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Paket tarkibi</div>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={qoshThumb} onChange={(e) => setQoshThumb(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#6ed0e0]" />
                <span className="text-[10.5px] text-cad-mute">PNG miniatyura (ixtiyoriy preview)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={qoshPlt} onChange={(e) => setQoshPlt(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#6ed0e0]" />
                <span className="text-[10.5px] text-cad-mute">HPGL/PLT kesish fayli (plotter bo'lsa)</span>
              </label>
              <label className="flex items-center gap-2">
                <span className="idx w-20 shrink-0 text-[9.5px] text-cad-mute">Manba fayl</span>
                <div className="flex gap-1">
                  {([null, "ai", "eps", "psd"] as ManbaFormat[]).map((m) => (
                    <button key={String(m)} onClick={() => setManbaFormat(m)}
                      className={`idx h-7 rounded-md px-2.5 text-[10px] font-semibold smooth ${
                        manbaFormat === m ? "bg-accent-bright text-cad-deep" : "border border-cad-line text-cad-mute hover:bg-cad-hover hover:text-cad-text"
                      }`}>
                      {m ? `.${m}` : "yo'q"}
                    </button>
                  ))}
                </div>
                <span className="idx ml-auto text-[9px] text-cad-faint">.cdr — CorelDRAW'da saqlanadi</span>
              </label>
            </div>
          )}

          {/* Sozlamalar */}
          {!cdr && !ishKitobi && (
            <div className="mt-3 space-y-2.5">
              <div className="mb-1 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Sozlamalar</div>

              <label className="flex items-center gap-2">
                <span className="idx w-16 shrink-0 text-[9.5px] text-cad-mute">Fayl nomi</span>
                <input value={sarlavha} onChange={(e) => setSarlavha(e.target.value)}
                  className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10.5px] text-cad-text outline-none smooth focus:border-accent-bright/50" />
                <span className="idx shrink-0 text-[9.5px] text-cad-faint">.{meta.kengaytma}</span>
              </label>

              {(format === "png" || format === "psd") && (
                <div className="flex items-center gap-2">
                  <span className="idx w-16 shrink-0 text-[9.5px] text-cad-mute">Miqyos</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((m) => (
                      <button key={m} onClick={() => setMiqyos(m)}
                        className={`idx h-7 rounded-md px-2.5 text-[10px] font-semibold smooth ${
                          miqyos === m ? "bg-accent-bright text-cad-deep" : "border border-cad-line text-cad-mute hover:bg-cad-hover hover:text-cad-text"
                        }`}>
                        {m}×
                      </button>
                    ))}
                  </div>
                  <span className="idx ml-auto text-[9px] text-cad-faint">
                    {Math.round(w * MM_SCALE * miqyos)} × {Math.round(h * MM_SCALE * miqyos)} px
                  </span>
                </div>
              )}

              {(format === "png" || format === "psd") && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={fon} onChange={(e) => setFon(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#6ed0e0]" />
                  <span className="text-[10.5px] text-cad-mute">Oq fon qo'shish</span>
                </label>
              )}

              {(format === "svg" || format === "pdf" || format === "eps" || format === "ai" || format === "png" || format === "psd" || format === "dxf" || format === "plt") && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={chok} onChange={(e) => setChok(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#6ed0e0]" />
                  <span className="text-[10.5px] text-cad-mute">Chok paylayi chiziqlari (dashed)</span>
                </label>
              )}
            </div>
          )}

          {/* Xato */}
          {xato && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/[0.06] px-3 py-2.5">
              <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <p className="text-[10.5px] leading-relaxed text-red-300">{xato}</p>
            </div>
          )}

          {/* Natija */}
          {natija && (
            <div className="mt-3 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                  <Icon name="check" className="h-3 w-3" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-semibold text-emerald-300">{natija.fayl}</div>
                  <div className="idx text-[9px] text-cad-mute">
                    {natija.hajm} · {EKSPORT_FORMATLAR.find((f) => f.id === natija.format)?.izoh}
                  </div>
                  {natija.royxat && (
                    <div className="idx mt-1.5 space-y-0.5 border-t border-emerald-500/20 pt-1.5 text-[9px] text-cad-mute">
                      {natija.royxat.map((f) => <div key={f}>· {f}</div>)}
                    </div>
                  )}
                </div>
                <button onClick={() => setNatija(null)} className="idx shrink-0 text-[9px] text-cad-faint hover:text-cad-text">
                  yopish
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center gap-2 border-t border-cad-line px-4 py-3">
          <span className="idx hidden text-[9px] text-cad-faint sm:block">
            Brauzerda yaratiladi · server kerak emas
          </span>
          <div className="ml-auto flex gap-2">
            <button onClick={onClose}
              className="smooth h-9 rounded-full border border-cad-line px-4 text-[11px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
              Yopish
            </button>
            {!cdr && (
              <button onClick={saqla} disabled={band}
                className="smooth flex h-9 min-w-[140px] items-center justify-center gap-2 rounded-full bg-accent-bright px-4 text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8] disabled:opacity-50">
                {band ? (
                  <><span className="h-3 w-3 animate-spin rounded-full border-2 border-cad-deep/30 border-t-cad-deep" /> Yaratilmoqda…</>
                ) : (
                  <><Icon name="download" className="h-3.5 w-3.5" /> {format === "paket" ? "Ish paketi yaratish" : `${meta.nom} yuklab olish`}</>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 1 mm ≈ 3.7795 px (96 DPI) — raster o'lchamini ko'rsatish uchun */
const MM_SCALE = 96 / 25.4;
