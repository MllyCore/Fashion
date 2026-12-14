/**
 * ATELIER.OS — Loyihalar bo'limi
 * ==============================
 * Ommaviy loyihalar galereyasi. Har bir loyiha:
 *   1. Ko'rinadi — kim yaratgani, mato, dona soni, statistika
 *   2. Ochiladi — sahna 3D Studio'ga yuklanadi (nusxa sifatida)
 *   3. Tahrirlanadi — nusxa mustaqil, asl loyiha tegilmaydi
 *
 * "Ommaviy" — barcha foydalanuvchilar ko'radigan loyihalar.
 * "Mening" — faqat shu foydalanuvchi yaratgan loyihalar.
 */

import { useState, useMemo } from "react";
import { Icon, Badge, EmptyState, Alert } from "../../shared/ui.tsx";
import { useUIStore } from "../../shared/uiStore.ts";
import { KiyimSilueti, qorongRang, muqovaFoni } from "../../shared/KiyimSilueti.tsx";
import { korsatishMaydonlari } from "./store.ts";
import {
  useLoyihalarStore,
  ommaviyLoyihalar,
  meningLoyihalarim,
  mashhurLoyihalar,
  yangiLoyihalar,
  type OmmaviyLoyiha,
  type LoyihaKorinishi,
} from "./store.ts";

/* ─────────────────── Sana formati ─────────────────── */

