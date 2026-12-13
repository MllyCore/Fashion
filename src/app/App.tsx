/**
 * ATELIER.OS — Asosiy qobiq
 * ==========================
 * Sahifalar: studio · loyihalar · dashboard · academy · profil
 *            + tizim (dizayn tizimi) · modullar (jamoa taqsimoti)
 *
 * LOYIHALAR OQIMI
 * ---------------
 *   1. Studio'da lekalo tayyorlanadi
 *   2. «Loyihani saqlash» -> `loyihalar` omboriga to'liq sahna nusxasi yoziladi
 *   3. «Loyihalar» bo'limida hamma ko'radi (ommaviy)
 *   4. «Tahrirlash» bosilsa loyiha NUSXALANADI va nusxa Studio'ga yuklanadi
 *      — asl loyiha o'zgarmaydi, boshqalar ko'rishda davom etadi
 *   5. Profil'da faqat o'ziniki ko'rinadi
 */

import { useEffect, useState } from "react";
import { Logo, Toasts, Icon, StatusDot, Alert } from "../shared/ui.tsx";
import { XatolikChegarasi } from "../shared/ErrorBoundary.tsx";
import { Studio } from "../studio/index.ts";
import { EdTech } from "../modules/academy/Academy.tsx";
import { Profil } from "../modules/profile/Profile.tsx";
import { Dashboard } from "../modules/dashboard/Dashboard.tsx";
import { Library } from "../modules/design-system/Library.tsx";
import { Modullar } from "../modules/Modullar.tsx";
import { Workspace } from "../modules/workspace/Workspace.tsx";
import { BoshSahifa } from "./BoshSahifa.tsx";
import { Loyihalar } from "../modules/loyihalar/Loyihalar.tsx";
import {
  useLoyihalarStore,
  sahnaYaroqli,
  type OmmaviyLoyiha,
} from "../modules/loyihalar/store.ts";
import { sahnaOl, sahnaYuklash, sahnaBosh } from "../studio/lib/sahna.ts";
import { useAcademyStore, CERT_THRESHOLD } from "../modules/academy/store.ts";
import { useProfilStore, boshHarflar } from "../modules/profile/store.ts";
import { useUIStore } from "../shared/uiStore.ts";
import { isBackendConnected } from "../shared/api.ts";

/* ═══════════════════════════════════════════════════════════════
   SAHIFALAR
   ═══════════════════════════════════════════════════════════════ */

export type Sahifa = "home" | "studio" | "loyihalar" | "dashboard" | "academy" | "profil" | "tizim" | "modullar" | "workspace";

const NAV: { id: Sahifa; nom: string; ikon: string; bizniki?: boolean }[] = [
  { id: "studio",    nom: "Studio",    ikon: "palette", bizniki: true },
  { id: "loyihalar", nom: "Loyihalar", ikon: "layers" },
  { id: "workspace", nom: "Ish maydoni", ikon: "box", bizniki: true },
  { id: "dashboard", nom: "Boshqaruv", ikon: "home" },
  { id: "academy",   nom: "Akademiya", ikon: "book" },
  { id: "profil",    nom: "Profil",    ikon: "users" },
];

/** Ikkilamchi sahifalar — "Ko'proq" menyusida */
const IKINCHI_NAV: { id: Sahifa; nom: string; ikon: string; tavsif: string }[] = [
  { id: "home", nom: "Bosh sahifa", ikon: "grid", tavsif: "Loyihalar · yangi loyiha · bulut" },
  { id: "tizim", nom: "Dizayn tizimi", ikon: "settings", tavsif: "Tokenlar va komponentlar" },
  { id: "modullar", nom: "Modullar", ikon: "layers", tavsif: "Jamoa taqsimoti" },
];

