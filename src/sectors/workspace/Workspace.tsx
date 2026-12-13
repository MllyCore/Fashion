/**
 * ATELIER.OS — Workspace: pechat va tikuv sexi.
 * Partiyalar Yangi → Pechatda → Tikuvda bosqichlaridan o'tadi,
 * tikuv yakunlangach QC navbatiga yuboriladi.
 */

import { useState } from "react";
import { Badge, Btn, Card, Icon, INPUT, Search, Stat } from "../../components/ui";
import { DesignInbox, PlotterQueue } from "./DesignInbox";
import { canWrite, stageInfo, useFactoryStore, type Batch, type Stage } from "../../store/useFactoryStore";
import { matchesBatch } from "../../utils/batch";
import { fmtAge, fmtNum } from "../../utils/format";

const BOARD: Stage[] = ["yangi", "pechat", "tikuv"];

const MOVE_LABEL: Record<Stage, string> = {
  yangi: "Pechatga yuborish",
  pechat: "Tikuvga yuborish",
  tikuv: "Tikuvni yakunlash → QC",
  qc: "Tayyor",
};

const DOT: Record<Stage, string> = {
  yangi: "bg-slate-400",
  pechat: "bg-amber-500",
  tikuv: "bg-sky-500",
  qc: "bg-emerald-500",
};

const SWATCHES: [string, string][] = [
  ["Oq", "#f1f5f9"],
  ["To'q dengiz", "#0f4c5c"],
  ["Amber", "#d97706"],
  ["Kulrang", "#94a3b8"],
  ["Qora", "#111827"],
];

function BatchTile({ b, can, busy }: { b: Batch; can: boolean; busy: boolean }) {
  const advance = useFactoryStore((s) => s.advance);
  const moveBack = useFactoryStore((s) => s.moveBack);
  const finishSewing = useFactoryStore((s) => s.finishSewing);

  const next: Stage | null = b.stage === "yangi" ? "pechat" : b.stage === "pechat" ? "tikuv" : null;
  const prev: Stage | null = b.stage === "pechat" ? "yangi" : b.stage === "tikuv" ? "pechat" : null;
  const locked = !can || busy;
  const lockTitle = can ? undefined : "Ruxsat yo'q";

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="idx text-[12px] font-bold text-slate-950">{b.code}</span>
        <span className="idx text-[10px] text-slate-400">{fmtAge(b.createdAt)}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: b.colorHex }} />
        <span className="truncate text-[13px] font-semibold text-slate-800">{b.model}</span>
      </div>
      <div className="idx mt-2 text-[10px] text-slate-500">
        {fmtNum(b.qty)} birlik · {b.color}
      </div>
      <div className="idx mt-1 text-[10px] text-slate-400">
        {Object.entries(b.sizes)
          .filter(([, v]) => v > 0)
          .map(([k, v]) => `${k} ${v}`)
          .join(" · ")}
      </div>
      {b.readyForQC ? (
        <div className="mt-3">
          <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">QC navbatida</Badge>
        </div>
      ) : (
        <div className="mt-3 flex gap-2">
          <Btn
            variant={next ? "primary" : "gold"}
            onClick={() => (next ? advance(b.id) : finishSewing(b.id))}
            disabled={locked}
            title={lockTitle}
            className="flex-1"
          >
            {MOVE_LABEL[b.stage]}
          </Btn>
          {prev && (
            <button
              type="button"
              onClick={() => moveBack(b.id)}
              disabled={locked}
              title={lockTitle ?? "Bir bosqich orqaga"}
              aria-label="Bir bosqich orqaga"
              className="flex min-h-[48px] shrink-0 items-center justify-center rounded-[16px] border border-slate-200/50 bg-slate-100 px-4 text-[15px] font-bold text-slate-600 transition-pro hover:bg-slate-200 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-30"
            >
              ←
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Workspace() {
  const batches = useFactoryStore((s) => s.batches);
  const user = useFactoryStore((s) => s.user);
  const busy = useFactoryStore((s) => s.busy);
  const createBatch = useFactoryStore((s) => s.createBatch);
  const [model, setModel] = useState("");
  const [qty, setQty] = useState("240");
  const [swatch, setSwatch] = useState(0);
  const [q, setQ] = useState("");

  const can = canWrite(user, "workshop");
  const inShop = batches.filter((b) => b.stage !== "qc");
  const visible = inShop.filter((b) => matchesBatch(b, q));
  const units = (pick: (b: Batch) => boolean) => batches.filter(pick).reduce((a, b) => a + b.qty, 0);
  const waiting = batches.filter((b) => b.readyForQC).length;

  const create = () => {
    const n = Math.max(1, Math.min(100000, Math.round(Number(qty) || 0)));
    const [color, colorHex] = SWATCHES[swatch];
    createBatch({ model: model.trim() || "Yangi model", color, colorHex, qty: n });
    setModel("");
  };

  return (
    <div className="animate-fade-in space-y-5">
      <DesignInbox />
      <PlotterQueue />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Yangi" value={fmtNum(units((b) => b.stage === "yangi"))} unit="birlik" />
        <Stat label="Pechatda" value={fmtNum(units((b) => b.stage === "pechat"))} unit="birlik" tone="gold" />
        <Stat label="Tikuvda" value={fmtNum(units((b) => b.stage === "tikuv" && !b.readyForQC))} unit="birlik" />
        <Stat label="QC navbatida" value={waiting} unit="partiya" tone="ok" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Search value={q} onChange={setQ} placeholder="Partiya, model yoki rang bo'yicha qidirish" />
        <span className="idx text-[10px] text-slate-400">
          {visible.length} / {inShop.length} partiya
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {BOARD.map((stage, i) => {
          const list = visible.filter((b) => b.stage === stage);
          const info = stageInfo(stage);
          return (
            <Card key={stage} idx={`0${i + 1}`} title={info.label} pad="p-5" right={<Badge>{list.length} partiya</Badge>}>
              <div className="mb-3 flex items-center gap-2 text-[11px] text-slate-400">
                <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[stage]}`} />
                {info.hint}
              </div>
              {list.length ? (
                <div className="space-y-3">
                  {list.map((b) => (
                    <BatchTile key={b.id} b={b} can={can} busy={busy !== null} />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
                  <Icon name="box" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
                  {q.trim() ? "Qidiruv bo'yicha partiya topilmadi" : "Bu bosqichda partiya yo'q"}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {can && (
        <Card idx="+" title="Yangi partiya" pad="p-5" right={<span className="idx text-[10px] text-slate-400">YANGI → PECHAT</span>}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <label className="md:col-span-5">
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Model</span>
              <input className={INPUT} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Masalan: Oq ko'ylak Oxford" />
            </label>
            <label className="md:col-span-2">
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Birlik</span>
              <input className={INPUT} type="number" min={1} max={100000} value={qty} onChange={(e) => setQty(e.target.value)} />
            </label>
            <div className="md:col-span-3">
              <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Rang</span>
              <div className="flex h-11 items-center gap-2">
                {SWATCHES.map(([name, hex], i) => (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    aria-label={name}
                    aria-pressed={i === swatch}
                    onClick={() => setSwatch(i)}
                    className={`h-8 w-8 rounded-full border transition-pro ${
                      i === swatch ? "border-slate-950 ring-2 ring-slate-950/20" : "border-slate-300"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <Btn variant="primary" onClick={create} disabled={busy !== null} className="w-full">
                Qo'shish
              </Btn>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
