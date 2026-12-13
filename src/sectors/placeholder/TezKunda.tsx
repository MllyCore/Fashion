/**
 * TexFlow CAD — Tashqi jamoa sektori uchun placeholder
 * =====================================================
 * 3-5 sektorlar boshqa jamoalar tomonidan ishlab chiqiladi.
 * Bu komponent ularning API kontrakti va vazifalarini ko'rsatadi —
 * shunda har bir jamoa o'z chegarasini aniq biladi.
 */

import { Card, Icon, Badge, Alert } from "../../components/ui";
import type { SektorMeta } from "../registry";

export function TezKunda({ sektor }: { sektor: SektorMeta }) {
  return (
    <div className="flex flex-col gap-4 fade-up">
      {/* Asosiy placeholder kartasi */}
      <div className="relative overflow-hidden rounded-xl border border-dashed border-line-2 bg-surface p-8 text-center md:p-12">
        <div className="pointer-events-none absolute inset-0 opacity-[0.4]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #d8dce4 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="relative">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-white text-slate-400 shadow-sm">
            <Icon name="lock" className="h-6 w-6" />
          </div>

          <Badge className="mt-4 border-gold/30 bg-gold/[0.08] text-[#92400e]">
            Tashqi jamoa
          </Badge>

          <h2 className="mt-3 text-[20px] font-bold tracking-tight text-ink">
            {sektor.toliqNom}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-[13px] leading-relaxed text-slate-500">
            {sektor.tavsif}
          </p>

          <div className="mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-2">
            <span className="idx inline-flex items-center gap-1.5 rounded-md border border-line bg-white px-2.5 py-1.5 text-[10.5px] text-slate-500">
              <Icon name="users" className="h-3 w-3" />
              {sektor.jamoa}
            </span>
            <span className="idx rounded-md border border-line bg-white px-2.5 py-1.5 text-[10.5px] text-slate-500">
              {sektor.papka}
            </span>
          </div>

          <div className="mx-auto mt-6 max-w-md rounded-lg border border-line bg-white p-4 text-left">
            <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Sektor egasi
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
                {sektor.jamoa.split(" ")[0].slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="text-[12px] font-semibold text-ink">{sektor.jamoa}</div>
                <div className="idx text-[10px] text-slate-400">
                  CODEOWNERS da biriktirilgan
                </div>
              </div>
              <span className="ml-auto inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5">
                <span className="h-1 w-1 rounded-full bg-slate-300" />
                <span className="idx text-[9px] uppercase tracking-wider text-slate-400">Kutilmoqda</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Kontrakt kartalari */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="API kontrakti" idx={`0${sektor.id}`}>
          <p className="text-[12px] leading-relaxed text-slate-500">
            Bu sektor quyidagi endpointlarni ishlatadi. Kontrakt o'zgarmas —
            backend jamoasi aynan shu tuzilmada javob qaytarishi kerak.
          </p>
          <div className="mt-3 space-y-1.5">
            {sektor.api.map((endpoint) => (
              <div
                key={endpoint}
                className="idx flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-[11px] text-ink"
              >
                <span className="rounded bg-gold/15 px-1.5 py-0.5 text-[9px] font-bold text-gold">
                  {endpoint.startsWith("POST") ? "POST" : "PATCH"}
                </span>
                <span className="truncate">{endpoint.split(" ")[1]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Sektor vazifalari" idx={`0${sektor.id}`}>
          <ul className="space-y-2">
            {sektor.vazifalar.map((vazifa) => (
              <li key={vazifa} className="flex items-start gap-2 text-[12.5px] leading-snug text-slate-600">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-300" />
                {vazifa}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Alert tone="info" title="Integratsiya nuqtasi">
        Sektor yaratilgach, faqat <code className="idx rounded bg-white px-1 py-0.5 text-[11px]">src/sectors/registry.ts</code>{" "}
        da <b>holat: &quot;faol&quot;</b> ga o'zgartirilsin — platforma avtomatik yangi sektorni ko'rsatadi.
        Boshqa sektorlar kodi tegmaydi.
      </Alert>
    </div>
  );
}