function sana(x: number): string {
  return new Date(x).toLocaleDateString("uz-UZ", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/* ─────────────────── Asosiy komponent ─────────────────── */

export function Loyihalar({
  muallif,
  muallifAvatar,
  loyihaOchish,
  loyihaTahrirlash,
  loyihaJoyida,
  yangiLoyiha,
}: {
  /** Joriy foydalanuvchi (profil store'dan) */
  muallif: string;
  muallifAvatar: string;
  /** Loyihani ochish — O'QISH uchun (nusxa yaratmasdan) */
  loyihaOchish: (loyiha: OmmaviyLoyiha) => void;
  /** Loyihani nusxalab tahrirlash — yozish huquqi bilan */
  loyihaTahrirlash: (loyiha: OmmaviyLoyiha) => void;
  /** O'z loyihasini joyida tahrirlash — nusxa yaratmaydi */
  loyihaJoyida?: (loyiha: OmmaviyLoyiha) => void;
  /** Yangi bo'sh loyiha — Studio'ga o'tadi */
  yangiLoyiha?: () => void;
}) {
  const loyihalar = useLoyihalarStore((s) => s.loyihalar);
  const nusxalash = useLoyihalarStore((s) => s.loyihaNusxalash);
  const ochir = useLoyihalarStore((s) => s.loyihaOchir);
  const ommaviylikAlmashtir = useLoyihalarStore((s) => s.ommaviylikAlmashtir);
  const ui = useUIStore();

  const [korinish, setKorinish] = useState<LoyihaKorinishi>("ommaviy");
  const [qidiruv, setQidiruv] = useState("");
  const [saralash, setSaralash] = useState<"yangi" | "mashhur" | "nom">("yangi");
  const [tanlangan, setTanlangan] = useState<OmmaviyLoyiha | null>(null);

  /* Ro'yxatni hisoblash */
  const royxat = useMemo(() => {
    let r =
      korinish === "ommaviy"
        ? ommaviyLoyihalar(loyihalar)
        : meningLoyihalarim(loyihalar, muallif);

    if (qidiruv.trim()) {
      const q = qidiruv.toLowerCase();
      r = r.filter(
        (l) =>
          l.nom.toLowerCase().includes(q) ||
          l.kiyimTuri.toLowerCase().includes(q) ||
          l.matoRangNomi.toLowerCase().includes(q) ||
          l.muallif.toLowerCase().includes(q)
      );
    }

    if (saralash === "mashhur") r = mashhurLoyihalar(r);
    else if (saralash === "nom") r = [...r].sort((a, b) => a.nom.localeCompare(b.nom));
    else r = yangiLoyihalar(r);

    return r;
  }, [loyihalar, korinish, qidiruv, saralash, muallif]);

  const jamiOmmaviy = ommaviyLoyihalar(loyihalar).length;
  const jamiMening = meningLoyihalarim(loyihalar, muallif).length;

  return (
    <div className="flex flex-col gap-4 fade-up">

      {/* ═══ Sarlavha ═══ */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="idx text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
            Loyihalar ombori
          </div>
          <h1 className="mt-1.5 text-[28px] font-bold leading-[1.08] tracking-[-0.035em] text-ink md:text-[34px]">
            Loyihalar
          </h1>
          <p className="mt-1.5 max-w-xl text-[12.5px] leading-relaxed text-mute">
            {jamiOmmaviy} ta ommaviy loyiha. Har biri to&apos;liq sahnani o&apos;z ichiga oladi —
            ochib ko&apos;rish yoki nusxalab tahrirlash mumkin.
          </p>
        </div>

        {/* ── YANGI LOYIHA ──
            Ilgari bu sahifa umuman ulanmagan edi; endi nav'da bor va
            shu tugma orqali bo'sh sahnadan yangi loyiha boshlanadi. */}
        {yangiLoyiha && (
          <button
            onClick={yangiLoyiha}
            className="smooth flex shrink-0 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-[12.5px] font-bold text-white shadow-sm hover:bg-accent/90"
          >
            <Icon name="plus" className="h-4 w-4" />
            Yangi loyiha yaratish
          </button>
        )}

        {/* Ko'rinish almashtirgich */}
        <div className="flex gap-1 rounded-full border border-line bg-white p-1">
          {[
            { id: "ommaviy" as const, label: `Ommaviy (${jamiOmmaviy})`, ikon: "users" },
            { id: "mening" as const, label: `Mening (${jamiMening})`, ikon: "save" },
          ].map((k) => (
            <button
              key={k.id}
              onClick={() => setKorinish(k.id)}
              className={`smooth flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                korinish === k.id
                  ? "bg-accent text-white shadow-sm"
                  : "text-mute hover:text-ink"
              }`}
            >
              <Icon name={k.ikon} className="h-3 w-3" />
              {k.label}
            </button>
          ))}
        </div>
      </div>

      {/* ═══ Filtr paneli ═══ */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint"
          />
          <input
            value={qidiruv}
            onChange={(e) => setQidiruv(e.target.value)}
            placeholder="Loyiha, kiyim turi, mato yoki muallif…"
            className="h-9 w-full rounded-lg border border-line bg-white pl-8 pr-3 text-[12px] text-ink outline-none placeholder:text-faint focus:border-accent/50"
          />
        </div>

        <div className="flex gap-1 rounded-lg border border-line bg-white p-0.5">
          {[
            { id: "yangi" as const, label: "Yangi" },
            { id: "mashhur" as const, label: "Mashhur" },
            { id: "nom" as const, label: "A-Z" },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSaralash(s.id)}
              className={`smooth rounded px-2.5 py-1.5 text-[10.5px] font-semibold ${
                saralash === s.id ? "bg-surface text-ink" : "text-mute hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* ═══ Ro'yxat ═══ */}
      {royxat.length === 0 ? (
        <EmptyState
          icon="layers"
          title={
            qidiruv
              ? "Hech narsa topilmadi"
              : korinish === "mening"
                ? "Sizda hali loyiha yo'q"
                : "Ommaviy loyihalar yo'q"
          }
          body={
            qidiruv
              ? "Boshqa so'z bilan qidirib ko'ring yoki filtrni tozalang."
              : "3D Studio'da lekalo chizing va «Loyihani saqlash» tugmasini bosing — loyiha shu yerda paydo bo'ladi."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {royxat.map((l) => (
            <LoyihaKarta
              key={l.id}
              loyiha={l}
              meniki={l.muallif === muallif}
              onOchish={() => setTanlangan(l)}
              onTahrirlash={() => loyihaTahrirlash(l)}
            />
          ))}
        </div>
      )}

      {/* ═══ Batafsil oyna ═══ */}
      {tanlangan && (
        <LoyihaBatafsil
          loyiha={tanlangan}
          meniki={tanlangan.muallif === muallif}
          onYopish={() => setTanlangan(null)}
          onOchish={() => {
            loyihaOchish(tanlangan);
            setTanlangan(null);
          }}
          onTahrirlash={() => {
            loyihaTahrirlash(tanlangan);
            setTanlangan(null);
          }}
          onJoyida={() => {
            (loyihaJoyida ?? loyihaTahrirlash)(tanlangan);
            setTanlangan(null);
          }}
          onNusxalash={() => {
            const nusxa = nusxalash(
              tanlangan.id,
              `${tanlangan.nom} (nusxa)`,
              muallif,
              muallifAvatar
            );
            if (nusxa) {
              ui.toast("Nusxa yaratildi", nusxa.nom, "ok");
              loyihaTahrirlash(nusxa);
              setTanlangan(null);
            }
          }}
          onOchir={() => {
            ochir(tanlangan.id);
            ui.toast("Loyiha o'chirildi", tanlangan.nom, "info");
            setTanlangan(null);
          }}
          onOmmaviylik={() => {
            ommaviylikAlmashtir(tanlangan.id);
            setTanlangan({ ...tanlangan, ommaviy: !tanlangan.ommaviy });
          }}
        />
      )}
    </div>
  );
}

/* ─────────────────── Loyiha kartasi ─────────────────── */

function LoyihaKarta({
  loyiha,
  meniki,
  onOchish,
  onTahrirlash,
}: {
  loyiha: OmmaviyLoyiha;
  meniki: boolean;
  onOchish: () => void;
  onTahrirlash: () => void;
}) {
  /* KO'RSATISH maydonlari — har render da sahnadan qayta hisoblanadi.
     Eski loyihalarda `kiyimTuriKodi` / `matoRangHex` yo'q edi, natijada
     barcha kartalar bitta (futbolka) siluet va oq fon bilan ko'rinardi.
     Endi karta hech qachon `undefined` bilan ishlamaydi. */
  const ko = { ...loyiha, ...korsatishMaydonlari(loyiha) };
  const muqova = muqovaFoni(ko.matoRangHex, ko.kiyimTuriKodi);
  const qorong = qorongRang(ko.matoRangHex);

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-apple smooth hover:border-accent/30 hover:shadow-apple-lg">
      {/* Muqova */}
      <button
        onClick={onOchish}
        className="relative block h-28 w-full"
        style={{ background: muqova }}
        aria-label={`${loyiha.nom} — batafsil`}
      >
        {/* Kiyim silueti — loyiha turiga mos (to'ldirilgan: muqova o'qiladi) */}
        <KiyimSilueti
          tur={ko.kiyimTuriKodi}
          rang={qorong ? "#ffffff" : "#0b1220"}
          opasiti={0.55}
          toldirish={qorong ? "rgba(255,255,255,0.13)" : "rgba(11,18,32,0.07)"}
          className="absolute inset-0 h-full w-full px-16 py-2.5"
        />

        {/* Kiyim turi — pastki chap burchakda, muqovada */}
        <span className="idx absolute bottom-2 left-2 rounded bg-black/25 px-1.5 py-0.5 text-[7.5px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
          {ko.kiyimTuri}
        </span>

        {/* Ommaviy belgisi */}
        <div className="absolute left-2 top-2 flex gap-1">
          {loyiha.ommaviy && (
            <span className="idx rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-ink">
              Ommaviy
            </span>
          )}
          {meniki && (
            <span className="idx rounded-full bg-black/40 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white backdrop-blur">
              Meniki
            </span>
          )}
        </div>
      </button>

      {/* Ma'lumot */}
      <div className="flex flex-1 flex-col p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="idx truncate text-[12px] font-bold text-ink">{loyiha.nom}</div>
            <div className="mt-0.5 truncate text-[10px] text-mute">{ko.kiyimTuri}</div>
          </div>
          <span
            className="mt-0.5 h-3 w-3 shrink-0 rounded-full border border-line"
            style={{ background: ko.matoRangHex }}
            title={ko.matoRangNomi}
          />
        </div>

        {/* Muallif */}
        <div className="mt-2 flex items-center gap-1.5">
          <span
            className="flex h-4 w-4 items-center justify-center rounded-full text-[7px] font-bold text-white"
            style={{ background: loyiha.muallifAvatar }}
          >
            {loyiha.muallif.charAt(0).toUpperCase()}
          </span>
          <span className="truncate text-[9.5px] text-faint">{loyiha.muallif}</span>
        </div>

        {/* Statistika */}
        <div className="mt-2.5 grid grid-cols-3 gap-1">
          {[
            { l: "Dona", v: ko.jami },
            { l: "Nusxa", v: loyiha.nusxaSoni },
            { l: "Ko'rish", v: loyiha.korishSoni },
          ].map((x) => (
            <div key={x.l} className="rounded bg-surface px-1 py-0.5 text-center">
              <div className="text-[7px] font-bold uppercase tracking-wider text-faint">{x.l}</div>
              <div className="idx text-[9.5px] font-semibold text-ink tnum">{x.v}</div>
            </div>
          ))}
        </div>

        {/* Amallar */}
        <div className="mt-2.5 flex gap-1.5 border-t border-line/70 pt-2.5">
          <button
            onClick={onOchish}
            className="smooth flex flex-1 items-center justify-center gap-1 rounded-lg bg-surface px-2 py-1.5 text-[10px] font-semibold text-ink hover:bg-accent-soft hover:text-accent"
          >
            <Icon name="grid" className="h-2.5 w-2.5" />
            Ko&apos;rish
          </button>
          <button
            onClick={onTahrirlash}
            className="smooth flex flex-1 items-center justify-center gap-1 rounded-lg bg-accent px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-accent-2"
          >
            <Icon name="edit" className="h-2.5 w-2.5" />
            Tahrirlash
          </button>
        </div>

        <div className="mt-1.5 text-[8.5px] text-faint">{sana(loyiha.ozgartirilgan)}</div>
      </div>
    </div>
  );
}

/* ─────────────────── Batafsil oyna ─────────────────── */

function LoyihaBatafsil({
  loyiha,
  meniki,
  onYopish,
  onOchish,
  onTahrirlash,
  onJoyida,
  onNusxalash,
  onOchir,
  onOmmaviylik,
}: {
  loyiha: OmmaviyLoyiha;
  meniki: boolean;
  onYopish: () => void;
  onOchish: () => void;
  /** Nusxa yaratib tahrirlash */
  onTahrirlash: () => void;
  /** O'z loyihasini joyida tahrirlash */
  onJoyida: () => void;
  onNusxalash: () => void;
  onOchir: () => void;
  onOmmaviylik: () => void;
}) {
  /* Batafsil oynada ham ko'rsatish maydonlari sahnadan — eski
     loyihalarda ular yo'q bo'lishi mumkin. */
  const ko = { ...loyiha, ...korsatishMaydonlari(loyiha) };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
      onClick={onYopish}
    >
      <div
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-apple-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Muqova */}
        <div
          className="relative h-36 shrink-0"
          style={{ background: muqovaFoni(ko.matoRangHex, ko.kiyimTuriKodi) }}
        >
          {/* Kiyim silueti — batafsil oynada kattaroq */}
          <KiyimSilueti
            tur={ko.kiyimTuriKodi}
            rang={qorongRang(ko.matoRangHex) ? "#ffffff" : "#0b1220"}
            opasiti={0.5}
            toldirish={qorongRang(ko.matoRangHex) ? "rgba(255,255,255,0.12)" : "rgba(11,18,32,0.07)"}
            className="absolute inset-y-0 right-6 h-full w-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
          <button
            onClick={onYopish}
            className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-ink smooth hover:bg-white"
            aria-label="Yopish"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
          <div className="absolute bottom-3 left-4 right-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {loyiha.ommaviy && <Badge tone="ok">Ommaviy</Badge>}
              {meniki && <Badge tone="accent">Meniki</Badge>}
              <span className="idx rounded-full bg-black/40 px-2 py-0.5 text-[9px] font-semibold text-white backdrop-blur">
                {ko.kiyimTuri}
              </span>
            </div>
            <h2 className="mt-1.5 text-[22px] font-bold tracking-[-0.02em] text-white">
              {loyiha.nom}
            </h2>
          </div>
        </div>

        {/* Tana */}
        <div className="max-h-[55vh] overflow-y-auto p-4">
          {/* Muallif va sana */}
          <div className="flex items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ background: loyiha.muallifAvatar }}
            >
              {loyiha.muallif.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <div className="text-[11.5px] font-semibold text-ink">{loyiha.muallif}</div>
              <div className="text-[9.5px] text-faint">
                O&apos;zgartirilgan {sana(loyiha.ozgartirilgan)}
              </div>
            </div>
          </div>

          {/* Statistika */}
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { l: "Jami dona", v: ko.jami },
              { l: "Bo'laklar", v: ko.bolaklarSoni },
              { l: "Nusxalar", v: loyiha.nusxaSoni },
              { l: "Ko'rishlar", v: loyiha.korishSoni },
            ].map((x) => (
              <div key={x.l} className="rounded-lg border border-line bg-surface px-2 py-1.5">
                <div className="text-[8px] font-bold uppercase tracking-wider text-faint">{x.l}</div>
                <div className="idx mt-0.5 text-[14px] font-bold text-ink tnum">{x.v}</div>
              </div>
            ))}
          </div>

          {/* Mato */}
          <div className="mt-3 flex items-center justify-between rounded-lg border border-line bg-white px-3 py-2">
            <span className="text-[11px] text-mute">Mato rangi</span>
            <span className="flex items-center gap-1.5">
              <span
                className="h-4 w-4 rounded border border-line"
                style={{ background: ko.matoRangHex }}
              />
              <span className="idx text-[11px] font-semibold text-ink">
                {ko.matoRangNomi}
              </span>
              <span className="idx text-[9.5px] text-faint">{ko.matoRangHex}</span>
            </span>
          </div>

          {/* Sahnadagi bo'laklar */}
          <div className="mt-3">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-faint">
              Sahnadagi bo&apos;laklar ({loyiha.sahna.pieces.length})
            </div>
            {loyiha.sahna.pieces.length === 0 ? (
              <div className="rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-center text-[10.5px] text-faint">
                Namuna loyiha — nusxalab tahrirlaganda standart lekalo bo&apos;laklari yaratiladi.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1">
                {loyiha.sahna.pieces.slice(0, 12).map((p) => (
                  <span
                    key={p.id}
                    className="idx rounded border border-line bg-white px-1.5 py-0.5 text-[9px] text-graphite"
                  >
                    {p.label}
                  </span>
                ))}
                {loyiha.sahna.pieces.length > 12 && (
                  <span className="idx rounded bg-surface px-1.5 py-0.5 text-[9px] text-faint">
                    +{loyiha.sahna.pieces.length - 12}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Ogohlantirish */}
          <div className="mt-3">
            <Alert tone="info" title="Nusxa qoidasi">
              «Tahrirlash» bosilsa loyiha <b>nusxalanadi</b> va nusxa ochiladi.
              Asl loyiha o&apos;zgarmaydi — boshqa foydalanuvchilar uni ko&apos;rishda davom etadi.
            </Alert>
          </div>
        </div>

        {/* Pastki amallar */}
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-3">
          {meniki ? (
            <button
              onClick={onJoyida}
              className="smooth flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[11.5px] font-bold text-white hover:bg-accent-2"
              title="Saqlaganda shu loyihaning o'zi yangilanadi"
            >
              <Icon name="edit" className="h-3 w-3" />
              Tahrirlash
            </button>
          ) : (
            <button
              onClick={onTahrirlash}
              className="smooth flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-[11.5px] font-bold text-white hover:bg-accent-2"
              title="Profilga nusxa ko'chiriladi, asl loyiha o'zgarmaydi"
            >
              <Icon name="edit" className="h-3 w-3" />
              Tahrirlash (nusxa)
            </button>
          )}
          <button
            onClick={onOchish}
            className="smooth flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[11.5px] font-semibold text-ink hover:border-accent/40"
          >
            <Icon name="grid" className="h-3 w-3" />
            Faqat ko&apos;rish
          </button>
          <button
            onClick={onNusxalash}
            className="smooth flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-2 text-[11.5px] font-semibold text-ink hover:border-accent/40"
          >
            <Icon name="copy" className="h-3 w-3" />
            Nusxalash
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            {meniki && (
              <>
                <button
                  onClick={onOmmaviylik}
                  className="smooth rounded-full border border-line bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-mute hover:text-ink"
                >
                  {loyiha.ommaviy ? "Yopiq qilish" : "Ommaviy qilish"}
                </button>
                <button
                  onClick={onOchir}
                  className="smooth flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-danger hover:bg-red-50"
                >
                  <Icon name="trash" className="h-2.5 w-2.5" />
                  O&apos;chirish
                </button>
              </>
            )}
            <button
              onClick={onYopish}
              className="smooth rounded-full px-2.5 py-1.5 text-[10.5px] font-semibold text-faint hover:text-ink"
            >
              Yopish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

