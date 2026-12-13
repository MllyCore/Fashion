/**
 * ATELIER.OS — Workspace: design jobs received from the design side, their 2D preview,
 * the readiness decision, and the plotter queue.
 */

import { Suspense, lazy, useEffect, useState } from "react";
import { Badge, Btn, Card, Icon, INPUT } from "../../components/ui";
import { factoryApi, type DesignFileKind, type DesignJob, type DesignJobState, type PlotterJobState } from "../../services/factoryApi";
import { canWrite, useFactoryStore } from "../../store/useFactoryStore";
import { fmtAge, fmtNum } from "../../utils/format";

const PdfPreview = lazy(() => import("./PdfPreview"));

const JOB_STATE: Record<DesignJobState, { label: string; cls: string }> = {
  yangi: { label: "Yangi", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  tayyor: { label: "Tayyor", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  rad: { label: "Rad etildi", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  kesishda: { label: "Kesishda", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  bajarildi: { label: "Bajarildi", cls: "bg-slate-100 text-slate-600 ring-slate-200" },
};

const PLOTTER_STATE: Record<PlotterJobState, { label: string; cls: string }> = {
  navbatda: { label: "Navbatda", cls: "bg-amber-50 text-amber-700 ring-amber-200" },
  yuborildi: { label: "Yuborildi", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  xato: { label: "Xato", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
  bekor: { label: "Bekor", cls: "bg-slate-100 text-slate-600 ring-slate-200" },
};

const FILE_KIND: Record<DesignFileKind, string> = {
  job: "Job sheet",
  preview: "Ko'rinish",
  cut: "Kesish",
  source: "Manba",
  thumbnail: "Rasm",
};

const LABEL = "text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400";
const LINK = "text-[11px] font-semibold text-slate-500 transition-pro hover:text-slate-900 disabled:opacity-30";

const fileSize = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const sizesText = (sizes: Record<string, number>) =>
  Object.entries(sizes)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k} ${n}`)
    .join(" · ");

function Field({ label, value, swatch }: { label: string; value: string; swatch?: string }) {
  return (
    <div className="rounded-xl border border-slate-200/70 bg-white px-3 py-2">
      <div className={LABEL}>{label}</div>
      <div className="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-slate-800">
        {swatch && <span className="h-3 w-3 shrink-0 rounded-full border border-slate-300" style={{ backgroundColor: swatch }} />}
        <span>{value}</span>
      </div>
    </div>
  );
}

function JobDetail({ job }: { job: DesignJob }) {
  const user = useFactoryStore((s) => s.user);
  const busy = useFactoryStore((s) => s.busy);
  const decide = useFactoryStore((s) => s.decideDesignJob);
  const start = useFactoryStore((s) => s.startDesignJob);
  const remove = useFactoryStore((s) => s.deleteDesignJob);
  const sendToPlotter = useFactoryStore((s) => s.sendToPlotter);
  const [note, setNote] = useState("");
  const [machine, setMachine] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setNote("");
    setConfirmDelete(false);
  }, [job.id]);

  const canDecide = canWrite(user, "workshop") || canWrite(user, "qc");
  const canProduce = canWrite(user, "workshop");
  const locked = busy !== null;

  const preview = job.files.find((f) => f.kind === "preview");
  const cutFiles = job.files.filter((f) => f.kind === "cut");
  const openForDecision = canDecide && !job.batchId && (job.state === "yangi" || job.state === "tayyor" || job.state === "rad");
  const openForPlotter = canProduce && cutFiles.length > 0 && (job.state === "tayyor" || job.state === "kesishda" || job.state === "bajarildi");

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="idx text-[13px] font-bold text-slate-950">
            {job.designCode} · v{job.version}
          </span>
          <Badge className={JOB_STATE[job.state].cls}>{JOB_STATE[job.state].label}</Badge>
        </div>
        <h4 className="mt-1 text-[16px] font-bold text-slate-900">{job.name}</h4>
        <div className="idx text-[11px] text-slate-500">
          Dizayner: {job.designer} · {fmtAge(job.createdAt)} oldin qabul qilingan
        </div>
      </div>

      {preview &&
        (preview.name.toLowerCase().endsWith(".pdf") ? (
          <Suspense
            fallback={<div className="rounded-2xl border border-slate-200/70 bg-white py-16 text-center text-[12px] text-slate-400">Ko'rish oynasi yuklanmoqda…</div>}
          >
            <PdfPreview url={factoryApi.designFileUrl(job.id, preview.id)} name={preview.name} />
          </Suspense>
        ) : (
          <div className="max-h-[70vh] overflow-auto rounded-2xl border border-slate-200/70 bg-white p-4">
            <img src={factoryApi.designFileUrl(job.id, preview.id)} alt={`${job.name} chizmasi`} className="mx-auto max-h-[62vh] w-auto" />
          </div>
        ))}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Field label="O'lchamlar" value={`${sizesText(job.sizes)} — jami ${fmtNum(Object.values(job.sizes).reduce((a, b) => a + b, 0))} dona`} />
        <Field label="Mato" value={`${job.fabric.type} · ${job.fabric.colorName} · ${job.fabric.widthCm} sm`} swatch={job.fabric.colorHex} />
        <Field label="Sarf" value={`${job.consumption.metersPerUnit} m/dona · ${job.consumption.wastePercent}% chiqindi`} />
        <Field label="Marker" value={`${job.marker.ratio} · ${job.marker.lengthMeters} m`} />
      </div>

      {job.notes && (
        <div className="rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2 text-[12px] text-slate-600">
          <span className="font-semibold">Eslatma:</span> {job.notes}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {job.files.map((file) => (
          <a
            key={file.id}
            href={factoryApi.designFileUrl(job.id, file.id)}
            download={file.name}
            className="idx inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-medium text-slate-600 transition-pro hover:border-slate-400"
          >
            <Icon name="download" className="h-3 w-3" />
            {FILE_KIND[file.kind]}: {file.name} ({fileSize(file.size)})
          </a>
        ))}
      </div>

      {user?.role === "admin" && (
        <div className="flex justify-end">
          {confirmDelete ? (
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold text-rose-600">Topshiriq va uning fayllari o'chadi.</span>
              <button type="button" onClick={() => remove(job.id)} disabled={locked} className="text-[11px] font-bold text-rose-600 hover:text-rose-700 disabled:opacity-30">
                Tasdiqlash
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={LINK}>
                Bekor
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} disabled={locked} className={`${LINK} hover:text-rose-600`}>
              Topshiriqni o'chirish
            </button>
          )}
        </div>
      )}

      {openForDecision && (
        <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
          <div className={LABEL}>Ishlab chiqarishga tayyorligi</div>
          <input
            className={`${INPUT} mt-2`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Izoh (rad etishda sabab majburiy)"
            maxLength={500}
            disabled={locked}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Btn variant="ok" onClick={() => decide(job.id, "tayyor", note)} disabled={locked}>
              Tayyor
            </Btn>
            <Btn variant="secondary" onClick={() => decide(job.id, "rad", note)} disabled={locked || !note.trim()}>
              Rad etish
            </Btn>
          </div>
          {job.decidedBy && job.decidedAt && (
            <div className="idx mt-2 text-[10px] text-slate-400">
              Oxirgi qaror: {job.decidedBy} · {fmtAge(job.decidedAt)} oldin{job.decisionNote ? ` — ${job.decisionNote}` : ""}
            </div>
          )}
        </div>
      )}

      {canProduce && job.state === "tayyor" && !job.batchId && (
        <Btn variant="primary" onClick={() => start(job.id)} disabled={locked}>
          Ishlab chiqarishga o'tkazish
        </Btn>
      )}
      {job.batchId && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[12px] font-medium text-emerald-800">
          Ishlab chiqarishga o'tkazilgan — partiya Yangi bosqichida.
        </div>
      )}

      {openForPlotter && (
        <div className="rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
          <div className={LABEL}>Plotterga yuborish</div>
          <input
            className={`${INPUT} mt-2`}
            value={machine}
            onChange={(e) => setMachine(e.target.value)}
            placeholder="Mashina nomi (ixtiyoriy)"
            maxLength={80}
            disabled={locked}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            {cutFiles.map((file) => (
              <Btn key={file.id} variant="gold" onClick={() => sendToPlotter(job.id, file.id, machine)} disabled={locked}>
                Kesish: {file.name}
              </Btn>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function DesignInbox() {
  const jobs = useFactoryStore((s) => s.designJobs);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = jobs.find((j) => j.id === selectedId) ?? jobs[0] ?? null;

  return (
    <Card idx="01" title="Dizayn topshiriqlari" pad="p-5" right={<Badge>{jobs.length} ta</Badge>}>
      {jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-10 text-center text-[12px] text-slate-400">
          <Icon name="layers" className="mx-auto mb-2 h-5 w-5 text-slate-300" />
          Hali dizayn topshiriqlari kelmagan. Dizayn tomoni fayllarni yuborganida shu yerda ko'rinadi.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {jobs.map((job) => {
              const on = job.id === selected?.id;
              return (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => setSelectedId(job.id)}
                  className={`w-full rounded-2xl border p-3 text-left transition-pro ${
                    on ? "border-slate-900 bg-white shadow-sm" : "border-slate-200/70 bg-slate-50/60 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="idx text-[12px] font-bold text-slate-950">
                      {job.designCode} · v{job.version}
                    </span>
                    <Badge className={JOB_STATE[job.state].cls}>{JOB_STATE[job.state].label}</Badge>
                  </div>
                  <div className="mt-1 truncate text-[13px] font-semibold text-slate-800">{job.name}</div>
                  <div className="idx mt-1 text-[10px] text-slate-400">
                    {job.designer} · {fmtAge(job.createdAt)} oldin · {job.files.length} fayl
                  </div>
                </button>
              );
            })}
          </div>
          <div className="lg:col-span-7">{selected && <JobDetail key={selected.id} job={selected} />}</div>
        </div>
      )}
    </Card>
  );
}

