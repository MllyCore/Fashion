/**
 * ATELIER.OS — Profil sahifasi
 * =============================
 * Foydalanuvchi profili, statistika, saqlangan loyihalar va sozlamalar.
 */

import { useState } from "react";
import { useProfilStore, toliqIsm, boshHarflar, ROL_NOMLARI, sanaFormat, type FoydalanuvchiRoli } from './store.ts';
import { useLoyihalarStore, meningLoyihalarim, type OmmaviyLoyiha } from '../loyihalar/store.ts';
import { useAcademyStore, CERT_THRESHOLD } from '../academy/store.ts';
import { useUIStore } from '../../shared/uiStore.ts';
import { KiyimSilueti, qorongRang, muqovaFoni } from "../../shared/KiyimSilueti.tsx";
import { korsatishMaydonlari } from "../loyihalar/store.ts";
import { calculate } from '../../shared/api.ts';
import { Card, Icon, Btn, Badge, StatusDot, ProgressBar, Alert, EmptyState, Segmented, Toggle } from '../../shared/ui.tsx';
import type { GarmentType } from '../../shared/types.ts';
import { GARMENTS } from '../../shared/types.ts';

const AVATAR_RANGLARI = ["#d97706", "#0f4c5c", "#0f4c5c", "#15803d", "#7f1d1d", "#4c1d95", "#0369a1", "#475569"];

type Bolim = "umumiy" | "konikmalar" | "tajriba" | "loyihalar" | "sozlamalar";

