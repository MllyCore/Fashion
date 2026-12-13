import { useEffect, useState, type ComponentType, type FormEvent } from "react";
import { Badge, Icon, INPUT, Logo, Toasts } from "./components/ui";
import { Login } from "./components/Login";
import { Users } from "./sectors/admin/Users";
import { QC } from "./sectors/qc/QC";
import { Warehouse } from "./sectors/warehouse/Warehouse";
import { Workspace } from "./sectors/workspace/Workspace";
import { ROLE_LABEL, useFactoryStore, type Batch } from "./store/useFactoryStore";
import { fmtNum } from "./utils/format";

import studioImg from "./assets/studio-table.jpg";
import factoryImg from "./assets/factory-floor.jpg";
import warehouseImg from "./assets/warehouse.jpg";

/* Studio va Academy yopiq: ularning kodi repo'da saqlangan, lekin bu sahifaga ulanmagan.
   Qayta ochish uchun src/sectors/studio va src/sectors/edtech komponentlarini VIEWS ga qo'shing. */

const SECTORS = [
  {
    key: "workspace",
    idx: "01",
    tab: "Workspace",
    title: "Workspace — pechat va tikuv sexi",
    sub: "Yangi partiyalar pechat va tikuv bosqichlaridan o'tadi. Har bir partiya navbat bilan keyingi bosqichga o'tkaziladi, tikuv yakunlangach sifat nazoratiga yuboriladi.",
    meta: "FACTORY OPS · WIP · STAGE TRACKING",
    api: "POST /api/batches · POST /api/batches/:id/advance",
    img: factoryImg,
  },
  {
    key: "qc",
    idx: "02",
    tab: "QC",
    title: "QC — sifat nazorati",
    sub: "Tikuvdan chiqqan partiyalar tekshiriladi: brak aniqlanadi va hisobga olinadi, so'ng partiya omborga tasdiqlanadi.",
    meta: "FACTORY OPS · DEFECTS · APPROVAL",
    api: "POST /api/batches/:id/defects · POST /api/batches/:id/approve",
    img: studioImg,
  },
  {
    key: "warehouse",
    idx: "03",
    tab: "Warehouse",
    title: "Warehouse — tayyor mahsulot va jo'natish",
    sub: "QC dan o'tgan partiyalar omborda saqlanadi. Tayyor birliklar mijozga jo'natiladi, qoldiq va brak real vaqtda ko'rinadi.",
    meta: "FACTORY OPS · STOCK · EXPORT",
    api: "POST /api/batches/:id/shipments",
    img: warehouseImg,
  },
] as const;

const ADMIN_SECTOR = {
  key: "users",
  idx: "04",
  tab: "Users",
  title: "Users — hisoblar va amallar jurnali",
  sub: "Har bir foydalanuvchi faqat o'z bo'limida ishlay oladi. Bu yerda hisoblar ochiladi, rollar belgilanadi va barcha amallar jurnali ko'rinadi.",
  meta: "ADMIN · ACCOUNTS · AUDIT LOG",
  api: "GET /api/users · GET /api/audit",
  img: studioImg,
};

const VIEWS: Record<string, ComponentType> = { workspace: Workspace, qc: QC, warehouse: Warehouse, users: Users };

const goodOf = (b: Batch) => Math.max(0, b.qty - b.defects.reduce((a, d) => a + d.qty, 0) - b.exported);

const LINK = "text-[11px] font-semibold text-slate-400 transition-pro hover:text-slate-700";