export function PlotterQueue() {
  const jobs = useFactoryStore((s) => s.plotterJobs);
  const user = useFactoryStore((s) => s.user);
  const busy = useFactoryStore((s) => s.busy);
  const cancel = useFactoryStore((s) => s.cancelPlotterJob);
  const retry = useFactoryStore((s) => s.retryPlotterJob);

  if (jobs.length === 0) return null;
  const can = canWrite(user, "workshop");

  return (
    <Card idx="02" title="Plotter navbati" pad="p-5" right={<Badge>{jobs.length} ta</Badge>}>
      <div className="divide-y divide-slate-100">
        {jobs.map((job) => (
          <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[12px]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="idx font-bold text-slate-950">
                  {job.designCode} · v{job.version}
                </span>
                <Badge className={PLOTTER_STATE[job.state].cls}>{PLOTTER_STATE[job.state].label}</Badge>
              </div>
              <div className="mt-0.5 truncate text-slate-600">
                {job.name} — <span className="idx">{job.file.name}</span> ({fileSize(job.file.size)})
              </div>
              <div className="idx mt-0.5 text-[10px] text-slate-400">
                {job.requestedBy ?? "—"} · {fmtAge(job.createdAt)} oldin
                {job.machine ? ` · ${job.machine}` : ""}
                {job.note ? ` · ${job.note}` : ""}
              </div>
            </div>
            {can && job.state === "navbatda" && (
              <button type="button" onClick={() => cancel(job.id)} disabled={busy !== null} className={LINK}>
                Bekor qilish
              </button>
            )}
            {can && (job.state === "xato" || job.state === "bekor") && (
              <button type="button" onClick={() => retry(job.id)} disabled={busy !== null} className={LINK}>
                Qayta yuborish
              </button>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