const SAHIFA_META: Record<Sahifa, { nom: string; tavsif: string }> = {
  home: {
    nom: "Bosh sahifa",
    tavsif: "Loyihalar (bulut), yangi loyiha yaratish va ochish — dastur boshlanishi.",
  },
  studio: {
    nom: "AI Studio",
    tavsif: "Vektor muharrir: qatlamlar, Bezier konturlar, o'lchov asboblari va real vaqtda 3D fitting.",
  },
  loyihalar: {
    nom: "Loyihalar",
    tavsif: "Ommaviy loyihalar ombori: ko'rish, nusxalash va tahrirlash. Har bir loyiha to'liq sahnani o'z ichiga oladi.",
  },
  dashboard: {
    nom: "Boshqaruv",
    tavsif: "Bugungi ish rejasi, KPI ko'rsatkichlari, mato palitrasi va saqlangan loyihalar.",
  },
  academy: {
    nom: "Akademiya",
    tavsif: "15 ta amaliy modul, bilim tekshiruvi, AI simulyator va sertifikat.",
  },
  workspace: {
    nom: "Ish maydoni",
    tavsif: "Dizayn topshiruvi: preview (PDF) + cut (DXF) + ish varaqasi — ishchilar va plotter uchun.",
  },
  profil: {
    nom: "Profil",
    tavsif: "Hisobingiz, ko'nikmalar, ish tajribasi, sertifikatlar va sozlamalar.",
  },
  tizim: {
    nom: "Dizayn tizimi",
    tavsif: "Ranglar, tipografiya, masofa va komponentlar — mahsulotning yagona vizual tili.",
  },
  modullar: {
    nom: "Modullar",
    tavsif: "Jamoa taqsimoti: har bir modul egasi va holati.",
  },
};

/* ═══════════════════════════════════════════════════════════════
   ILOVA
   ═══════════════════════════════════════════════════════════════ */

