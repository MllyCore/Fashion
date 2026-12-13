import { STAGES, useAppStore, stageCount } from "../store/useAppStore";

/**
 * “Yuk varaqasi” — butun kenglikdagi jonli konveyer lenti.
 * Navigatsiya emas, fabrikoning o‘zi: har bir bosqichdagi partiyalar soni,
 * oltin signal lenta bo‘yicha yuradi.
 */
export function TravelerRail() {
  const batches = useAppStore((s) => s.batches);
  const setSector = useAppStore((s) => s.setSector);
  const total = batches.length || 1;

  return (
    <div className="relative overflow-hidden border-y border-ink-9 bg-ink text-white">
      <div className="runner pointer-events-none absolute inset-x-0 top-0 h-[2px] w-1/4 bg-gradient-to-r from-transparent via-gold-2 to-transparent opacity-90" />
      <div className="mx-auto flex max-w-[1440px] items-stretch overflow-x-auto px-4 md:px-8">
        <div className="flex shrink-0 flex-col justify-center py-3 pr-6">
          <div className="flex items-center gap-2">
            <span className="led h-1.5 w-1.5 rounded-full bg-gold-2" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/70">Yuk varaqasi</span>
          </div>
          <div className="idx mt-1 text-[10px] text-white/40">PARTIYALAR · JONLI</div>
        </div>

        {STAGES.map((st, i) => {
          const n = stageCount(batches, st.key);
          const pct = Math.round((n / total) * 100);
          return (
            <button
              key={st.key}
              onClick={() => setSector(st.key === "qc" ? 3 : 2)}
              title={`${st.hint} — bosib oching`}
              className="group relative min-w-[152px] flex-1 border-l border-white/10 px-4 py-3 text-left transition-colors duration-150 hover:bg-ink-9"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/55 group-hover:text-white/80">
                  {st.label}
                </span>
                <span className="idx text-[22px] font-semibold leading-none text-gold-2 tnum">{String(n).padStart(2, "0")}</span>
              </div>
              <div className="mt-2 h-[3px] w-full overflow-hidden bg-white/12">
                <div
                  className="h-full bg-gold transition-[width] duration-500 ease-out"
                  style={{ width: `${Math.max(8, pct)}%` }}
                />
              </div>
              <div className="idx mt-1.5 text-[10px] text-white/35 tnum">{i === 3 ? "nazoratda" : "partiya"}</div>
            </button>
          );
        })}

        <div className="hidden shrink-0 flex-col justify-center border-l border-white/10 py-3 pl-6 lg:flex">
          <div className="text-[10px] uppercase tracking-[0.16em] text-white/45">Smena</div>
          <div className="idx mt-1 text-[13px] font-medium text-white tnum">08:00 — 20:00</div>
        </div>
      </div>
    </div>
  );
}
