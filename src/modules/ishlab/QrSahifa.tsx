/**
 * ATELIER.OS — Ochiq QR sahifasi
 * ==============================
 *
 * Ranglar sexi ishchisi telefon bilan partiya yorlig'idagi QR'ni
 * skanerlaydi va **login qilmasdan** holatni ko'radi.
 *
 * ── MAXFIYLIK QOIDASI ──
 * Bu sahifa ochiq. Shuning uchun serverdan faqat shu maydonlar keladi:
 *   model nomi, joriy bosqich, bosqichlar ro'yxati, miqdor, yangilangan vaqt.
 *
 * CHIQMAYDI (server javobga ham qo'shmaydi):
 *   mijoz nomi, mas'ul xodim, muddat, izoh, narx, fayllar.
 *
 * Sahifa to'g'ridan-to'g'ri `#qr=<token>` bilan ochiladi. Token
 * 20 belgi, tasodifiy — partiya raqami ham QR'da yozilmaydi.
 *
 * Xato holatida ham hech narsa oshkor qilmaymiz: «topilmadi» deymiz.
 */

import { useEffect, useState } from "react";
import { Icon } from "../../shared/ui.tsx";
import * as api from "../ishlab/api.ts";

export function QrSahifa({ token }: { token: string }) {
  const [d, setD] = useState<api.QrMalumot | null>(null);
  const [xato, setXato] = useState("");
  const [band, setBand] = useState(true);

  useEffect(() => {
    let tirik = true;
    api.qrOch(token)
      .then((r) => { if (tirik) { setD(r); setXato(""); } })
      .catch((e) => { if (tirik) setXato(e instanceof api.ApiXato ? e.message : "QR o'qilmadi"); })
      .finally(() => { if (tirik) setBand(false); });
    return () => { tirik = false; };
  }, [token]);

  const joriyIdx = d ? d.bosqichlar.findIndex((b) => b.joriy) : -1;
  const foiz = d && d.rejaMiqdor > 0 ? Math.min(100, (d.haqiqiyMiqdor / d.rejaMiqdor) * 100) : 0;

  return (
    <div className="flex min-h-screen items-start justify-center bg-canvas px-4 py-8">
      <div className="w-full max-w-md">
        {/* Sarlavha */}
        <div className="mb-4 flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink">
            <Icon name="qr" className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-[12px] font-bold tracking-[-0.01em] text-ink">ATELIER.OS</div>
            <div className="idx text-[9px] uppercase tracking-[0.16em] text-mute">Ishlab chiqarish holati</div>
          </div>
        </div>

        {band && (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center">
            <div className="mx-auto h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            <div className="mt-2 text-[12.5px] text-mute">Tekshirilmoqda…</div>
          </div>
        )}

        {!band && xato && (
          <div className="rounded-2xl border border-danger/25 bg-danger-soft p-6 text-center">
            <Icon name="alert" className="mx-auto h-6 w-6 text-danger" />
            <div className="mt-2 text-[14px] font-semibold text-ink">QR yaroqsiz</div>
            <div className="mt-1 text-[12px] leading-relaxed text-graphite">
              Kod bekor qilingan yoki xato skanerlangan. Partiya ma'lumoti topilmadi.
            </div>
          </div>
        )}

        {!band && d && (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-apple">
            {/* Model */}
            <div className="gradient-accent p-4 text-white">
              <div className="idx text-[9.5px] font-semibold uppercase tracking-[0.16em] text-white/60">
                {d.partiyaRaqam}
              </div>
              <div className="mt-0.5 text-[19px] font-bold tracking-[-0.02em]">{d.modelNomi}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-semibold">
                  {d.joriyBosqich}
                </span>
                <span className="text-[10.5px] text-white/70">
                  {joriyIdx + 1}/{d.bosqichlar.length} bosqich
                </span>
              </div>
            </div>

            {/* Miqdor */}
            <div className="border-b border-line p-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="idx text-[9px] uppercase tracking-[0.14em] text-mute">Ishlangan</div>
                  <div className="mt-0.5 text-[26px] font-bold tabular-nums leading-none tracking-[-0.03em] text-ink">
                    {d.haqiqiyMiqdor}
                    <span className="ml-1 text-[13px] font-medium text-mute">/ {d.rejaMiqdor}</span>
                  </div>
                </div>
                <div className="text-[11px] font-semibold text-accent">{foiz.toFixed(0)}%</div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${foiz}%` }} />
              </div>
            </div>

            {/* Bosqichlar */}
            <div className="p-4">
              <div className="flex flex-col gap-1.5">
                {d.bosqichlar.map((b, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[9.5px] font-bold ${
                      b.tugagan ? "bg-ok text-white" : b.joriy ? "bg-accent text-white" : "bg-surface-2 text-faint"
                    }`}>
                      {b.tugagan ? "✓" : i + 1}
                    </span>
                    <span className={`text-[12px] ${
                      b.joriy ? "font-semibold text-ink" : b.tugagan ? "text-graphite" : "text-faint"
                    }`}>
                      {b.nom}
                    </span>
                    {b.joriy && (
                      <span className="ml-auto rounded-full bg-accent-soft px-2 py-0.5 text-[9.5px] font-semibold text-accent">
                        Hozir
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-3 border-t border-line pt-2.5 text-[10.5px] text-faint">
                Yangilangan: {new Date(d.yangilangan).toLocaleString("uz-UZ", { dateStyle: "short", timeStyle: "short" })}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 text-center text-[10px] leading-relaxed text-faint">
          Bu sahifada faqat ishlab chiqarish holati ko'rsatiladi.
          Mijoz, mas'ul xodim va tijorat ma'lumotlari ochilmaydi.
        </div>
      </div>
    </div>
  );
}
