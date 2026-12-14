/**
 * ATELIER.OS Studio — Zavodga yuborish oynasi
 * ============================================
 *
 * Andoza tayyor bo'lgach fabrikaga yuboriladi. Oyna:
 *
 *   1. **Env holati** — qayerga yuborilishi ANIQ ko'rsatiladi
 *      (foydalanuvchi "yuborildi" deb adashmasligi kerak);
 *   2. **Tekshiruv** — o'tmagan bo'lsa bloklaydi (sabab bilan);
 *   3. **Fayllar** — DXF (ASTM D6673) + meta JSON + hisobot;
 *   4. **Yuborish** — POST multipart, natija (orderId);
 *   5. **Demo** — env bo'sh bo'lsa DXF ni yuklab olish imkoni.
 */

import { useMemo, useState } from "react";
import type { GarmentType, PatternPiece, SeamGraph, SizeKey } from "../../shared/types.ts";
import { andozaniTekshir } from "../lib/validate.ts";
import {
  zavodKonfig, zavodManziliMatni, zavodgaYuborish, demoDxfYuklab, metaYasash,
  type ZavodNatija,
} from "../lib/factory.ts";
import { dxfYasash, dxfStatistikasi } from "../lib/dxf.ts";
import { Icon } from "../../shared/ui.tsx";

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

  const stat = dxfStatistikasi(pieces);
  const dxfMatn = useMemo(() => dxfYasash(pieces, { graf: seamGraph }), [pieces, seamGraph]);
  const metaMatn = useMemo(
    () => JSON.stringify(metaYasash(pieces, garmentType, razmer, loyihaKodi), null, 2),
    [pieces, garmentType, razmer, loyihaKodi],
  );

  /** DXF faylni yuklab olish */
  const dxfYuklab = () => {
    const blob = new Blob([dxfMatn], { type: "application/dxf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${loyihaKodi}.dxf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /** Meta JSON yuklab olish */
  const metaYuklab = () => {
    const blob = new Blob([metaMatn], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${loyihaKodi}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /** Yuborish */
  const yubor = async () => {
    setBand(true);
    setNatija(null);
    const r = await zavodgaYuborish(pieces, garmentType, razmer, loyihaKodi, tekshiruv, seamGraph);
    /* Demo — server env sozlanmagan. DXF ni avtomatik yuklab beramiz,
       chunki foydalanuvchi hech bo'lmasa faylni qo'lda yuborishi mumkin. */
    if (r.holat === "demo") {
      setDemoAniqlandi(true);
      demoDxfYuklab(pieces, loyihaKodi, seamGraph);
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
                      ? "FACTORY_URL sozlanmagan. DXF yuklab olindi — uni zavodga qo'lda yuborish mumkin."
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

          {/* ── FAYLLAR ── */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-cad-line bg-cad-bg p-3">
              <div className="flex items-center gap-1.5">
                <Icon name="image" className="h-3.5 w-3.5 text-accent-bright" />
                <span className="text-[10px] font-semibold text-cad-text">DXF</span>
                <span className="idx ml-auto rounded bg-accent-bright/15 px-1.5 py-0.5 text-[7.5px] font-bold text-accent-bright">
                  ASTM D6673
                </span>
              </div>
              <div className="idx mt-2 space-y-0.5 text-[8.5px] text-cad-mute">
                <div className="flex justify-between"><span>Bo'laklar</span><span className="text-cad-text tnum">{stat.bolaklar}</span></div>
                <div className="flex justify-between"><span>Nuqtalar</span><span className="text-cad-text tnum">{stat.nuqtalar}</span></div>
                <div className="flex justify-between"><span>Notchlar</span><span className="text-cad-text tnum">{stat.notclar}</span></div>
                <div className="flex justify-between"><span>Hajm</span><span className="text-cad-text tnum">{(new Blob([dxfMatn]).size / 1024).toFixed(1)} KB</span></div>
              </div>
              <button onClick={dxfYuklab}
                className="smooth mt-2 flex h-7 w-full items-center justify-center gap-1 rounded-md border border-cad-line text-[9px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
                <Icon name="download" className="h-2.5 w-2.5" /> Yuklab olish
              </button>
              <button onClick={() => setDxfKorish(!dxfKorish)}
                className="smooth mt-1 flex h-6 w-full items-center justify-center gap-1 rounded-md text-[8px] font-medium text-cad-faint hover:text-cad-text">
                {dxfKorish ? "Yopish" : "Mazmunni ko'rish"}
              </button>
            </div>

            <div className="rounded-xl border border-cad-line bg-cad-bg p-3">
              <div className="flex items-center gap-1.5">
                <Icon name="template" className="h-3.5 w-3.5 text-[#f0b429]" />
                <span className="text-[10px] font-semibold text-cad-text">Meta JSON</span>
              </div>
              <div className="idx mt-2 space-y-0.5 text-[8.5px] text-cad-mute">
                <div className="flex justify-between"><span>Razmer</span><span className="text-cad-text">{razmer}</span></div>
                <div className="flex justify-between"><span>Kiyim</span><span className="text-cad-text">{garmentType}</span></div>
                <div className="flex justify-between"><span>Chok</span><span className="text-cad-text tnum">{(seamGraph.pairs.length)} juft</span></div>
                <div className="flex justify-between"><span>Hajm</span><span className="text-cad-text tnum">{(new Blob([metaMatn]).size / 1024).toFixed(1)} KB</span></div>
              </div>
              <button onClick={metaYuklab}
                className="smooth mt-2 flex h-7 w-full items-center justify-center gap-1 rounded-md border border-cad-line text-[9px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
                <Icon name="download" className="h-2.5 w-2.5" /> Yuklab olish
              </button>
            </div>
          </div>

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
                <pre className="idx overflow-auto rounded bg-black/40 p-2 text-[8.5px] leading-relaxed text-emerald-300/80">{`FACTORY_URL=https://factory.example.com
FACTORY_API_KEY=***        # maxfiy
FACTORY_PATH=/patterns/submit`}</pre>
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