export function Profil({
  loyihaOchish,
  loyihaTahrirlash,
  loyihaJoyida,
  loyihalarOchish,
}: {
  loyihaOchish?: (l: OmmaviyLoyiha) => void;
  /** Nusxa yaratib tahrirlash */
  loyihaTahrirlash?: (l: OmmaviyLoyiha) => void;
  /** O'z loyihasini joyida tahrirlash (nusxasiz) */
  loyihaJoyida?: (l: OmmaviyLoyiha) => void;
  loyihalarOchish?: () => void;
} = {}) {
  const profil = useProfilStore();
  const akademiya = useAcademyStore();
  const ui = useUIStore();

  /* Loyihalar — yagona ombordan, faqat o'zimizniki */
  const barchaLoyihalar = useLoyihalarStore((s) => s.loyihalar);
  const loyihaOchir = useLoyihalarStore((s) => s.loyihaOchir);
  const loyihaYangiSaqlash = useLoyihalarStore((s) => s.loyihaSaqlash);
  const joriyMuallif = `${profil.ism} ${profil.familiya}`.trim() || "Foydalanuvchi";
  const meningLoyihalar = meningLoyihalarim(barchaLoyihalar, joriyMuallif);

  const [bolim, setBolim] = useState<Bolim>("umumiy");
  const [tahrir, setTahrir] = useState(false);

  /* Tahrir holati */
  const [ism, setIsm] = useState(profil.ism);
  const [familiya, setFamiliya] = useState(profil.familiya);
  const [email, setEmail] = useState(profil.email);
  const [rol, setRol] = useState<FoydalanuvchiRoli>(profil.rol);
  const [kompaniya, setKompaniya] = useState(profil.kompaniya);
  const [shahar, setShahar] = useState(profil.shahar);
  const [bio, setBio] = useState(profil.bio);
  const [avatarRang, setAvatarRang] = useState(profil.avatarRang);

  const sertifikat = akademiya.xp >= CERT_THRESHOLD;
  const xpFoiz = Math.min(100, Math.round((akademiya.xp / CERT_THRESHOLD) * 100));
  const daraja = sertifikat ? "Pro" : akademiya.xp >= 200 ? "O'rta" : "Boshlang'ich";
  const boshlar = boshHarflar(profil.ism, profil.familiya);

  const saqla = () => {
    profil.profilYangila({ ism, familiya, email, rol, kompaniya, shahar, bio, avatarRang });
    setTahrir(false);
    ui.toast("Profil saqlandi", "Ma'lumotlar yangilandi", "ok");
  };

  const bekor = () => {
    setIsm(profil.ism); setFamiliya(profil.familiya); setEmail(profil.email);
    setRol(profil.rol); setKompaniya(profil.kompaniya); setShahar(profil.shahar);
    setBio(profil.bio); setAvatarRang(profil.avatarRang);
    setTahrir(false);
  };

  return (
    <div className="flex flex-col gap-4 fade-up">

      {/* ═══ BREADCRUMB ═══ */}
      <div className="flex items-center gap-2 text-[10.5px]">
        <span className="idx font-semibold uppercase tracking-[0.16em] text-faint">ATELIER.OS</span>
        <Icon name="chevronRight" className="h-2.5 w-2.5 text-line-2" />
        <span className="font-semibold text-ink">Profil</span>
        <span className="ml-auto flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-1 text-[9.5px] font-medium text-faint">
          <Icon name="lock" className="h-2.5 w-2.5" />
          Ma'lumotlar brauzerda saqlanadi
        </span>
      </div>

      {/* ═══ PROFIL KARTASI ═══ */}
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        {/* Cover */}
        <div className="relative h-28 bg-gradient-to-r from-ink via-ink-2 to-[#16697a]">
          <div
            className="absolute inset-0 opacity-15"
            style={{
              backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)",
              backgroundSize: "20px 20px",
            }}
          />
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <Badge className="border-white/15 bg-white/10 text-white/80">
              <StatusDot tone="ok" />
              Faol
            </Badge>
            <Badge className="border-white/15 bg-white/10 text-white/80">
              <Icon name="award" className="h-2.5 w-2.5" />
              {daraja}
            </Badge>
          </div>
        </div>

        {/* Avatar + ism */}
        <div className="relative px-5 pb-5">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div
                className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-white text-[26px] font-black text-white shadow-md"
                style={{ background: profil.avatarRang }}
              >
                {boshlar}
                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-ok text-white">
                  <Icon name="check" className="h-2.5 w-2.5" />
                </span>
              </div>
              <div className="pb-1">
                <h1 className="text-[21px] font-bold leading-tight tracking-tight text-ink">
                  {toliqIsm(profil.ism, profil.familiya)}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-mute">
                  <span className="flex items-center gap-1.5">
                    <Icon name="users" className="h-3 w-3 text-faint" />
                    {ROL_NOMLARI[profil.rol]}
                  </span>
                  <span className="text-line-2">·</span>
                  <span>{profil.kompaniya}</span>
                  <span className="text-line-2">·</span>
                  <span className="flex items-center gap-1">
                    <Icon name="box" className="h-3 w-3 text-faint" />
                    {profil.shahar}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              {tahrir ? (
                <>
                  <Btn variant="ghost" size="sm" onClick={bekor}>Bekor</Btn>
                  <Btn variant="primary" size="sm" onClick={saqla}>
                    <Icon name="check" className="h-3.5 w-3.5" /> Saqlash
                  </Btn>
                </>
              ) : (
                <Btn variant="ghost" size="sm" onClick={() => setTahrir(true)}>
                  <Icon name="pencil" className="h-3.5 w-3.5" /> Tahrirlash
                </Btn>
              )}
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-[12.5px] leading-relaxed text-mute">{profil.bio}</p>

          {/* Statistika */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { l: "Jami XP", v: akademiya.xp, u: "", i: "spark", tone: "text-ink" },
              { l: "Daraja", v: daraja, u: "", i: "award", tone: sertifikat ? "text-ok" : "text-ink" },
              { l: "Modullar", v: `${akademiya.completedModules.length}/3`, u: "", i: "book", tone: "text-ink" },
              { l: "Loyihalar", v: meningLoyihalar.length, u: "", i: "layers", tone: "text-ink" },
            ].map((s) => (
              <div key={s.l} className="rounded-lg border border-line bg-surface px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-faint">{s.l}</span>
                  <Icon name={s.i} className="h-3 w-3 text-line-2" />
                </div>
                <div className={`idx mt-1 text-[19px] font-bold leading-none tnum ${s.tone}`}>{s.v}</div>
              </div>
            ))}
          </div>

          {/* Sertifikat progress */}
          <div className="mt-3 rounded-lg border border-line bg-white p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon name={sertifikat ? "award" : "lock"} className={`h-3.5 w-3.5 ${sertifikat ? "text-ok" : "text-faint"}`} />
                <span className="text-[11px] font-bold text-ink">
                  {sertifikat ? "Operator sertifikati faol" : "Operator sertifikati"}
                </span>
                <Badge className={sertifikat ? "border-ok/30 bg-ok/[0.06] text-ok" : "border-line bg-surface text-mute"}>
                  {sertifikat ? "Tayyor" : `${CERT_THRESHOLD - akademiya.xp} XP qoldi`}
                </Badge>
              </div>
              <span className="idx text-[11px] font-bold text-faint tnum">{xpFoiz}%</span>
            </div>
            <ProgressBar value={xpFoiz} tone={sertifikat ? "ok" : "gold"} height="h-1.5" className="mt-2" />
          </div>
        </div>
      </div>

      {/* ═══ BO'LIMLAR ═══ */}
      <Segmented
        options={[
          { value: "umumiy", label: "Umumiy" },
          { value: "konikmalar", label: `Ko'nikmalar (${profil.konikmalar.length})` },
          { value: "tajriba", label: `Tajriba (${profil.tajribalar.length})` },
          { value: "loyihalar", label: `Loyihalar (${meningLoyihalar.length})` },
          { value: "sozlamalar", label: "Sozlamalar" },
        ]}
        value={bolim}
        onChange={setBolim}
      />

      {/* ─── UMUMIY ─── */}
      {bolim === "umumiy" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card title="Shaxsiy ma'lumotlar" className="lg:col-span-7"
            right={!tahrir && <Badge className="border-line bg-surface text-faint">O'qish rejimi</Badge>}
          >
            {tahrir ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Maydon label="Ism" value={ism} onChange={setIsm} />
                  <Maydon label="Familiya" value={familiya} onChange={setFamiliya} />
                </div>
                <Maydon label="Email" value={email} onChange={setEmail} type="email" />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">Rol</label>
                    <select
                      value={rol}
                      onChange={(e) => setRol(e.target.value as FoydalanuvchiRoli)}
                      className="h-10 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] font-medium text-ink outline-none smooth focus:border-ink"
                    >
                      {(Object.keys(ROL_NOMLARI) as FoydalanuvchiRoli[]).map((r) => (
                        <option key={r} value={r}>{ROL_NOMLARI[r]}</option>
                      ))}
                    </select>
                  </div>
                  <Maydon label="Kompaniya" value={kompaniya} onChange={setKompaniya} />
                </div>
                <Maydon label="Shahar" value={shahar} onChange={setShahar} />
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">Bio</label>
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    className="w-full resize-none rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] leading-relaxed text-ink outline-none smooth focus:border-ink"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">Avatar rangi</label>
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_RANGLARI.map((r) => (
                      <button
                        key={r}
                        onClick={() => setAvatarRang(r)}
                        style={{ background: r }}
                        className={`h-7 w-7 rounded-lg border-2 smooth ${
                          avatarRang === r ? "border-ink scale-110" : "border-white shadow-sm hover:scale-105"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-line">
                {[
                  { l: "To'liq ism", v: toliqIsm(profil.ism, profil.familiya), i: "users" },
                  { l: "Email", v: profil.email, i: "image" },
                  { l: "Rol", v: ROL_NOMLARI[profil.rol], i: "award" },
                  { l: "Kompaniya", v: profil.kompaniya, i: "box" },
                  { l: "Shahar", v: profil.shahar, i: "layers" },
                ].map((q) => (
                  <div key={q.l} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="flex items-center gap-2 text-[11px] font-medium text-mute">
                      <Icon name={q.i} className="h-3.5 w-3.5 text-line-2" />
                      {q.l}
                    </span>
                    <span className="text-[12.5px] font-semibold text-ink">{q.v}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="flex flex-col gap-4 lg:col-span-5">
            <Card title="Faoliyat">
              <div className="space-y-2.5">
                {[
                  { l: "Yakunlangan modullar", v: akademiya.completedModules.length, max: 3, i: "book" },
                  { l: "Saqlangan loyihalar", v: meningLoyihalar.length, max: 10, i: "save" },
                  { l: "Sertifikat", v: sertifikat ? 1 : 0, max: 1, i: "award" },
                ].map((a) => (
                  <div key={a.l}>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] text-mute">
                        <Icon name={a.i} className="h-3 w-3 text-line-2" />
                        {a.l}
                      </span>
                      <span className="idx text-[10.5px] font-bold text-ink tnum">{a.v}/{a.max}</span>
                    </div>
                    <ProgressBar value={(a.v / a.max) * 100} tone={a.v > 0 ? "ok" : "gold"} height="h-1" />
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Hisob">
              <div className="space-y-2">
                <Alert tone="info">
                  Autentifikatsiya hozircha mavjud emas — profil ma'lumotlari brauzerda saqlanadi.
                  Backend tayyor bo'lgach, serverga ko'chadi.
                </Alert>
                <Btn
                  variant="danger"
                  size="sm"
                  className="w-full"
                  onClick={() => ui.toast("Chiqish", "Backend ulanganda faollashadi", "info")}
                >
                  <Icon name="lock" className="h-3.5 w-3.5" />
                  Hisobdan chiqish
                </Btn>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ─── KO'NIKMALAR ─── */}
      {bolim === "konikmalar" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card
            title="Kasbiy ko'nikmalar"
            className="lg:col-span-7"
            right={<Badge className="border-line bg-surface text-mute">{profil.konikmalar.length} ta</Badge>}
          >
            <p className="mb-4 text-[12px] leading-relaxed text-mute">
              Slayderni suring — daraja avtomatik yangilanadi (85+ ekspert, 70+ yuqori, 40+ o'rta).
            </p>
            <div className="space-y-3.5">
              {profil.konikmalar.map((k) => (
                <div key={k.nom}>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-ink">{k.nom}</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-graphite">
                        {k.daraja}
                      </span>
                      <span className="idx w-8 text-right text-[11px] font-semibold text-ink tnum">{k.foiz}%</span>
                      <button
                        onClick={() => {
                          profil.konikmaOchir(k.nom);
                          ui.toast("Ko'nikma o'chirildi", k.nom, "info");
                        }}
                        className="rounded p-0.5 text-neutral-300 smooth hover:text-danger"
                        aria-label="O'chirish"
                      >
                        <Icon name="close" className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range" min={0} max={100} step={1}
                    value={k.foiz}
                    onChange={(e) => profil.konikmaYangila(k.nom, +e.target.value)}
                    className="h-1.5 w-full cursor-pointer accent-[#0f4c5c]"
                    aria-label={k.nom}
                  />
                </div>
              ))}
            </div>
          </Card>

          <div className="flex flex-col gap-4 lg:col-span-5">
            <Card title="Umumiy daraja">
              <div className="flex items-center gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 36 36" className="absolute inset-0 h-full w-full -rotate-90">
                    <circle cx="18" cy="18" r="15.9" fill="none" stroke="#e9e6e0" strokeWidth="3" />
                    <circle
                      cx="18" cy="18" r="15.9" fill="none" stroke="#0f4c5c" strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={`${(profil.konikmalar.reduce((a, k) => a + k.foiz, 0) / Math.max(profil.konikmalar.length, 1))} 100`}
                    />
                  </svg>
                  <span className="idx text-[15px] font-bold text-ink tnum">
                    {Math.round(profil.konikmalar.reduce((a, k) => a + k.foiz, 0) / Math.max(profil.konikmalar.length, 1))}
                  </span>
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-ink">O'rtacha ko'rsatkich</div>
                  <div className="mt-1 text-[11.5px] leading-relaxed text-mute">
                    {profil.konikmalar.filter((k) => k.foiz >= 85).length} ta ekspert darajasida
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-1.5">
                {["Ekspert", "Yuqori", "O'rta", "Boshlang'ich"].map((d) => {
                  const n = profil.konikmalar.filter((k) => k.daraja === d).length;
                  return (
                    <div key={d} className="flex items-center justify-between rounded-lg bg-surface px-2.5 py-1.5">
                      <span className="text-[10.5px] text-graphite">{d}</span>
                      <span className="idx text-[10.5px] font-semibold text-ink tnum">{n}</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Yangi ko'nikma">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const input = form.elements.namedItem("nom") as HTMLInputElement;
                  const nom = input.value.trim();
                  if (!nom) return;
                  if (profil.konikmalar.some((k) => k.nom.toLowerCase() === nom.toLowerCase())) {
                    ui.toast("Allaqachon mavjud", nom, "warn");
                    return;
                  }
                  profil.konikmaQosh({ nom, foiz: 40, daraja: "O'rta" });
                  ui.toast("Ko'nikma qo'shildi", nom, "ok");
                  input.value = "";
                }}
                className="flex gap-2"
              >
                <input
                  name="nom"
                  placeholder="Masalan: 3D render"
                  className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-[12.5px] outline-none smooth focus:border-ink"
                />
                <Btn variant="primary" size="sm" type="submit">
                  <Icon name="plus" className="h-3.5 w-3.5" />
                </Btn>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* ─── TAJRIBA VA SERTIFIKATLAR ─── */}
      {bolim === "tajriba" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card
            title="Ish tajribasi"
            className="lg:col-span-7"
            right={<Badge className="border-line bg-surface text-mute">{profil.tajribalar.length} ta</Badge>}
          >
            <div className="relative space-y-4 pl-5">
              <span className="absolute bottom-2 left-[7px] top-2 w-px bg-line" />
              {profil.tajribalar.map((t) => (
                <div key={t.id} className="group relative">
                  <span className={`absolute -left-5 top-1.5 h-[9px] w-[9px] rounded-full border-2 ${
                    t.hozirgi ? "border-ink bg-ink" : "border-line-2 bg-white"
                  }`} />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[13px] font-semibold text-ink">{t.lavozim}</div>
                      <div className="text-[11.5px] text-graphite">{t.kompaniya}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="idx rounded-full bg-surface px-2 py-0.5 text-[9.5px] text-graphite">{t.davr}</span>
                      <button
                        onClick={() => profil.tajribaOchir(t.id)}
                        className="rounded p-0.5 text-neutral-300 opacity-0 smooth hover:text-danger group-hover:opacity-100"
                        aria-label="O'chirish"
                      >
                        <Icon name="trash" className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{t.tavsif}</p>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex flex-col gap-4 lg:col-span-5">
            <Card
              title="Sertifikatlar"
              right={<Badge className="border-line bg-surface text-mute">{profil.sertifikatlar.length} ta</Badge>}
            >
              <div className="space-y-2">
                {profil.sertifikatlar.map((s) => (
                  <div key={s.id} className="group flex items-start gap-3 rounded-xl border border-line bg-white p-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-white">
                      <Icon name="award" className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold leading-snug text-ink">{s.nom}</div>
                      <div className="mt-0.5 text-[10.5px] text-mute">{s.beruvchi} · {s.sana}</div>
                      <div className="idx mt-1 text-[9.5px] text-faint">{s.kod}</div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusDot tone={s.faol ? "ok" : "idle"} />
                      <button
                        onClick={() => {
                          profil.sertifikatOchir(s.id);
                          ui.toast("Sertifikat o'chirildi", s.nom, "info");
                        }}
                        className="rounded p-0.5 text-neutral-300 opacity-0 smooth hover:text-danger group-hover:opacity-100"
                        aria-label="O'chirish"
                      >
                        <Icon name="trash" className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
                {profil.sertifikatlar.length === 0 && (
                  <div className="py-6 text-center text-[11.5px] text-mute">
                    Hali sertifikat yo'q. Akademiyada 300 XP to'plang.
                  </div>
                )}
              </div>
            </Card>

            <Card title="Loyiha qo'shish">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  const kompaniya = (f.elements.namedItem("kompaniya") as HTMLInputElement).value.trim();
                  const lavozim = (f.elements.namedItem("lavozim") as HTMLInputElement).value.trim();
                  if (!kompaniya || !lavozim) return;
                  profil.tajribaQosh({
                    kompaniya, lavozim,
                    davr: String(new Date().getFullYear()),
                    tavsif: "Tavsif qo'shilmagan",
                    hozirgi: true,
                  });
                  ui.toast("Tajriba qo'shildi", `${lavozim} · ${kompaniya}`, "ok");
                  f.reset();
                }}
                className="space-y-2"
              >
                <input name="lavozim" placeholder="Lavozim" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-[12px] outline-none smooth focus:border-ink" />
                <input name="kompaniya" placeholder="Kompaniya" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-[12px] outline-none smooth focus:border-ink" />
                <Btn variant="primary" size="sm" type="submit" className="w-full">
                  <Icon name="plus" className="h-3.5 w-3.5" /> Qo'shish
                </Btn>
              </form>
            </Card>
          </div>
        </div>
      )}

      {/* ─── LOYIHALAR ─── */}
      {bolim === "loyihalar" && (
        <Card
          title={`Mening loyihalarim (${meningLoyihalar.length})`}
          right={
            <div className="flex items-center gap-2">
              {loyihalarOchish && (
                <button
                  onClick={loyihalarOchish}
                  className="smooth flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-accent-2"
                >
                  <Icon name="layers" className="h-2.5 w-2.5" />
                  Ommaviy ombor
                </button>
              )}
            </div>
          }
        >
          {meningLoyihalar.length === 0 ? (
            <EmptyState
              icon="layers"
              title="Hali loyiha saqlanmagan"
              body="3D Studio'da lekalo chizing va «Loyihani saqlash» tugmasini bosing — loyiha shu yerda va «Loyihalar» bo'limida paydo bo'ladi."
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {meningLoyihalar.map((xom) => {
                const l = { ...xom, ...korsatishMaydonlari(xom) };
                return (
                <div key={l.id} className="group overflow-hidden rounded-lg border border-line bg-white smooth hover:border-accent/40 hover:shadow-apple">
                  {/* Muqova */}
                  <button
                    onClick={() => loyihaOchish?.(l)}
                    className="relative block h-16 w-full"
                    style={{ background: muqovaFoni(l.matoRangHex, l.kiyimTuriKodi) }}
                    aria-label={`${l.nom} — ochish`}
                  >
                    {/* Kiyim silueti — loyiha turiga mos */}
                    <KiyimSilueti
                      tur={l.kiyimTuriKodi}
                      rang={qorongRang(l.matoRangHex) ? "#ffffff" : "#0b1220"}
                      opasiti={0.6}
                      toldirish={qorongRang(l.matoRangHex) ? "rgba(255,255,255,0.14)" : "rgba(11,18,32,0.08)"}
                      className="absolute inset-y-0 left-2 h-full w-12"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                    <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="idx truncate text-[9.5px] font-bold text-white">{l.nom}</span>
                      {l.ommaviy && (
                        <span className="idx shrink-0 rounded-full bg-white/85 px-1 py-0.5 text-[7px] font-bold uppercase text-ink">
                          Ommaviy
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="idx truncate text-[10.5px] font-semibold text-ink">{l.nom}</div>
                        <div className="text-[9.5px] text-faint">{l.kiyimTuri}</div>
                      </div>
                      <button
                        onClick={() => {
                          loyihaOchir(l.id);
                          ui.toast("Loyiha o'chirildi", l.nom, "info");
                        }}
                        className="shrink-0 rounded p-1 text-line-2 opacity-0 smooth hover:bg-red-50 hover:text-danger group-hover:opacity-100"
                        aria-label="O'chirish"
                      >
                        <Icon name="trash" className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-1">
                      {[
                        { l: "Dona", v: l.jami },
                        { l: "Bo'lak", v: l.bolaklarSoni },
                        { l: "Nusxa", v: l.nusxaSoni },
                      ].map((x) => (
                        <div key={x.l} className="rounded bg-surface px-1 py-0.5 text-center">
                          <div className="text-[7px] font-bold uppercase tracking-wider text-faint">{x.l}</div>
                          <div className="idx text-[9.5px] font-semibold text-ink tnum">{x.v}</div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex gap-1">
                      <button
                        onClick={() => (loyihaJoyida ?? loyihaTahrirlash)?.(l)}
                        className="smooth flex flex-1 items-center justify-center gap-1 rounded bg-accent px-1.5 py-1 text-[9.5px] font-semibold text-white hover:bg-accent-2"
                        title="Shu loyihani joyida tahrirlash — saqlash uni yangilaydi"
                      >
                        <Icon name="edit" className="h-2.5 w-2.5" />
                        Tahrirlash
                      </button>
                      <button
                        onClick={() => loyihaTahrirlash?.(l)}
                        className="smooth flex items-center justify-center gap-1 rounded border border-line bg-white px-1.5 py-1 text-[9.5px] font-semibold text-mute hover:text-ink"
                        title="Nusxa yaratib tahrirlash"
                      >
                        <Icon name="copy" className="h-2.5 w-2.5" />
                      </button>
                      <button
                        onClick={() => loyihaOchish?.(l)}
                        className="smooth flex items-center justify-center gap-1 rounded border border-line bg-white px-1.5 py-1 text-[9.5px] font-semibold text-mute hover:text-ink"
                        title="Faqat ko'rish"
                      >
                        <Icon name="eye" className="h-2.5 w-2.5" />
                      </button>
                    </div>

                    <div className="mt-1.5 flex items-center gap-1 text-[8.5px] text-faint">
                      <Icon name="clock" className="h-2 w-2" />
                      {sanaFormat(l.ozgartirilgan)}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ─── SOZLAMALAR ─── */}
      {bolim === "sozlamalar" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="Ish maydoni">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">O'lchov birligi</label>
                <Segmented
                  options={[{ value: "mm", label: "Millimetr" }, { value: "sm", label: "Santimetr" }]}
                  value={profil.sozlamalar.birlik}
                  onChange={(v) => profil.sozlamaOzgartir("birlik", v)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">
                  Grid snap: <span className="idx text-ink">{profil.sozlamalar.snap} mm</span>
                </label>
                <input
                  type="range" min={1} max={50} step={1}
                  value={profil.sozlamalar.snap}
                  onChange={(e) => profil.sozlamaOzgartir("snap", +e.target.value)}
                  className="h-1.5 w-full cursor-pointer rounded-full bg-line accent-[#0f4c5c]"
                />
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3">
                <div>
                  <div className="text-[12px] font-semibold text-ink">3D avtomatik aylanish</div>
                  <div className="text-[10.5px] text-faint">Manequin o'z-o'zidan aylanadi</div>
                </div>
                <Toggle
                  checked={profil.sozlamalar.avtoAylanish}
                  onChange={() => profil.sozlamaOzgartir("avtoAylanish", !profil.sozlamalar.avtoAylanish)}
                />
              </div>
            </div>
          </Card>

          <Card title="Interfeys">
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">Til</label>
                <Segmented
                  options={[{ value: "uz", label: "O'zbek" }, { value: "en", label: "English" }]}
                  value={profil.sozlamalar.til}
                  onChange={(v) => {
                    profil.sozlamaOzgartir("til", v);
                    if (v === "en") ui.toast("English", "Tarjima keyingi versiyada", "info");
                  }}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">Mavzu</label>
                <Segmented
                  options={[{ value: "yoriq", label: "Yorug'" }, { value: "qorong'i", label: "Qorong'i" }]}
                  value={profil.sozlamalar.mavzu}
                  onChange={(v) => {
                    profil.sozlamaOzgartir("mavzu", v);
                    if (v === "qorong'i") ui.toast("Qorong'i mavzu", "Keyingi versiyada", "info");
                  }}
                />
              </div>

              <div className="border-t border-line pt-3">
                <Btn variant="ghost" size="sm" className="w-full" onClick={profil.sozlamalarniQayta}>
                  <Icon name="refresh" className="h-3.5 w-3.5" />
                  Sozlamalarni qayta tiklash
                </Btn>
              </div>
            </div>
          </Card>

          <Card title="Demo loyiha yaratish" className="lg:col-span-2">
            <p className="text-[12px] leading-relaxed text-mute">
              Backend hali ulanmagan. Loyihalar sonini sinash uchun demo loyiha qo'shishingiz mumkin —
              bu ma'lumot brauzerda saqlanadi.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(Object.keys(GARMENTS) as GarmentType[]).map((g) => (
                <Btn
                  key={g}
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    const natija = await calculate({
                      garmentType: g,
                      sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
                      pieceCount: GARMENTS[g].pieces.length,
                      complexity: 0.4,
                    });
                    /* Namuna loyiha — bo'sh sahna, ochilganda standart
                       lekalo bo'laklari bilan to'ldiriladi */
                    const loyiha = loyihaYangiSaqlash({
                      nom: `${GARMENTS[g].labelUz} · demo`,
                      muallif: joriyMuallif,
                      muallifAvatar: profil.avatarRang,
                      sahna: {
                        pieces: [],
                        strokes: [],
                        sizes: { XS: 0, S: 40, M: 80, L: 90, XL: 50, XXL: 20 },
                        garmentType: g,
                        fabricColorHex: "#ece8df",
                        fabricColorName: "Raw Cotton",
                      },
                      ommaviy: true,
                    });
                    ui.toast("Loyiha saqlandi", `${loyiha.nom} · ${natija.units} dona`, "ok");
                  }}
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  {GARMENTS[g].labelUz}
                </Btn>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── Kichik maydon komponenti ─────────────────── */

function Maydon({
  label, value, onChange, type = "text",
}: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-mute">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-lg border border-line bg-white px-3 text-[12.5px] font-medium text-ink outline-none smooth focus:border-ink"
      />
    </div>
  );
}
