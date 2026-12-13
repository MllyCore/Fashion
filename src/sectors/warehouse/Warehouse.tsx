/**
 * ATELIER.OS — Warehouse: tayyor mahsulot va jo'natish.
 * QC dan o'tgan partiyalar omborda turadi, birliklar mijozga jo'natiladi.
 */

import { useState } from "react";
import { Badge, Btn, Card, Icon, INPUT, Search, Stat } from "../../components/ui";
import { canWrite, useFactoryStore, type Batch, type Shipment } from "../../store/useFactoryStore";
import { matchesBatch } from "../../utils/batch";
import { fmtAge, fmtNum } from "../../utils/format";

const defectTotal = (b: Batch) => b.defects.reduce((a, d) => a + d.qty, 0);
const goodOf = (b: Batch) => Math.max(0, b.qty - defectTotal(b) - b.exported);

function StockRow({ b, can, busy }: { b: Batch; can: boolean; busy: boolean }) {
  const ship = useFactoryStore((s) => s.ship);
  const [qty, setQty] = useState("50");

  const brak = defectTotal(b);
  const left = goodOf(b);
  const total = left + b.exported;
  const pct = total ? Math.round((b.exported / total) * 100) : 0;
  const locked = !can || busy || left === 0;
  const lockTitle = !can ? "Ruxsat yo'q" : undefined;

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        <div className="min-w-0 lg:col-span-4">
          <div className="flex items-center gap-2">
            <span className="idx text-[12px] font-bold text-slate-950">{b.code}</span>
            <span className="idx text-[10px] text-slate-400">{fmtAge(b.createdAt)}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: b.colorHex }} />
            <span className="truncate text-[14px] font-bold text-slate-900">{b.model}</span>
          </div>
          <div className="idx mt-1 text-[11px] text-slate-500">
            {fmtNum(b.qty)} birlik · {b.color}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 lg:col-span-4">
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">Qoldiq</div>
            <div className="idx text-[18px] font-semibold text-slate-950 tnum">{fmtNum(left)}</div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">Jo'natilgan</div>
            <div className="idx text-[18px] font-semibold text-emerald-600 tnum">{fmtNum(b.exported)}</div>
          </div>
          <div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">Brak</div>
            <div className="idx text-[18px] font-semibold text-rose-600 tnum">{fmtNum(brak)}</div>
          </div>
        </div>

        <div className="lg:col-span-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
          <div className="idx mt-1 text-[10px] text-slate-400">{pct}% jo'natilgan</div>
        </div>
      </div>

      {can && (
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-4 sm:grid-cols-12">
          <input
            className={`${INPUT} sm:col-span-5`}
            type="number"
            min={1}
            max={left}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-label="Jo'natish miqdori"
            disabled={locked}
          />
          <Btn variant="primary" onClick={() => ship(b.id, Number(qty))} disabled={locked} title={lockTitle} className="sm:col-span-4">
            Jo'natish
          </Btn>
          <Btn variant="secondary" onClick={() => ship(b.id, left)} disabled={locked} title={lockTitle} className="sm:col-span-3">
            Hammasi
          </Btn>
        </div>
      )}
    </div>
  );
}

function ShipmentRow({ sh, can, busy }: { sh: Shipment; can: boolean; busy: boolean }) {
  const undoShipment = useFactoryStore((s) => s.undoShipment);
  return (
    <div className="flex items-center justify-between gap-3 py-3 text-[12px]">
      <div className="min-w-0">
        <span className="idx font-bold text-slate-950">{sh.code}</span>
        <span className="ml-2 truncate text-slate-600">{sh.model}</span>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <span className="idx hidden text-slate-400 sm:inline">{fmtAge(sh.at)} oldin</span>
        <span className="idx w-16 text-right font-semibold text-emerald-600">{fmtNum(sh.qty)}</span>
        {can && (
          <button
            type="button"
            onClick={() => undoShipment(sh.id)}
            disabled={busy}
            className="text-[11px] font-semibold text-slate-400 transition-pro hover:text-rose-600 disabled:opacity-30"
          >
            Bekor qilish
          </button>
        )}
      </div>
    </div>
  );
}

export function Warehouse() {
  const batches = useFactoryStore((s) => s.batches);
  const shipments = useFactoryStore((s) => s.shipments);
  const user = useFactoryStore((s) => s.user);
  const busy = useFactoryStore((s) => s.busy);
  const [q, setQ] = useState("");

  const can = canWrite(user, "warehouse");
  const ready = batches.filter((b) => b.stage === "qc");
  const visibleReady = ready.filter((b) => matchesBatch(b, q));
  const visibleShipments = shipments.filter((s) => matchesBatch(s, q));
  const stock = ready.reduce((a, b) => a + goodOf(b), 0);
  const shipped = ready.reduce((a, b) => a + b.exported, 0);
  const brak = ready.reduce((a, b) => a + defectTotal(b), 0);

  return (
    <div className="animate-fade-in space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Tayyor qoldiq" value={fmtNum(stock)} unit="birlik" />
        <Stat label="Jo'natilgan" value={fmtNum(shipped)} unit="birlik" tone="ok" />
        <Stat label="Ombordagi partiya" value={ready.length} unit="partiya" />
        <Stat label="Brak" value={fmtNum(brak)} unit="birlik" tone="muted" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Search value={q} onChange={setQ} placeholder="Partiya, model yoki rang bo'yicha qidirish" />
        <span className="idx text-[10px] text-slate-400">
          {visibleReady.length} / {ready.length} partiya
        </span>
      </div>

      <Card idx="01" title="Tayyor mahsulot" pad="p-5" right={<Badge>{visibleReady.length} partiya</Badge>}>
        {visibleReady.length ? (
          <div className="space-y-3">
            {visibleReady.map((b) => (
              <StockRow key={b.id} b={b} can={can} busy={busy !== null} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
            <Icon name="box" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
            {q.trim() ? "Qidiruv bo'yicha partiya topilmadi" : "Omborda tayyor partiya yo'q — QC dan tasdiqlangan partiyalar shu yerda ko'rinadi"}
          </div>
        )}
      </Card>

      <Card idx="02" title="Jo'natmalar tarixi" pad="p-5" right={<Badge>{visibleShipments.length} ta</Badge>}>
        {visibleShipments.length ? (
          <div className="divide-y divide-slate-100">
            {visibleShipments.map((sh) => (
              <ShipmentRow key={sh.id} sh={sh} can={can} busy={busy !== null} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
            <Icon name="download" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
            {q.trim() ? "Qidiruv bo'yicha jo'natma topilmadi" : "Hali jo'natma yo'q"}
          </div>
        )}
      </Card>
    </div>
  );
}
