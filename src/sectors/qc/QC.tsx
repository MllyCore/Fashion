/**
 * ATELIER.OS — QC: sifat nazorati.
 * Tikuvdan chiqqan partiyalar tekshiriladi, brak hisobga olinadi,
 * tasdiqlangan partiya omborga o'tadi.
 */

import { useState } from "react";
import { Badge, Btn, Card, Icon, INPUT, Search, Stat } from "../../components/ui";
import { canWrite, useFactoryStore, type Batch } from "../../store/useFactoryStore";
import { matchesBatch } from "../../utils/batch";
import { fmtAge, fmtNum } from "../../utils/format";

const DEFECT_TYPES = ["Chok nuqsoni", "Print xatosi", "Mato teshigi", "O'lcham xatosi", "Dog'"];

function InspectCard({ b, can, busy }: { b: Batch; can: boolean; busy: boolean }) {
  const addDefect = useFactoryStore((s) => s.addDefect);
  const removeDefect = useFactoryStore((s) => s.removeDefect);
  const approve = useFactoryStore((s) => s.approve);
  const returnToSewing = useFactoryStore((s) => s.returnToSewing);
  const [type, setType] = useState(DEFECT_TYPES[0]);
  const [qty, setQty] = useState("1");

  const brak = b.defects.reduce((a, d) => a + d.qty, 0);
  const rate = b.qty ? (brak / b.qty) * 100 : 0;
  const locked = !can || busy;
  const lockTitle = can ? undefined : "Ruxsat yo'q";

  const submitDefect = () => {
    const n = Math.max(1, Math.min(b.qty, Math.round(Number(qty) || 0)));
    addDefect(b.id, type, n);
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="idx text-[12px] font-bold text-slate-950">{b.code}</span>
            <Badge className="bg-amber-50 text-amber-700 ring-amber-200">Navbatda</Badge>
            {rate > 5 && <Badge className="bg-rose-50 text-rose-700 ring-rose-200">Brak {rate.toFixed(1)}%</Badge>}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: b.colorHex }} />
            <span className="truncate text-[15px] font-bold text-slate-900">{b.model}</span>
          </div>
          <div className="idx mt-1 text-[11px] text-slate-500">
            {fmtNum(b.qty)} birlik · {b.color} · {fmtAge(b.createdAt)}
          </div>
          <div className="idx mt-1 text-[10px] text-slate-400">
            {Object.entries(b.sizes)
              .filter(([, v]) => v > 0)
              .map(([k, v]) => `${k} ${v}`)
              .join(" · ")}
          </div>
          {b.defects.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {b.defects.map((d) => (
                <span
                  key={d.id}
                  className="idx inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700"
                >
                  {d.type} × {d.qty}
                  {can && (
                    <button
                      type="button"
                      onClick={() => removeDefect(b.id, d.id)}
                      disabled={busy}
                      aria-label={`${d.type} brakini o'chirish`}
                      title="O'chirish"
                      className="text-[13px] leading-none text-rose-400 hover:text-rose-700 disabled:opacity-30"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
          <Btn variant="ok" onClick={() => approve(b.id)} disabled={locked} title={lockTitle}>
            Tasdiqlash → Ombor
          </Btn>
          <Btn variant="secondary" onClick={() => returnToSewing(b.id)} disabled={locked} title={lockTitle}>
            Tikuvga qaytarish
          </Btn>
        </div>
      </div>

      {can && (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-4 sm:grid-cols-12">
          <select className={`${INPUT} sm:col-span-5`} value={type} onChange={(e) => setType(e.target.value)} aria-label="Brak turi" disabled={busy}>
            {DEFECT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            className={`${INPUT} sm:col-span-3`}
            type="number"
            min={1}
            max={b.qty}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label="Brak miqdori"
            disabled={busy}
          />
          <Btn variant="secondary" onClick={submitDefect} disabled={busy} className="sm:col-span-4">
            Brak qo'shish
          </Btn>
        </div>
      )}
    </div>
  );
}

export function QC() {
  const batches = useFactoryStore((s) => s.batches);
  const user = useFactoryStore((s) => s.user);
  const busy = useFactoryStore((s) => s.busy);
  const [q, setQ] = useState("");

  const can = canWrite(user, "qc");
  const queue = batches.filter((b) => b.readyForQC);
  const passed = batches.filter((b) => b.stage === "qc");
  const visibleQueue = queue.filter((b) => matchesBatch(b, q));
  const visiblePassed = passed.filter((b) => matchesBatch(b, q));
  const totalBrak = batches.reduce((a, b) => a + b.defects.reduce((x, d) => x + d.qty, 0), 0);
  const totalQty = batches.reduce((a, b) => a + b.qty, 0);
  const rate = totalQty ? (totalBrak / totalQty) * 100 : 0;

  return (
    <div className="animate-fade-in space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Navbatda" value={queue.length} unit="partiya" tone="gold" />
        <Stat label="Tekshirilgan" value={passed.length} unit="partiya" tone="ok" />
        <Stat label="Brak" value={fmtNum(totalBrak)} unit="birlik" />
        <Stat label="Brak darajasi" value={rate.toFixed(1)} unit="%" tone={rate > 5 ? "gold" : "ok"} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Search value={q} onChange={setQ} placeholder="Partiya, model yoki rang bo'yicha qidirish" />
        <span className="idx text-[10px] text-slate-400">
          {visibleQueue.length} navbatda · {visiblePassed.length} tarixda
        </span>
      </div>

      <Card idx="01" title="Tekshiruv navbati" pad="p-5" right={<Badge>{visibleQueue.length} partiya</Badge>}>
        {visibleQueue.length ? (
          <div className="space-y-3">
            {visibleQueue.map((b) => (
              <InspectCard key={b.id} b={b} can={can} busy={busy !== null} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
            <Icon name="check" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
            {q.trim() ? "Qidiruv bo'yicha partiya topilmadi" : "Navbat bo'sh — barcha partiyalar tekshirilgan"}
          </div>
        )}
      </Card>

      <Card idx="02" title="Tekshiruv tarixi" pad="p-5" right={<Badge>{visiblePassed.length} partiya</Badge>}>
        {visiblePassed.length ? (
          <div className="divide-y divide-slate-100">
            <div className="hidden grid-cols-12 gap-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 md:grid">
              <span className="col-span-2">Partiya</span>
              <span className="col-span-4">Model</span>
              <span className="col-span-2 text-right">Birlik</span>
              <span className="col-span-2 text-right">Brak</span>
              <span className="col-span-2 text-right">Brak %</span>
            </div>
            {visiblePassed.map((b) => {
              const brak = b.defects.reduce((a, d) => a + d.qty, 0);
              const r = b.qty ? (brak / b.qty) * 100 : 0;
              return (
                <div key={b.id} className="grid grid-cols-2 gap-1 py-3 text-[12px] md:grid-cols-12 md:gap-3">
                  <span className="idx font-bold text-slate-950 md:col-span-2">{b.code}</span>
                  <span className="truncate text-slate-700 md:col-span-4">{b.model}</span>
                  <span className="idx text-right text-slate-600 md:col-span-2">{fmtNum(b.qty)}</span>
                  <span className="idx text-right text-slate-600 md:col-span-2">{fmtNum(brak)}</span>
                  <span className={`idx text-right font-semibold md:col-span-2 ${r > 5 ? "text-rose-600" : "text-emerald-600"}`}>
                    {r.toFixed(1)}%
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
            <Icon name="box" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
            {q.trim() ? "Qidiruv bo'yicha partiya topilmadi" : "Hali tasdiqlangan partiya yo'q"}
          </div>
        )}
      </Card>
    </div>
  );
}
