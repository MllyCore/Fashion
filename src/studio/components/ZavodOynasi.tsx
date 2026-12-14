/**
 * ATELIER.OS Studio — Zavodga yuborish oynasi
 * ============================================
 *
 * Andoza tayyor bo'lgach fabrikaga yuboriladi. Oyna:
 *
 *   1. **Manzil** — qayerga yuborilishi ANIQ ko'rsatiladi
 *      (foydalanuvchi "yuborildi" deb adashmasligi kerak);
 *   2. **Tekshiruv** — o'tmagan bo'lsa bloklaydi (sabab bilan);
 *   3. **Paket** — job.json + preview.pdf + marker.dxf
 *      (Factory Ops intake protokoli: FAQAT fayl qismlari);
 *   4. **Ish varaqasi** — designCode, versiya, razmer, mato, sarf;
 *   5. **Yuborish** — POST /api/zavod, natija JobReceipt.id.
 *
 * PROTOKOL: POST /api/v1/jobs · X-API-Key serverda · multipart, matn
 * maydoni yo'q. Bu oyna shu shartnomaga aynan mos paket yasaydi.
 */

import { useMemo, useState } from "react";
import type { GarmentType, PatternPiece, SeamGraph, SizeKey } from "../../shared/types.ts";
import { useProfilStore } from "../../modules/profile/store.ts";
import { useStudioStore } from "../store.ts";
import { andozaniTekshir } from "../lib/validate.ts";
import {
  zavodKonfig, zavodManziliMatni, zavodgaYuborish, demoPaketYuklab,
  type ZavodNatija, type ZavodSorov,
} from "../lib/factory.ts";
import { paketYasash, type IshVaraqasiKiritish } from "../lib/jobSheet.ts";
import { STANDART_OPSIYA } from "../lib/export.ts";
import { bashoratQil } from "../lib/aiBashorat.ts";
import { dxfStatistikasi } from "../lib/dxf.ts";
import { Icon } from "../../shared/ui.tsx";

/** Ishlab chiqarish hajmi store'dan (razmer → dona) */
function useStudioSizes() {
  return useStudioStore((st) => st.sizes);
}

interface Props {
  onClose: () => void;
  pieces: PatternPiece[];
  seamGraph: SeamGraph;
  razmer: SizeKey;
  garmentType: GarmentType;
  loyihaKodi: string;
}

