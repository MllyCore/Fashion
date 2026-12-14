/**
 * ATELIER.OS — Bosh sahifa (Home)
 * ================================
 * Dastur ochilganda ko'rinadi (Illustrator start screen kabi):
 *   · «Yangi loyiha yaratish…» · «Ochish…»
 *   · So'nggi va bulut loyihalari (grid, sort, filter)
 *   · Ish | O'rganish tablari
 *   · PWA — dasturni o'rnatish tugmasi
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, Btn, Icon, EmptyState, Badge, StatusDot, Logo } from "../shared/ui.tsx";
import { useProfilStore } from "../modules/profile/store.ts";
import { useStudioStore } from "../studio/store.ts";
import { loyihaOchish } from "../studio/lib/loyiha.ts";
import { bulutLoyihalari, bulutUlangan, type BulutMeta } from "../shared/cloud.ts";
import { namunaYarat, NAMUNA_ID } from "../shared/namuna.ts";
import {
  faoliyatRoyxati, faoliyatQosh, faoliyatTozala,
  oxirgiOchilganlar, ochilganQosh, vaqtMatni, type Faoliyat,
} from "../shared/faoliyat.ts";
import type { Sahifa } from "./App.tsx";

interface Props {
  sahifaOchish: (s: Sahifa) => void;
  xabarKor: (sarlavha: string, tana?: string, tur?: "ok" | "warn" | "info" | "error") => void;
}

type Tab = "ish" | "organish";
type Saralash = "ochilgan" | "yaratilgan" | "nom";

/** PWA o'rnatish hodisasi (браузер maxsus tipi) */
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function BoshSahifa({ sahifaOchish, xabarKor }: Props) {
  const [tab, setTab] = useState<Tab>("ish");
  const [loyihalar, setLoyihalar] = useState<BulutMeta[]>([]);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [saralash, setSaralash] = useState<Saralash>("ochilgan");
  const [filter, setFilter] = useState("");
  const [faoliyat, setFaoliyat] = useState<Faoliyat[]>(faoliyatRoyxati());
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const faylRef = useRef<HTMLInputElement>(null);

  const ism = useProfilStore((s) => s.ism);
  const familiya = useProfilStore((s) => s.familiya);
  const avatarRang = useProfilStore((s) => s.avatarRang);

  /* Loyihalarni yuklash (avval namuna tarkib) */
  const yukla = () => {
    setYuklanmoqda(true);
    namunaYarat()
      .catch(() => undefined)
      .then(() => bulutLoyihalari())
      .then(setLoyihalar)
      .finally(() => setYuklanmoqda(false));
    setFaoliyat(faoliyatRoyxati());
  };
  useEffect(() => {
    yukla();
    /* Boshqa sahifada saqlash qilinsa — qaytganda avtomatik yangilanadi */
    const yangila = () => { bulutLoyihalari().then(setLoyihalar); setFaoliyat(faoliyatRoyxati()); };
    window.addEventListener("focus", yangila);
    return () => window.removeEventListener("focus", yangila);
  }, []);

  /* PWA o'rnatish taklifi */
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const dasturOrnat = async () => {
    if (!install) return;
    await install.prompt();
    const tanlov = await install.userChoice;
    if (tanlov.outcome === "accepted") xabarKor("Dastur o'rnatildi", "Ilova menyusidan ochish mumkin", "ok");
    setInstall(null);
  };

  /* Filtr + saralash */
  const korinadigan = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const tozalangan = q
      ? loyihalar.filter((l) =>
          l.nom.toLowerCase().includes(q) || l.kiyimTuri.toLowerCase().includes(q) || l.id.toLowerCase().includes(q))
      : loyihalar;
    const ochilganlar = oxirgiOchilganlar();
    return [...tozalangan].sort((a, b) => {
      if (saralash === "nom") return a.nom.localeCompare(b.nom);
      if (saralash === "ochilgan") {
        return (ochilganlar[b.id] ?? b.yaratilgan) - (ochilganlar[a.id] ?? a.yaratilgan);
      }
      return b.yaratilgan - a.yaratilgan;
    });
  }, [loyihalar, filter, saralash, faoliyat]);

  /* Yangi loyiha */
  const yangiLoyiha = () => {
    useStudioStore.getState().resetProject();
    sahifaOchish("studio");
    xabarKor("Yangi loyiha", "Sahna tayyor — lekalo chizishni boshlang", "info");
  };

  /* Loyihani ochish (bulut) */
  const ochish = async (l: BulutMeta) => {
    try {
      const { bulutLoyihasi } = await import("../shared/cloud.ts");
      const malumot = await bulutLoyihasi(l.id);
      if (!malumot) {
        xabarKor("Loyiha topilmadi", l.nom, "warn");
        return;
      }
      const ochilgan = loyihaOchish(malumot);
      const store = useStudioStore.getState();
      if (ochilgan.pieces.length) store.setPieces(ochilgan.pieces);
      if (ochilgan.kiyimTuri && ["tshirt", "shirt", "jacket"].includes(ochilgan.kiyimTuri)) {
        store.setGarmentType(ochilgan.kiyimTuri as "tshirt" | "shirt" | "jacket");
      }
      if (ochilgan.mato) store.setFabricColor(ochilgan.mato.hex, ochilgan.mato.nom);
      if (ochilgan.sizes) store.setSizes(ochilgan.sizes);
      ochilganQosh(l.id);
      faoliyatQosh("ochish", `Loyiha ochildi: ${l.nom}`);
      setFaoliyat(faoliyatRoyxati());
      sahifaOchish("studio");
      xabarKor("Loyiha ochildi", l.nom, "ok");
    } catch (e) {
      xabarKor("Ochishda xato", (e as Error).message, "error");
    }
  };

  /* Fayldan ochish */
  const fayldanOch = async (fayl: File) => {
    try {
      const data = JSON.parse(await fayl.text());
      const ochilgan = loyihaOchish(data);
      if (!ochilgan.pieces.length) {
        xabarKor("Faylda bo'laklar yo'q", fayl.name, "warn");
        return;
      }
      const store = useStudioStore.getState();
      store.setPieces(ochilgan.pieces);
      if (ochilgan.kiyimTuri && ["tshirt", "shirt", "jacket"].includes(ochilgan.kiyimTuri)) {
        store.setGarmentType(ochilgan.kiyimTuri as "tshirt" | "shirt" | "jacket");
      }
      faoliyatQosh("ochish", `Fayl ochildi: ${fayl.name}`);
      setFaoliyat(faoliyatRoyxati());
      sahifaOchish("studio");
      xabarKor("Fayl ochildi", fayl.name, "ok");
    } catch (e) {
      xabarKor("JSON o'qilmadi", (e as Error).message, "error");
    }
  };

  const sanaMatni = (ts: number) =>
    ts ? new Date(ts).toLocaleDateString("uz-UZ", { day: "numeric", month: "short", year: "numeric" }) : "—";

  return (
    <div className="space-y-4">
      {/* Brend bloki */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line/70 bg-gradient-to-r from-white to-surface px-6 py-5 shadow-apple">
        <Logo size={56} />
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink md:text-[26px]">
            ATELIER.OS
          </h1>
          <p className="mt-0.5 text-[12px] leading-relaxed text-mute">
            Kiyim lekalo dizayni · ishlab chiqarishga topshirish · AI sifat nazorati
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Btn onClick={yangiLoyiha}>
            <Icon name="plus" className="h-4 w-4" /> Yangi loyiha
          </Btn>
          {install && (
            <Btn variant="dark" onClick={dasturOrnat}>
              <Icon name="download" className="h-4 w-4" /> Dasturni o'rnatish
            </Btn>
          )}
        </div>
      </div>

      {/* Yuqori chiziq: tablar + profil */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-line bg-surface p-1">
          {([["ish", "Ish"], ["organish", "O'rganish"]] as [Tab, string][]).map(([id, nom]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`smooth h-8 rounded-full px-5 text-[12.5px] font-semibold ${
                tab === id ? "bg-ink text-white shadow-sm" : "text-mute hover:text-ink"
              }`}>
              {nom}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-bold text-white"
              style={{ background: avatarRang }}>
              {(ism[0] ?? "A") + (familiya[0] ?? "")}
            </span>
            <span className="text-[11px] font-semibold text-ink">{ism} {familiya}</span>
          </div>
        </div>
      </div>

      {tab === "ish" ? (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          {/* Chap panel — yaratish / ochish */}
          <div className="space-y-3">
            <Card pad="p-4">
              <Btn className="w-full" onClick={yangiLoyiha}>
                <Icon name="plus" className="h-4 w-4" /> Yangi loyiha yaratish…
              </Btn>
              <Btn variant="secondary" className="mt-2 w-full" onClick={() => faylRef.current?.click()}>
                <Icon name="save" className="h-4 w-4" /> Ochish…
              </Btn>
              <input ref={faylRef} type="file" accept=".json,application/json" className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) fayldanOch(f);
                  e.target.value = "";
                }} />
              <p className="mt-3 text-[10.5px] leading-relaxed text-mute">
                Loyihalar bulutda saqlanadi — istalgan qurilmadan ochiladi.
                <br />Fayl: <b className="text-ink">.json</b> (ATELIER loyihasi).
              </p>
            </Card>

            <Card pad="p-4" title="Holat">
              <div className="flex items-center gap-2 text-[11px] text-graphite">
                <StatusDot tone={bulutUlangan() ? "ok" : "idle"} />
                {bulutUlangan() ? "Bulut ulangan" : "Lokal rejim (bulut ulanmagan)"}
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-graphite">
                <StatusDot tone={install ? "ok" : "idle"} />
                {install ? "Dasturni o'rnatish mumkin (PWA)" : "PWA tayyor · brauzer menyusidan o'rnatiladi"}
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-graphite">
                <StatusDot tone="ok" />
                Offline ishlaydi (app shell kesh)
              </div>
            </Card>

            {/* So'nggi faollik */}
            <Card pad="p-4" title="So'nggi faollik"
              right={
                faoliyat.length > 0 ? (
                  <button onClick={() => { faoliyatTozala(); setFaoliyat([]); }}
                    className="smooth text-[10px] font-semibold text-mute hover:text-ink">
                    tozalash
                  </button>
                ) : undefined
              }>
              {faoliyat.length === 0 ? (
                <p className="text-[10.5px] leading-relaxed text-mute">
                  Hozircha yo'q. Loyiha saqlanganda, ish yuborilganda yoki
                  fayl ochilganda shu yerda ko'rinadi.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {faoliyat.slice(0, 8).map((f) => (
                    <div key={f.id} className="flex items-start gap-2">
                      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        f.tur === "yuborish" ? "bg-accent-soft text-accent"
                        : f.tur === "saqlash" ? "bg-ok-soft text-ok"
                        : "bg-surface text-mute"
                      }`}>
                        <Icon name={
                          f.tur === "yuborish" ? "arrow" : f.tur === "saqlash" ? "save"
                          : f.tur === "ochish" ? "template" : f.tur === "demo" ? "play" : "download"
                        } className="h-2.5 w-2.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10.5px] text-ink">{f.matn}</div>
                        <div className="idx text-[8.5px] text-faint">{vaqtMatni(f.vaqt)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* O'ng panel — loyihalar */}
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-bold text-ink">Loyihalar</h2>
              <Badge tone="accent">{korinadigan.length} ta</Badge>
              <div className="ml-auto flex items-center gap-2">
                <button onClick={yukla} title="Yangilash"
                  className="smooth flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-mute hover:text-ink">
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                </button>
                <input value={filter} onChange={(e) => setFilter(e.target.value)}
                  placeholder="Qidirish…"
                  className="h-8 w-40 rounded-full border border-line bg-surface px-3 text-[11px] text-ink outline-none smooth focus:border-accent" />
                <select value={saralash} onChange={(e) => setSaralash(e.target.value as Saralash)}
                  className="h-8 rounded-full border border-line bg-surface px-3 text-[11px] text-ink outline-none smooth">
                  <option value="ochilgan">Oxirgi ochilgan</option>
                  <option value="yaratilgan">Yaratilgan vaqti</option>
                  <option value="nom">Nomi bo'yicha</option>
                </select>
              </div>
            </div>

            {yuklanmoqda ? (
              <Card><div className="py-12 text-center text-[13px] text-mute">Yuklanmoqda…</div></Card>
            ) : korinadigan.length === 0 ? (
              <Card>
                <EmptyState
                  icon="grid"
                  title={filter ? "Topilmadi" : "Hozircha loyiha yo'q"}
                  body={filter ? "Boshqa kalit so'z bilan qidiring." : "«Yangi loyiha yaratish» bilan boshlang yoki .json faylni oching."}
                  action={!filter ? <Btn onClick={yangiLoyiha}><Icon name="plus" className="h-4 w-4" /> Yangi loyiha</Btn> : undefined}
                />
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                {korinadigan.map((l) => (
                  <button key={l.id} onClick={() => ochish(l)}
                    className="group smooth overflow-hidden rounded-2xl border border-line/80 bg-white text-left shadow-apple hover:border-accent/40">
                    {/* Miniatyura */}
                    <div className="relative flex h-28 items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${l.matoRangHex}44, ${l.matoRangHex}aa)` }}>
                      <Icon name="template" className="h-8 w-8 text-ink/40" />
                      <span className="absolute left-2 top-2 rounded-full bg-white/85 px-2 py-0.5 text-[9px] font-bold text-ink">
                        {l.kiyimTuri || "—"}
                      </span>
                      {l.designerId === NAMUNA_ID ? (
                        <span className="absolute right-2 top-2 rounded-full bg-gold/90 px-1.5 py-0.5 text-[8px] font-bold text-white">
                          namuna
                        </span>
                      ) : l.designerId ? (
                        <span className="idx absolute right-2 top-2 rounded-full bg-ink/70 px-1.5 py-0.5 text-[8px] font-semibold text-white">
                          {l.designerId}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-3">
                      <div className="truncate text-[12px] font-semibold text-ink">{l.nom}</div>
                      <div className="idx mt-1 flex items-center gap-1.5 text-[9px] text-mute">
                        <span>{sanaMatni(l.yaratilgan)}</span>
                        <span>·</span>
                        <span>{l.bo_laklarSoni} bo'lak</span>
                        <span>·</span>
                        <span>{l.jami} dona</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* O'rganish tabi */
        <div className="grid gap-4 md:grid-cols-2">
          <Card pad="p-6">
            <div className="text-[13px] font-bold text-ink">ATELIER Academy</div>
            <p className="mt-2 text-[12px] leading-relaxed text-mute">
              15 ta amaliy modul: lekalo CAD asoslari, chok paylayi, marker, 3D fitting va
              ishlab chiqarish normasi. Testlar, XP va sertifikat.
            </p>
            <Btn className="mt-4" onClick={() => sahifaOchish("academy")}>
              <Icon name="book" className="h-4 w-4" /> Akademiyani ochish
            </Btn>
          </Card>
          <Card pad="p-6">
            <div className="text-[13px] font-bold text-ink">Ish maydoni (Workspace)</div>
            <p className="mt-2 text-[12px] leading-relaxed text-mute">
              Pechatga yuborilgan ishlar: preview (PDF) + cut (DXF) + ish varaqasi.
              ID karta muhri bilan. Texnolog shu yerda qabul qiladi.
            </p>
            <Btn variant="secondary" className="mt-4" onClick={() => sahifaOchish("workspace")}>
              <Icon name="box" className="h-4 w-4" /> Ish maydonini ochish
            </Btn>
          </Card>
          <Card pad="p-6">
            <div className="text-[13px] font-bold text-ink">Prezentatsiya (hakaton deck)</div>
            <p className="mt-2 text-[12px] leading-relaxed text-mute">
              Skill Space · Мода × IT × ИИ — 10 slayd: muammo, yechim, jonli demo
              skripti, AI va xavfsizlik dalillari. Klaviatura bilan boshqariladi
              (<b className="text-ink">← →</b>), <b className="text-ink">F</b> — to'liq ekran.
            </p>
            <Btn variant="dark" className="mt-4" onClick={() => window.open("/presentatsiya.html", "_blank")}>
              <Icon name="play" className="h-4 w-4" /> Prezentatsiyani ochish
            </Btn>
          </Card>
        </div>
      )}
    </div>
  );
}