function ChangePassword() {
  const changePassword = useFactoryStore((s) => s.changePassword);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await changePassword(current, next);
    setBusy(false);
    if (ok) {
      setOpen(false);
      setCurrent("");
      setNext("");
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={LINK}>
        Parolni o'zgartirish
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input
        className={`${INPUT} h-9 w-44`}
        type="password"
        value={current}
        onChange={(e) => setCurrent(e.target.value)}
        placeholder="Joriy parol"
        autoComplete="current-password"
        required
      />
      <input
        className={`${INPUT} h-9 w-52`}
        type="password"
        value={next}
        onChange={(e) => setNext(e.target.value)}
        placeholder="Yangi parol (12+ belgi)"
        minLength={12}
        autoComplete="new-password"
        required
      />
      <button type="submit" disabled={busy} className="h-9 rounded-xl bg-slate-950 px-4 text-[11px] font-bold text-white disabled:opacity-50">
        Saqlash
      </button>
      <button type="button" onClick={() => setOpen(false)} className={LINK}>
        Bekor
      </button>
    </form>
  );
}

/* Demo ma'lumotlarni o'chirish: ikki marta bosish bilan tasdiqlanadi */
function ClearDemo() {
  const clearDemo = useFactoryStore((s) => s.clearDemo);
  const busy = useFactoryStore((s) => s.busy);
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        if (armed) {
          clearDemo();
          setArmed(false);
        } else {
          setArmed(true);
          setTimeout(() => setArmed(false), 3000);
        }
      }}
      disabled={busy !== null}
      className={`text-[11px] font-semibold transition-pro disabled:opacity-30 ${armed ? "text-rose-600" : "text-slate-400 hover:text-slate-700"}`}
    >
      {armed ? "Tasdiqlash uchun yana bosing" : "Demo ma'lumotlarni o'chirish"}
    </button>
  );
}