export function ZavodOynasi({
  onClose, pieces, seamGraph, razmer, garmentType, loyihaKodi,
}: Props) {
  const konfig = useMemo(() => zavodKonfig(), []);
  const dizaynerId = useProfilStore((st) => st.dizaynerId);
  const sizes = useStudioSizes();
  /** Demo holati faqat JAVOBDAN aniqlanadi — env brauzerda ko'rinmaydi */
  const [demoAniqlandi, setDemoAniqlandi] = useState<boolean | null>(null);
  const demo = demoAniqlandi === true;
  const tekshiruv = useMemo(
    () => andozaniTekshir(pieces, seamGraph, razmer),
    [pieces, seamGraph, razmer],
  );

  const [band, setBand] = useState(false);
  const [natija, setNatija] = useState<ZavodNatija | null>(null);
  const [dxfKorish, setDxfKorish] = useState(false);

  /* ── Ish varaqasi maydonlari (server `additionalProperties:false`) ── */
  const [designCode, setDesignCode] = useState(loyihaKodi);
  const [versiya, setVersiya] = useState(1);
  const [matoTuri, setMatoTuri] = useState("Paxta");
  const [matoEni, setMatoEni] = useState(150);
  const [izoh, setIzoh] = useState("");

  const stat = dxfStatistikasi(pieces);

  /** Sarf prognozi — job sheet `consumption` uchun manba */
  const sarf = useMemo(() => {
    try {
      const b = bashoratQil({ pieces, sizes, matoEniMm: matoEni * 10 });
      return { metersPerUnit: b.sarfM, wastePercent: b.chiqindiFoiz };
    } catch {
      return { metersPerUnit: 0, wastePercent: 0 };
    }
  }, [pieces, sizes, matoEni]);

  /** Ish varaqasi — paket va ko'rsatkichlar uchun yagona manba */
  const varaqa: IshVaraqasiKiritish = useMemo(() => ({
    designCode: designCode || "DESIGN",
    name: `${garmentType} · ${loyihaKodi}`,
    version: versiya,
    designer: dizaynerId,
    garmentType,
    sizes,
    fabric: {
      type: matoTuri,
      colorName: "asosiy",
      colorHex: "#c9b8a4",
      widthCm: matoEni,
    },
    consumption: sarf,
    marker: { ratio: "1:1", lengthMeters: 0 },
    notes: izoh,
  }), [designCode, garmentType, loyihaKodi, versiya, dizaynerId, sizes, matoTuri, matoEni, sarf, izoh]);

  /** Paket — preview.pdf + marker.dxf + job.json */
  const paket = useMemo(
    () => paketYasash(varaqa, pieces, { ...STANDART_OPSIYA, sarlavha: varaqa.designCode }),
    [varaqa, pieces],
  );

  const dxfFayl = paket.find((f) => f.nom.endsWith(".dxf"));
  const jobFayl = paket.find((f) => f.nom.endsWith(".json"));
  const prevFayl = paket.find((f) => f.nom.endsWith(".pdf"));
  const dxfMatn = typeof dxfFayl?.mazmun === "string" ? dxfFayl.mazmun : "";
  const jobMatn = typeof jobFayl?.mazmun === "string" ? jobFayl.mazmun : "";
  const hajmKB = (f?: { mazmun: string | Uint8Array | Blob }) => {
    if (!f) return 0;
    const m = f.mazmun;
    if (typeof m === "string") return new Blob([m]).size / 1024;
    if (m instanceof Blob) return m.size / 1024;
    return m.byteLength / 1024;
  };

  /** Bitta faylni yuklab olish */
  const faylYuklab = (nom: string, mazmun: string | Uint8Array | Blob, mime: string) => {
    const blob = typeof mazmun === "string"
      ? new Blob([mazmun], { type: mime })
      : mazmun instanceof Blob ? mazmun : new Blob([mazmun as BlobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /** Yuborish */
  const yubor = async () => {
    setBand(true);
    setNatija(null);
    const sorov: ZavodSorov = {
      designCode,
      nom: `${garmentType} · ${loyihaKodi}`,
      versiya,
      dizayner: dizaynerId,
      garmentType,
      sizes,
      mato: { tur: matoTuri, rangNomi: "asosiy", rangHex: "#c9b8a4", eniSm: matoEni },
      sarf: { metrDona: sarf.metersPerUnit, chiqindiFoiz: sarf.wastePercent },
      marker: { nisbat: "1:1", uzunlikM: 0 },
      izoh,
    };
    const r = await zavodgaYuborish(pieces, sorov, tekshiruv);
    /* Demo — server env sozlanmagan. Paketni yuklab beramiz,
       chunki foydalanuvchi hech bo'lmasa fayllarni qo'lda yuborishi mumkin. */
    if (r.holat === "demo") {
      setDemoAniqlandi(true);
      demoPaketYuklab(pieces, sorov);
    } else {
      setDemoAniqlandi(false);
    }
    setNatija(r);
    setBand(false);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[92vh] w-full max-w-[720px] flex-col overflow-hidden rounded-2xl border border-cad-line bg-cad-surface shadow-2xl">
        {/* ── Sarlavha ── */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-cad-line px-4 py-3">
          <Icon name="upload" className="h-4 w-4 text-accent-bright" />
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-cad-text">Zavodga yuborish</div>
            <div className="idx text-[9px] text-cad-mute">
              DXF · ASTM D6673 · {loyihaKodi}
            </div>
          </div>
          <button onClick={onClose}
            className="smooth flex h-8 w-8 items-center justify-center rounded-md text-cad-mute hover:bg-cad-hover hover:text-cad-text">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {/* ── PROXY HOLATI ──
              Brauzer zavod kalitini KO'RMAYDI. So'rov Vercel Function
              orqali ketadi — kalit serverda qoladi. Shuning uchun bu
              yerda «demo» yoki «ulangan» faqat birinchi yuborishdan
              keyin aniqlanadi. */}
          <div className={`rounded-xl border p-3 ${
            demoAniqlandi === null
              ? "border-cad-line bg-cad-bg"
              : demo
                ? "border-amber-500/30 bg-amber-500/[0.06]"
                : "border-emerald-500/30 bg-emerald-500/[0.06]"
          }`}>
            <div className="flex items-start gap-2">
              <Icon
                name={demoAniqlandi === null ? "lock" : demo ? "alert" : "check"}
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  demoAniqlandi === null
                    ? "text-accent-bright"
                    : demo ? "text-amber-400" : "text-emerald-400"
                }`} />
              <div className="min-w-0 flex-1">
                <div className={`text-[11px] font-semibold ${
                  demoAniqlandi === null
                    ? "text-cad-text"
                    : demo ? "text-amber-300" : "text-emerald-300"
                }`}>
                  {demoAniqlandi === null
                    ? "Xavfsiz proxy orqali yuboriladi"
                    : demo
                      ? "Demo rejim — server env sozlanmagan"
                      : "Zavod ulangan"}
                </div>
                <div className="idx mt-1 break-all rounded bg-black/25 px-2 py-1 text-[9px] text-cad-text">
                  {zavodManziliMatni(konfig)}
                </div>
                <p className="mt-1.5 text-[9px] leading-relaxed text-cad-mute">
                  {demoAniqlandi === null
                    ? "Kalit (FACTORY_API_KEY) brauzerga chiqmaydi — Vercel Function ichida qoladi. Yuborishda holat aniqlanadi."
                    : demo
                      ? "FACTORY_API_KEY sozlanmagan. Paket yuklab olindi — uni zavodga qo'lda yuborish mumkin."
                      : "So'rovlar zavodga proxy orqali yetib boradi."}
                </p>
              </div>
            </div>
          </div>

          {/* ── TEKSHIRUV HOLATI ── */}
          <div className={`mt-3 rounded-xl border p-3 ${
            tekshiruv.yuborishMumkin
              ? "border-cad-line bg-cad-bg"
              : "border-red-500/30 bg-red-500/[0.06]"
          }`}>
            <div className="flex items-center gap-2">
              <Icon name={tekshiruv.yuborishMumkin ? "check" : "alert"}
                className={`h-3.5 w-3.5 ${tekshiruv.yuborishMumkin ? "text-emerald-400" : "text-red-400"}`} />
              <span className="text-[10.5px] font-semibold text-cad-text">
                Tekshiruv: {tekshiruv.ball}/100
              </span>
              <span className="idx ml-auto text-[9px] text-cad-mute">
                {tekshiruv.xatolar} xato · {tekshiruv.ogohlar} ogoh
              </span>
            </div>
            {!tekshiruv.yuborishMumkin && (
              <div className="mt-2 space-y-1">
                {tekshiruv.natijalar
                  .filter((n) => n.daraja === "xato")
                  .slice(0, 4)
                  .map((n, i) => (
                    <div key={i} className="flex items-start gap-1.5">
                      <span className="idx mt-0.5 shrink-0 rounded bg-red-500/20 px-1 text-[7.5px] font-bold text-red-300">
                        {n.kod}
                      </span>
                      <span className="min-w-0 flex-1 text-[9px] leading-snug text-cad-mute">
                        {n.sarlavha} — {n.tavsiya}
                      </span>
                    </div>
                  ))}
                <p className="pt-1 text-[9px] text-red-300">
                  Avval «Tekshiruv» panelida xatolarni tuzating.
                </p>
              </div>
            )}
          </div>

          {/* ── ISH VARAQASI (job sheet) ──
              Server `additionalProperties:false` — ortiqcha maydon rad
              etiladi. Shu sabab maydonlar qat'iy ro'yxat bilan cheklangan. */}
          <div className="mt-3 rounded-xl border border-cad-line bg-cad-bg p-3">
            <div className="mb-2 flex items-center gap-1.5">
              <Icon name="template" className="h-3.5 w-3.5 text-[#f0b429]" />
              <span className="text-[10px] font-semibold text-cad-text">Ish varaqasi</span>
              <span className="idx ml-auto rounded bg-[#f0b429]/15 px-1.5 py-0.5 text-[7.5px] font-bold text-[#f0b429]">
                job.json
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="idx text-[8px] font-semibold text-cad-mute">Dizayn kodi</span>
                <input value={designCode} onChange={(e) => setDesignCode(e.target.value)}
                  maxLength={40} placeholder="ATL-001"
                  className="smooth mt-0.5 h-7 w-full rounded-md border border-cad-line bg-cad-surface px-2 text-[10px] text-cad-text outline-none focus:border-accent-bright" />
              </label>
              <label className="block">
                <span className="idx text-[8px] font-semibold text-cad-mute">Versiya</span>
                <input type="number" min={1} value={versiya}
                  onChange={(e) => setVersiya(Math.max(1, +e.target.value || 1))}
                  className="smooth mt-0.5 h-7 w-full rounded-md border border-cad-line bg-cad-surface px-2 text-[10px] text-cad-text outline-none focus:border-accent-bright tnum" />
              </label>
              <label className="block">
                <span className="idx text-[8px] font-semibold text-cad-mute">Mato turi</span>
                <input value={matoTuri} onChange={(e) => setMatoTuri(e.target.value)}
                  placeholder="Paxta, shifon…"
                  className="smooth mt-0.5 h-7 w-full rounded-md border border-cad-line bg-cad-surface px-2 text-[10px] text-cad-text outline-none focus:border-accent-bright" />
              </label>
              <label className="block">
                <span className="idx text-[8px] font-semibold text-cad-mute">Mato eni (sm)</span>
                <input type="number" min={1} max={400} value={matoEni}
                  onChange={(e) => setMatoEni(Math.max(1, +e.target.value || 150))}
                  className="smooth mt-0.5 h-7 w-full rounded-md border border-cad-line bg-cad-surface px-2 text-[10px] text-cad-text outline-none focus:border-accent-bright tnum" />
              </label>
            </div>
            <label className="mt-2 block">
              <span className="idx text-[8px] font-semibold text-cad-mute">Izoh (tikuvchiga)</span>
              <textarea value={izoh} onChange={(e) => setIzoh(e.target.value)} rows={2}
                placeholder="Masalan: yon chokda 1 sm pay, etakda 3 sm…"
                className="smooth mt-0.5 w-full resize-none rounded-md border border-cad-line bg-cad-surface px-2 py-1.5 text-[10px] leading-snug text-cad-text outline-none focus:border-accent-bright" />
            </label>
            <div className="idx mt-2 flex items-center justify-between text-[8.5px] text-cad-mute">
              <span>Dizayner: <span className="text-cad-text">{dizaynerId}</span></span>
              <span>Sarf ≈ <span className="text-cad-text tnum">{sarf.metersPerUnit.toFixed(2)}</span> m/dona · chiqindi <span className="text-cad-text tnum">{sarf.wastePercent}%</span></span>
            </div>
          </div>

          {/* ── PAKET FAYLLARI ── */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            <PaketKarta
              nom="Preview"
              qism="preview"
              faylNom={prevFayl?.nom ?? ""}
              hajm={hajmKB(prevFayl)}
              mime="application/pdf"
              mazmun={prevFayl?.mazmun ?? ""}
              yuklab={faylYuklab}
              accent="text-emerald-400"
              izoh="Tekshiruv hujjati" />
            <PaketKarta
              nom="Cut / DXF"
              qism="cut"
              faylNom={dxfFayl?.nom ?? ""}
              hajm={hajmKB(dxfFayl)}
              mime="application/dxf"
              mazmun={dxfMatn}
              yuklab={faylYuklab}
              accent="text-accent-bright"
              izoh={`${stat.bolaklar} bo'lak · ${stat.notclar} notch`} />
            <PaketKarta
              nom="Job sheet"
              qism="job"
              faylNom={jobFayl?.nom ?? ""}
              hajm={hajmKB(jobFayl)}
              mime="application/json"
              mazmun={jobMatn}
              yuklab={faylYuklab}
              accent="text-[#f0b429]"
              izoh={`v${versiya} · ${razmer}`} />
          </div>

          <button onClick={() => setDxfKorish(!dxfKorish)}
            className="smooth mt-2 flex h-7 w-full items-center justify-center gap-1 rounded-md text-[8.5px] font-medium text-cad-faint hover:text-cad-text">
            {dxfKorish ? "DXF mazmunini yopish" : "DXF mazmunini ko'rish"}
          </button>

          {/* ── DXF mazmuni ── */}
          {dxfKorish && (
            <div className="mt-2 max-h-52 overflow-auto rounded-xl border border-cad-line bg-black/40 p-2.5">
              <pre className="idx whitespace-pre text-[8px] leading-relaxed text-emerald-300/80">
                {dxfMatn.split("\n").slice(0, 120).join("\n")}
                {dxfMatn.split("\n").length > 120 ? "\n…" : ""}
              </pre>
            </div>
          )}

          {/* ── NATIJA ── */}
          {natija && (
            <div className={`mt-3 rounded-xl border p-3 ${
              natija.holat === "accepted"
                ? "border-emerald-500/40 bg-emerald-500/[0.08]"
                : natija.holat === "demo"
                  ? "border-amber-500/40 bg-amber-500/[0.08]"
                  : "border-red-500/40 bg-red-500/[0.08]"
            }`}>
              <div className="flex items-start gap-2">
                <Icon
                  name={natija.holat === "accepted" ? "check" : natija.holat === "demo" ? "info" : "alert"}
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    natija.holat === "accepted" ? "text-emerald-400"
                      : natija.holat === "demo" ? "text-amber-400" : "text-red-400"
                  }`} />
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-semibold text-cad-text">{natija.xabar}</div>
                  {natija.orderId && (
                    <div className="idx mt-1 text-[9px] text-cad-mute">
                      Buyurtma: <span className="font-semibold text-cad-text">{natija.orderId}</span>
                    </div>
                  )}
                  {natija.httpStatus && (
                    <div className="idx text-[9px] text-cad-mute">HTTP {natija.httpStatus}</div>
                  )}
                  {natija.sabab && (
                    <pre className="idx mt-1 overflow-auto rounded bg-black/30 p-1.5 text-[8px] text-red-300">
                      {natija.sabab}
                    </pre>
                  )}
                  {natija.xatolar?.length ? (
                    <div className="idx mt-1 text-[9px] text-red-300">
                      Xatolar: {natija.xatolar.join(", ")}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* ── SOZLASH YO'RIQNOMASI ── */}
          {demo && (
            <details className="mt-3 rounded-xl border border-cad-line bg-cad-bg">
              <summary className="cursor-pointer px-3 py-2 text-[9.5px] font-semibold text-cad-mute hover:text-cad-text">
                Env qanday sozlanadi?
              </summary>
              <div className="space-y-1.5 border-t border-cad-line px-3 py-2.5">
                <p className="text-[9px] leading-relaxed text-cad-mute">
                  Bu o'zgaruvchilar <b className="text-cad-text">server tomonda</b> —
                  brauzerga chiqmaydi. Vercel → Settings → Environment Variables:
                </p>
                <pre className="idx overflow-auto rounded bg-black/40 p-2 text-[8.5px] leading-relaxed text-emerald-300/80">{`FACTORY_API_KEY=atk_…     # maxfiy, MAJBURIY
# quyidagilar standart — faqat kerak bo'lsa:
FACTORY_URL=https://54-206-19-175.sslip.io
FACTORY_PATH=/api/v1/jobs`}</pre>
                <p className="text-[9px] leading-relaxed text-cad-mute">
                  Qo'shgandan keyin <b className="text-cad-text">Redeploy</b> qiling.
                  Kalit `VITE_` prefiksisiz bo'lishi shart — aks holda u
                  brauzer bundle'iga tushib qoladi.
                </p>
              </div>
            </details>
          )}
        </div>

        {/* ── Past ── */}
        <div className="flex shrink-0 items-center gap-2 border-t border-cad-line px-4 py-3">
          <span className="idx min-w-0 flex-1 truncate text-[9px] text-cad-faint">
            {tekshiruv.yuborishMumkin
              ? "Tekshiruvdan o'tdi — yuborish mumkin"
              : "Tekshiruvdan o'tmadi — bloklangan"}
          </span>
          <button onClick={onClose}
            className="smooth h-9 rounded-full border border-cad-line px-4 text-[11px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
            Yopish
          </button>
          <button onClick={yubor} disabled={band || !tekshiruv.yuborishMumkin}
            className="smooth flex h-9 min-w-[160px] items-center justify-center gap-2 rounded-full bg-accent-bright px-4 text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8] disabled:cursor-not-allowed disabled:opacity-40">
            {band ? (
              <><span className="h-3 w-3 animate-spin rounded-full border-2 border-cad-deep/30 border-t-cad-deep" /> Yuborilmoqda…</>
            ) : (
              <><Icon name="upload" className="h-3.5 w-3.5" /> Zavodga yuborish</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════ Paket kartasi ═══════════════ */

/**
 * Bitta paket fayli kartasi — preview / cut / job.
 *
 * `qism` — multipart qism nomi (`preview`, `cut`, `job`). Bu nom
 * server shartnomasidagi nom bilan AYNAN bir xil bo'lishi shart;
 * noto'g'ri nom — 422.
 */
function PaketKarta({
  nom, qism, faylNom, hajm, mime, mazmun, yuklab, accent, izoh,
}: {
  nom: string;
  qism: string;
  faylNom: string;
  hajm: number;
  mime: string;
  mazmun: string | Uint8Array | Blob;
  yuklab: (nom: string, mazmun: string | Uint8Array | Blob, mime: string) => void;
  accent: string;
  izoh: string;
}) {
  const bor = !!faylNom && hajm > 0;
  return (
    <div className="rounded-xl border border-cad-line bg-cad-bg p-2.5">
      <div className="flex items-center gap-1.5">
        <Icon name="template" className={`h-3 w-3 ${accent}`} />
        <span className="truncate text-[9.5px] font-semibold text-cad-text">{nom}</span>
      </div>
      <div className="idx mt-1.5 space-y-0.5 text-[8px] text-cad-mute">
        <div className="flex justify-between gap-1">
          <span className="shrink-0">Qism</span>
          <span className="truncate text-right font-semibold text-cad-text">{qism}</span>
        </div>
        <div className="flex justify-between gap-1">
          <span className="shrink-0">Hajm</span>
          <span className="text-cad-text tnum">{hajm > 0 ? `${hajm.toFixed(1)} KB` : "—"}</span>
        </div>
        <div className="truncate text-[7.5px] text-cad-faint">{izoh}</div>
      </div>
      <button onClick={() => yuklab(faylNom, mazmun, mime)} disabled={!bor}
        className="smooth mt-2 flex h-6 w-full items-center justify-center gap-1 rounded-md border border-cad-line text-[8px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text disabled:opacity-40">
        <Icon name="download" className="h-2 w-2" /> Yuklab olish
      </button>
    </div>
  );
}