export default function App() {
  const [sahifa, setSahifa] = useState<Sahifa>("home");
  const [mobilYopildi, setMobilYopildi] = useState(false);
  const [koproqOchiq, setKoproqOchiq] = useState(false);

  const xp = useAcademyStore((s) => s.xp);
  const profilIsm = useProfilStore((s) => s.ism);
  const profilFamiliya = useProfilStore((s) => s.familiya);
  const profilRang = useProfilStore((s) => s.avatarRang);
  const xabarKor = useUIStore((s) => s.toast);

  /* ── Loyihalar ombori ── */
  const loyihaSaqlash = useLoyihalarStore((s) => s.loyihaSaqlash);
  const loyihaNusxalash = useLoyihalarStore((s) => s.loyihaNusxalash);
  const loyihaYangilash = useLoyihalarStore((s) => s.loyihaYangilash);
  const korishBelgila = useLoyihalarStore((s) => s.korishBelgila);

  /* Joriy foydalanuvchi nomi */
  const muallif = `${profilIsm} ${profilFamiliya}`.trim() || "Foydalanuvchi";

  /**
   * Studio qaysi rejimda:
   *   yangi     — bo'sh sahna, saqlash yangi loyiha yaratadi
   *   korish    — loyiha ochilgan, faqat o'qish (saqlash bloklangan)
   *   tahrirlash — nusxa ochilgan, «Saqlash» nusxani yangilaydi
   */
  const [rejim, setRejim] = useState<{
    tur: "yangi" | "korish" | "tahrirlash";
    loyihaId?: string;
    nom?: string;
  }>({ tur: "yangi" });

  const sertifikat = xp >= CERT_THRESHOLD;
  const xpFoiz = Math.min(100, Math.round((xp / CERT_THRESHOLD) * 100));
  const boshlar = boshHarflar(profilIsm, profilFamiliya);
  const meta = SAHIFA_META[sahifa];

  /* ═══════════════ LOYIHA OQIMI ═══════════════ */

  /** Loyihani ochish — O'QISH uchun. Sahnaga nusxa yuklanadi. */
  const loyihaOch = (l: OmmaviyLoyiha) => {
    if (!sahnaYaroqli(l.sahna)) {
      xabarKor("Loyiha buzilgan", `${l.nom} — sahna ma'lumoti yaroqsiz`, "error");
      return;
    }
    sahnaYuklash(l.sahna, { standartBolaklar: true });
    korishBelgila(l.id);
    setRejim({ tur: "korish", loyihaId: l.id, nom: l.nom });
    setSahifa("studio");
    xabarKor("Loyiha ochildi", `${l.nom} · faqat ko'rish`, "info");
  };

  /**
   * Loyihani tahrirlash — NUSXA yaratib ochadi.
   * Asl loyiha hech qachon o'zgarmaydi.
   */
  const loyihaTahrirla = (l: OmmaviyLoyiha) => {
    if (!sahnaYaroqli(l.sahna)) {
      xabarKor("Loyiha buzilgan", `${l.nom} — sahna ma'lumoti yaroqsiz`, "error");
      return;
    }
    const nusxa = loyihaNusxalash(
      l.id,
      `${l.nom} (nusxa)`,
      muallif,
      profilRang
    );
    if (!nusxa) {
      xabarKor("Nusxa yaratilmadi", "Loyiha topilmadi", "error");
      return;
    }
    sahnaYuklash(nusxa.sahna, { standartBolaklar: true });
    setRejim({ tur: "tahrirlash", loyihaId: nusxa.id, nom: nusxa.nom });
    setSahifa("studio");
    xabarKor("Nusxa yaratildi", `${nusxa.nom} · asl loyiha o'zgarmadi`, "ok");
  };

  /**
   * O'Z loyihasini joyida tahrirlash — nusxa YARATMAYDI.
   * Faqat muallifi o'zi bo'lgan loyihalar uchun (Loyihalar bo'limi tekshiradi).
   */
  const loyihaJoyida = (l: OmmaviyLoyiha) => {
    if (!sahnaYaroqli(l.sahna)) {
      xabarKor("Loyiha buzilgan", `${l.nom} — sahna ma'lumoti yaroqsiz`, "error");
      return;
    }
    sahnaYuklash(l.sahna, { standartBolaklar: true });
    setRejim({ tur: "tahrirlash", loyihaId: l.id, nom: l.nom });
    setSahifa("studio");
    xabarKor("Loyiha tahrirlashga ochildi", `${l.nom} · saqlash uni joyida yangilaydi`, "info");
  };

  /** Yangi bo'sh loyiha */
  const yangiLoyiha = () => {
    setRejim({ tur: "yangi" });
    setSahifa("studio");
  };

  /** Studio «Saqlash» bosganda */
  const loyihaniSaqlash = (nom: string) => {
    const sahna = sahnaOl();
    if (sahnaBosh(sahna)) {
      xabarKor("Sahna bo'sh", "Avval lekalo chizing yoki razmer kiriting", "warn");
      return;
    }

    if (rejim.tur === "tahrirlash" && rejim.loyihaId) {
      /* Mavjud nusxani yangilash */
      loyihaYangilash(rejim.loyihaId, sahna, nom);
      setRejim({ ...rejim, nom });
      xabarKor("Loyiha yangilandi", nom, "ok");
      return;
    }

    /* Yangi loyiha (yoki «ko'rish» rejimidan saqlash — bu ham nusxa beradi) */
    const yangi = loyihaSaqlash({
      nom: nom || `Loyiha · ${new Date().toLocaleDateString("uz-UZ")}`,
      muallif,
      muallifAvatar: profilRang,
      sahna,
      ommaviy: true,
    });
    setRejim({ tur: "tahrirlash", loyihaId: yangi.id, nom: yangi.nom });
    xabarKor("Loyiha saqlandi", `${yangi.nom} → Loyihalar bo'limi`, "ok");
  };

  /* Klaviatura: 1–8 */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") { setKoproqOchiq(false); return; }
      const hammasi = [...NAV, ...IKINCHI_NAV];
      const i = Number(e.key) - 1;
      if (i >= 0 && i < hammasi.length) setSahifa(hammasi[i].id);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="min-h-screen bg-paper">

      {/* ═══════════ YUQORI PANEL ═══════════ */}
      <header className={`sticky top-0 z-50 border-b border-line/70 bg-paper/85 backdrop-blur-xl backdrop-saturate-150 ${
        sahifa === "studio" ? "lg:h-12" : ""
      }`}>
        <div className={`mx-auto flex max-w-[1600px] items-center gap-4 px-4 md:px-8 ${
          sahifa === "studio" ? "h-12" : "h-14"
        }`}>

          <button onClick={() => setSahifa("home")} className="flex shrink-0 items-center gap-2.5">
            <Logo size={28} />
            <span className="text-[15px] font-bold tracking-[-0.03em] text-ink">
              ATELIER<span className="text-faint">.OS</span>
            </span>
          </button>

          <div className="mx-1 hidden h-5 w-px bg-line md:block" />

          <nav className="flex flex-1 items-center gap-0.5 overflow-x-auto" aria-label="Sahifalar">
            {NAV.map((n) => {
              const on = n.id === sahifa;
              return (
                <button
                  key={n.id}
                  onClick={() => setSahifa(n.id)}
                  aria-current={on ? "page" : undefined}
                  title={n.bizniki ? "Bizning asosiy modul" : undefined}
                  className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium smooth ${
                    on ? "bg-accent text-white shadow-sm shadow-accent/25" : "text-mute hover:bg-surface hover:text-ink"
                  }`}
                >
                  <Icon name={n.ikon} className={`h-3.5 w-3.5 ${on ? "text-white/85" : "text-neutral-400"}`} />
                  {n.nom}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {/* Ikkilamchi sahifalar */}
            <div className="relative">
              <button
                onClick={() => setKoproqOchiq((v) => !v)}
                title="Boshqa sahifalar"
                aria-label="Boshqa sahifalar"
                className={`flex h-8 w-8 items-center justify-center rounded-full smooth ${
                  koproqOchiq || IKINCHI_NAV.some((n) => n.id === sahifa)
                    ? "bg-surface text-ink"
                    : "text-mute hover:bg-surface hover:text-ink"
                }`}
              >
                <Icon name="layers" className="h-3.5 w-3.5" />
              </button>
              {koproqOchiq && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setKoproqOchiq(false)} />
                  <div className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-apple-lg">
                    {IKINCHI_NAV.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => { setSahifa(n.id); setKoproqOchiq(false); }}
                        className="flex w-full items-start gap-2.5 px-3 py-2 text-left smooth hover:bg-surface"
                      >
                        <Icon name={n.ikon} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <span className="min-w-0">
                          <span className="block text-[12px] font-medium text-ink">{n.nom}</span>
                          <span className="block text-[10px] text-faint">{n.tavsif}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="h-5 w-px bg-line" />

            {/* XP — faqat raqam, sertifikat belgisi bilan */}
            <button
              onClick={() => setSahifa("academy")}
              className="flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1.5 smooth hover:border-line-2 hover:bg-surface"
              title={sertifikat ? "Sertifikat faol" : `Akademiya: ${xp} / ${CERT_THRESHOLD} XP`}
            >
              <StatusDot tone={sertifikat ? "ok" : "warn"} pulse={!sertifikat} />
              <span className="idx text-[11px] font-semibold text-ink tnum">{xp}</span>
              <span className="idx text-[9px] font-medium text-faint">XP</span>
            </button>

            <button
              onClick={() => setSahifa("profil")}
              title="Profil"
              aria-label="Profil"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white smooth hover:opacity-90 ${
                sahifa === "profil" ? "ring-2 ring-accent ring-offset-2" : ""
              }`}
              style={{ background: profilRang }}
            >
              {boshlar}
            </button>
          </div>
        </div>

        <div className="h-px w-full bg-line/60">
          <div className="h-full gradient-accent transition-all duration-700" style={{ width: `${xpFoiz}%` }} />
        </div>
      </header>

      {/* ═══════════ KONTENT ═══════════ */}
      <main className={`mx-auto max-w-[1600px] md:px-6 ${
        sahifa === "studio" ? "px-2 pb-2 pt-2" : "px-4 pb-12 pt-4"
      }`}>

        {!mobilYopildi && sahifa === "studio" && (
          <div className="mb-3 sm:hidden">
            <Alert tone="warn" title="Katta ekran tavsiya etiladi">
              Lekalo chizish sichqoncha bilan qulayroq.
              <button onClick={() => setMobilYopildi(true)} className="ml-2 font-semibold underline">
                Tushundim
              </button>
            </Alert>
          </div>
        )}

        {/* Sahifa sarlavhasi (studio, home va modullar o'zi ko'rsatadi) */}
        {sahifa !== "studio" && sahifa !== "modullar" && sahifa !== "home" && (
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="idx flex items-center gap-2 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-faint">
                <button onClick={() => setSahifa("home")} className="smooth hover:text-accent">
                  ATELIER.OS
                </button>
                <Icon name="chevronRight" className="h-2.5 w-2.5" />
                <span className="text-accent">{meta.nom}</span>
              </div>
              <h1 className="mt-1.5 text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-ink md:text-[32px]">
                {meta.nom}
              </h1>
              <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-mute">
                {meta.tavsif}
              </p>
            </div>
          </div>
        )}

        <XatolikChegarasi nom={meta.nom} key={sahifa} saqlanganHolatniTozala={sahifa === "studio"}>
          {sahifa === "home" && (
            <BoshSahifa sahifaOchish={setSahifa} xabarKor={xabarKor} />
          )}
          {sahifa === "studio" && (
            <Studio
              rejim={rejim.tur}
              loyihaId={rejim.loyihaId}
              loyihaNomi={rejim.nom}
              loyihaSaqlash={(nom) => loyihaniSaqlash(nom)}
              yangiLoyiha={yangiLoyiha}
              loyihalarOchish={() => setSahifa("loyihalar")}
            />
          )}
          {sahifa === "loyihalar" && (
            <Loyihalar
              muallif={muallif}
              muallifAvatar={profilRang}
              loyihaOchish={loyihaOch}
              loyihaTahrirlash={loyihaTahrirla}
              loyihaJoyida={loyihaJoyida}
            />
          )}
          {sahifa === "dashboard" && <Dashboard ochish={setSahifa} />}
          {sahifa === "academy" && <EdTech />}
          {sahifa === "workspace" && <Workspace />}
          {sahifa === "profil" && (
            <Profil
              loyihaOchish={loyihaOch}
              loyihaTahrirlash={loyihaTahrirla}
              loyihaJoyida={loyihaJoyida}
              loyihalarOchish={() => setSahifa("loyihalar")}
            />
          )}
          {sahifa === "tizim" && <Library />}
          {sahifa === "modullar" && (
            <Modullar
              studioOchish={() => setSahifa("studio")}
              sahifaOchish={(id) => {
                const map: Record<string, Sahifa> = {
                  studio: "studio", academy: "academy", profile: "profil",
                  dashboard: "dashboard", "design-system": "tizim", workspace: "workspace",
                };
                const yangi = map[id];
                if (yangi) setSahifa(yangi);
              }}
            />
          )}
        </XatolikChegarasi>
      </main>

      {/* ═══════════ FOOTER ═══════════ */}
      <footer className={`border-t border-line/70 ${sahifa === "studio" ? "hidden lg:block" : ""}`}>
        <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between md:px-8">
          <div className="flex items-center gap-2">
            <Logo size={16} />
            <span className="text-[11px] font-semibold text-ink">ATELIER.OS</span>
            <span className="text-[10px] text-faint">— {meta.nom}</span>
          </div>
          <div className="idx flex flex-wrap items-center gap-x-3 gap-y-1 text-[9.5px] text-faint">
            <span>v1.0 · 8 sahifa</span>
            <span className="hidden h-2.5 w-px bg-line sm:block" />
            <span>Klaviatura 1–8</span>
            <span className="hidden h-2.5 w-px bg-line sm:block" />
            <span className="idx flex items-center gap-1.5">
              <StatusDot tone={isBackendConnected() ? "ok" : "warn"} />
              {isBackendConnected() ? "Backend" : "Mock"}
            </span>
            <span className="hidden h-2.5 w-px bg-line sm:block" />
            <span className="idx tnum">{xp} XP</span>
          </div>
        </div>
      </footer>

      <Toasts />
    </div>
  );
}