export default function App() {
  const user = useFactoryStore((s) => s.user);
  const ready = useFactoryStore((s) => s.ready);
  const loading = useFactoryStore((s) => s.loading);
  const batches = useFactoryStore((s) => s.batches);
  const bootstrap = useFactoryStore((s) => s.bootstrap);
  const logout = useFactoryStore((s) => s.logout);
  const [tab, setTab] = useState("workspace");

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-paper text-[12px] font-bold uppercase tracking-[0.2em] text-slate-400">Yuklanmoqda…</div>;
  }
  if (!user) {
    return (
      <>
        <Login />
        <Toasts />
      </>
    );
  }

  const sectors = user.role === "admin" ? [...SECTORS, ADMIN_SECTOR] : SECTORS;
  const s = sectors.find((x) => x.key === tab) ?? sectors[0];
  const View = VIEWS[s.key];
  const stock = batches.reduce((a, b) => (b.stage === "qc" ? a + goodOf(b) : a), 0);
  const tabCount: Record<string, number> = {
    workspace: batches.filter((b) => b.stage !== "qc").length,
    qc: batches.filter((b) => b.readyForQC).length,
    warehouse: batches.filter((b) => b.stage === "qc").length,
  };

  return (
    <div className="min-h-screen bg-paper">
      {/* top bar */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-200/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-3 md:flex-row md:items-center md:gap-10 md:px-8">

          <div className="flex shrink-0 items-center gap-4">
            <div className="relative">
              <Logo size={36} />
              <div className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" />
            </div>
            <div className="leading-tight">
              <div className="text-[18px] font-black tracking-tighter text-slate-900">
                ATELIER<span className="text-amber-600">.</span>OS
              </div>
              <div className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400">
                Factory Ops
              </div>
            </div>
          </div>

          <nav className="flex flex-1 items-center gap-1.5 overflow-x-auto" aria-label="Sektorlar">
            {sectors.map((sec) => {
              const on = sec.key === s.key;
              return (
                <button
                  key={sec.key}
                  onClick={() => setTab(sec.key)}
                  className={`group relative flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-4 text-[13.5px] font-bold transition-all duration-300 ${
                    on
                      ? "bg-slate-900 text-white shadow-lg shadow-slate-900/20"
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className={`idx text-[11px] ${on ? "text-amber-400" : "text-slate-300 transition-colors group-hover:text-slate-400"}`}>
                    {sec.idx}
                  </span>
                  {sec.tab}
                  {tabCount[sec.key] > 0 && (
                    <span className={`idx rounded-full px-1.5 py-0.5 text-[10px] ${on ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`}>
                      {tabCount[sec.key]}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-5">
            <div className="hidden flex-col items-end sm:flex">
              <div className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400">Tayyor qoldiq</div>
              <div className="idx mt-0.5 text-[13px] font-extrabold tnum text-slate-700">{fmtNum(stock)} birlik</div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
              <Icon name="users" className="h-4 w-4 text-amber-500" />
              <div className="leading-tight">
                <div className="text-[12px] font-bold text-slate-900">{user.username}</div>
                <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">{ROLE_LABEL[user.role]}</div>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="ml-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-500 transition-pro hover:bg-slate-100 hover:text-rose-600"
              >
                Chiqish
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* dynamic secondary nav/ribbon */}
      <div className="border-b border-slate-200/50 bg-slate-50 px-4 py-2">
         <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 md:px-8">
            <div className="flex items-center gap-2.5">
               <Badge className="bg-amber-100 text-amber-700 ring-amber-200">Factory Ops</Badge>
               <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Active Workspace</span>
               <Icon name="arrow" className="h-3 w-3 text-slate-300 rotate-90" />
               <span className="text-[12px] font-bold text-slate-700">{s.tab}</span>
            </div>
            <div className="hidden items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-tighter sm:flex">
               <span className="flex items-center gap-1.5"><span className="h-1 w-1 rounded-full bg-emerald-500" /> Serverga ulangan</span>
            </div>
         </div>
      </div>


      <main className="mx-auto max-w-[1440px] px-4 pb-20 pt-6 md:px-8">
        {/* hero */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
          <img
            src={s.img}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-slate-950/40" />
          <div className="relative flex flex-col gap-5 px-5 py-6 md:flex-row md:items-end md:justify-between md:px-8 md:py-9">
            <div className="max-w-4xl">
              <div className="idx flex flex-wrap items-center gap-3 text-[11px] tracking-[0.3em] text-amber-400">
                SEKTOR {s.idx}
                <span className="h-px w-10 bg-amber-400/50" />
                <span className="text-white/45">{s.meta}</span>
              </div>
              <h1 className="mt-3 text-[26px] font-extrabold leading-[1.05] tracking-tight text-white md:text-[40px]">
                {s.title}
              </h1>
              <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-white/70 md:text-sm">{s.sub}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="idx rounded-sm border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-white/65">
                  {s.api}
                </span>
              </div>
            </div>
            <div className="hidden shrink-0 text-right lg:block">
              <div className="idx text-[11px] leading-relaxed text-white/45">
                <div>BOSQICHLAR</div>
                <div className="text-white/70">Yangi → Pechat → Tikuv → QC → Ombor</div>
                <div className="mt-2">HOZIRGI BO'LIM</div>
                <div className="text-white/70">{s.idx} · {s.tab}</div>
              </div>
            </div>
          </div>
        </div>

        {/* main sectors */}
        <div className="mt-5">
          {loading && batches.length === 0 ? (
            <div className="rounded-[24px] border border-[#f1f5f9] bg-white px-4 py-16 text-center text-[12px] font-bold uppercase tracking-[0.2em] text-slate-400 shadow-card">
              Yuklanmoqda…
            </div>
          ) : (
            <View />
          )}
        </div>
      </main>

      <footer className="border-t border-slate-200/60 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-8">
          <div className="flex flex-col gap-2 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <span>ATELIER.OS · Factory Ops: Workspace + QC + Warehouse</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="idx hidden md:inline">YANGI → PECHAT → TIKUV → QC → OMBOR</span>
              {user.role === "admin" && <ClearDemo />}
              <ChangePassword />
            </div>
          </div>
        </div>
      </footer>

      <Toasts />
    </div>
  );
}
