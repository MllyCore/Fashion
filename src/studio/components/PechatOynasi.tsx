/**
 * ATELIER.OS Studio — Pechatga yuborish oynasi
 * =============================================
 * Dizaynni ishlab chiqarishga yuborish: ID karta muhri bilan.
 * ID karta — dizaynerning shaxsiy identifikatsiyasi: har bir
 * yuborilgan ish shu karta bilan boradi (job sheet `designer`
 * maydoni + API `X-Designer-Id` sarlavhasi).
 */

import { useState } from "react";
import type { PatternPiece, SizeMap, GarmentType } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import { useProfilStore, boshHarflar } from "../../modules/profile/store.ts";
import { aiTahlil } from "../lib/aiTahlil.ts";
import {
  pechatgaYubor, pechatBackendUlangan,
  tashqiSozlamaOqi, tashqiSozlamaSaqla,
  STANDART_MANZIL, type PechatNatija, type Manzil,
} from "../lib/pechat.ts";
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
}

export function PechatOynasi({ onClose, pieces, w, h, sizes, garmentType, mato, loyihaKodi }: Props) {
  const ism = useProfilStore((s) => s.ism);
  const familiya = useProfilStore((s) => s.familiya);
  const dizaynerId = useProfilStore((s) => s.dizaynerId);
  const kasb = useProfilStore((s) => s.kasb);
  const kompaniya = useProfilStore((s) => s.kompaniya);
  const avatarRang = useProfilStore((s) => s.avatarRang);

  const [band, setBand] = useState(false);
  const [natija, setNatija] = useState<PechatNatija | null>(null);
  const [muhrlangan, setMuhrlangan] = useState(false);

  /* Yo'nalish — tashqi «Tikuv / materiallar bo'limi» sozlamalari */
  const [manzilTuri, setManzilTuri] = useState<Manzil["tur"]>(STANDART_MANZIL.tur);
  const boshSozlama = tashqiSozlamaOqi();
  const [tashqiUrl, setTashqiUrl] = useState(boshSozlama.url);
  const [tashqiToken, setTashqiToken] = useState(boshSozlama.token);
  const [tashqiLogin, setTashqiLogin] = useState(boshSozlama.username);

  const korinadigan = pieces.filter((p) => !p.hidden);
  const jami = Object.values(sizes).reduce((s, n) => s + (Number(n) || 0), 0);

  const tahlil = aiTahlil({
    pieces,
    sizes,
    consumption: {
      metersPerUnit: GARMENTS[garmentType]?.fabricBase ?? 1.85,
      wastePercent: GARMENTS[garmentType]?.wasteBase ?? 7.4,
    },
    marker: { ratio: "1:2:3:1:1", lengthMeters: 12.4 },
    matoEniMm: 1500,
  });

  const opsiya: EksportOpsiya = {
    w, h, miqyos: 1, fon: true, chokPaylayi: true,
    sarlavha: loyihaKodi.toLowerCase(), kiyimTuri: garmentType,
  };

  const yubor = async () => {
    setBand(true);
    setNatija(null);
    const manzil: Manzil = manzilTuri === "tashqi"
      ? { tur: "tashqi", bolim: "tikuv-materiallar", url: tashqiUrl.trim(), token: tashqiToken.trim(), username: tashqiLogin.trim() }
      : { tur: "ichki", bolim: "tikuv-materiallar" };
    if (manzilTuri === "tashqi") tashqiSozlamaSaqla(tashqiUrl, tashqiToken, tashqiLogin);
    try {
      const nat = await pechatgaYubor(
        {
          designCode: loyihaKodi,
          name: `${GARMENTS[garmentType]?.labelUz ?? "Dizayn"} · ${loyihaKodi}`,
          version: 1,
          designer: "",
          garmentType,
          sizes,
          fabric: { type: mato.nom, colorName: mato.nom, colorHex: mato.hex, widthCm: 150 },
          consumption: {
            metersPerUnit: GARMENTS[garmentType]?.fabricBase ?? 1.85,
            wastePercent: GARMENTS[garmentType]?.wasteBase ?? 7.4,
          },
          marker: { ratio: "1:2:3:1:1", lengthMeters: 12.4 },
          notes: `ID karta: ${dizaynerId} · ${ism} ${familiya}`,
        },
        pieces,
        opsiya,
        { ism, familiya, dizaynerId, lavozim: kasb, kompaniya },
        manzil,
      );
      setNatija(nat);
      if (nat.ok) setMuhrlangan(true);
    } catch (e) {
      setNatija({ ok: false, xabar: (e as Error).message });
    } finally {
      setBand(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-cad-line-2 bg-cad-panel shadow-2xl">
        {/* Sarlavha */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-cad-line px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-bright/15 text-accent-bright">
              <Icon name="arrow" className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[13px] font-bold text-cad-text">Pechatga yuborish</div>
              <div className="idx text-[9.5px] text-cad-mute">ID karta muhri bilan · ishlab chiqarishga</div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Yopish"
            className="flex h-7 w-7 items-center justify-center rounded-md text-cad-mute smooth hover:bg-cad-hover hover:text-white">
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {/* ID KARTA */}
          <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Dizayner ID kartasi</div>
          <div className="rounded-xl border border-accent-bright/30 bg-gradient-to-br from-accent-bright/10 to-cad-surface/60 p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl text-[15px] font-bold text-white"
                style={{ background: avatarRang }}>
                {boshHarflar(ism, familiya)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold text-cad-text">{ism} {familiya}</div>
                <div className="idx text-[9.5px] text-cad-mute">{kasb} · {kompaniya}</div>
              </div>
              <div className="text-right">
                <div className="idx rounded-md border border-accent-bright/40 bg-accent-bright/15 px-2 py-1 text-[10px] font-bold text-accent-bright">
                  {dizaynerId}
                </div>
                <div className="idx mt-1 text-[8px] text-cad-faint">ID KARTA</div>
              </div>
            </div>
            <div className="idx mt-2.5 border-t border-cad-line pt-2 text-[9px] text-cad-faint">
              Har bir yuborilgan ish shu karta bilan muhrlanadi: job sheet «designer» maydoni + API X-Designer-Id.
            </div>
          </div>

          {/* Yo'nalish */}
          <div className="mt-3">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-cad-faint">Yo'nalish — kim qabul qiladi</div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ["ichki", "Ish maydoni (ichki)"],
                ["tashqi", "Tikuv / materiallar bo'limi"],
              ] as [Manzil["tur"], string][]).map(([tur, nom]) => (
                <button key={tur} onClick={() => setManzilTuri(tur)}
                  className={`rounded-lg border p-2.5 text-left smooth ${
                    manzilTuri === tur
                      ? "border-accent-bright/60 bg-accent-bright/10"
                      : "border-cad-line bg-cad-surface/50 hover:bg-cad-surface"
                  }`}>
                  <div className={`text-[10.5px] font-semibold ${manzilTuri === tur ? "text-accent-bright" : "text-cad-text"}`}>
                    {nom}
                  </div>
                  <div className="idx mt-0.5 text-[8.5px] text-cad-faint">
                    {tur === "ichki" ? "Workspace · API ga yuboriladi" : "Tashqi tizim · token bilan"}
                  </div>
                </button>
              ))}
            </div>

            {manzilTuri === "tashqi" && (
              <div className="mt-2 space-y-2 rounded-lg border border-cad-line bg-cad-surface/60 p-2.5">
                <label className="flex items-center gap-2">
                  <span className="idx w-16 shrink-0 text-[9px] text-cad-mute">Endpoint</span>
                  <input value={tashqiUrl} onChange={(e) => setTashqiUrl(e.target.value)}
                    placeholder="https://…/api/ish"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-16 shrink-0 text-[9px] text-cad-mute">Token</span>
                  <input value={tashqiToken} onChange={(e) => setTashqiToken(e.target.value)}
                    type="password" placeholder="atk_…"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <label className="flex items-center gap-2">
                  <span className="idx w-16 shrink-0 text-[9px] text-cad-mute">Login</span>
                  <input value={tashqiLogin} onChange={(e) => setTashqiLogin(e.target.value)}
                    placeholder="ixtiyoriy — sessiya usuli uchun"
                    className="idx h-8 min-w-0 flex-1 rounded-md border border-cad-line bg-cad-deep px-2.5 text-[10px] text-cad-text outline-none smooth placeholder:text-cad-faint focus:border-accent-bright/50" />
                </label>
                <div className="idx text-[8.5px] text-cad-faint">
                  POST multipart (job + preview + cut) · Bearer token / X-API-Key · X-Designer-Id ·
                  X-Department: tikuv-materiallar. Token ochilmagan bo'lsa — Login kiritilsa,
                  sessiya orqali (/auth/login + CSRF) uriniladi.
                </div>
              </div>
            )}
          </div>

          {/* Ish ma'lumotlari */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              ["Dizayn kodi", loyihaKodi],
              ["Kiyim turi", GARMENTS[garmentType]?.labelUz ?? garmentType],
              ["Jami", `${jami} dona`],
              ["Bo'laklar", `${korinadigan.length} ta`],
              ["Mato", `${mato.nom} ${mato.hex}`],
              ["AI tahlil", `${tahlil.ball}/100 · ${tahlil.xulosa}`],
            ].map(([q, b]) => (
              <div key={q} className="rounded-lg border border-cad-line bg-cad-surface/60 px-3 py-2">
                <div className="idx text-[8.5px] uppercase tracking-wider text-cad-faint">{q}</div>
                <div className="mt-0.5 text-[11px] font-semibold text-cad-text">{b}</div>
              </div>
            ))}
          </div>

          {/* Yuboriladigan fayllar */}
          <div className="mt-3 rounded-lg border border-cad-line bg-cad-surface/60 p-3">
            <div className="text-[10px] font-semibold text-cad-text">Yuboriladigan fayllar (majburiy 3 ta)</div>
            <div className="idx mt-1.5 space-y-1 text-[9.5px] text-cad-mute">
              <div>· <b className="text-cad-text">{loyihaKodi.toLowerCase()}-preview.pdf</b> — preview (tech-pack, ishchilar tekshiradi)</div>
              <div>· <b className="text-cad-text">{loyihaKodi.toLowerCase()}-marker.dxf</b> — cut (aniq mm, notch + chok)</div>
              <div>· <b className="text-cad-text">{loyihaKodi.toLowerCase()}-job.json</b> — ish varaqasi (ID karta muhri bilan)</div>
            </div>
          </div>

          {/* Ogohlantirish */}
          {tahlil.xulosa !== "tayyor" && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-3 py-2.5">
              <Icon name="alert" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <p className="text-[10px] leading-relaxed text-cad-mute">
                AI tahlil: {tahlil.topilmalar.filter((t) => t.holat !== "ok").length} ta topilma ochiq.
                Yuborish mumkin, lekin ishlab chiqarish ogohlantirish oladi.
              </p>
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
                <div className="min-w-0 flex-1">
                  <div className={`text-[11px] font-semibold ${natija.ok ? "text-emerald-300" : "text-red-300"}`}>
                    {natija.ok ? "Yuborildi" : "Yuborilmadi"}
                  </div>
                  <div className="idx mt-0.5 text-[9.5px] text-cad-mute">{natija.xabar}</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center gap-2 border-t border-cad-line px-4 py-3">
          <span className="idx hidden text-[9px] text-cad-faint sm:block">
            {pechatBackendUlangan() ? "API ulangan · to'g'ridan-to'g'ri ishlab chiqarishga" : "API ulanmagan · paket yuklab olinadi"}
          </span>
          <div className="ml-auto flex gap-2">
            <button onClick={onClose}
              className="smooth h-9 rounded-full border border-cad-line px-4 text-[11px] font-semibold text-cad-mute hover:bg-cad-hover hover:text-cad-text">
              {muhrlangan ? "Yopish" : "Bekor qilish"}
            </button>
            <button onClick={yubor} disabled={band || jami === 0 || (manzilTuri === "tashqi" && !tashqiUrl.trim())}
              className="smooth flex h-9 min-w-[190px] items-center justify-center gap-2 rounded-full bg-accent-bright px-4 text-[11.5px] font-bold text-cad-deep hover:bg-[#84dbe8] disabled:opacity-50">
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
