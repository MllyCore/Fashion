/**
 * UMUMIY CHIZMA — bitta varaqdagi to'liq andoza.
 *
 * Foydalanuvchi talabi: «avval 2D da chizadi, shakllarini HAMDA bitta
 * umumiy chizmasini chizadi, keyin 3D qilish tugmasini bosadi».
 *
 * Studio'dagi asosiy artboard bo'laklarni tahrirlash uchun alohida-
 * alohida ko'rsatadi (har birini surish, nuqtalarini o'zgartirish).
 * Bu komponent esa ularni FABRIKA ANDOZASI kabi bitta varaqda,
 * chok/mato yo'nalishi va o'lchamlari bilan birga chizadi.
 *
 * Bu «process» ning birinchi bosqichi: mijoz qanday qirqimlar
 * chiqishini bir qarashda ko'radi, keyin 3D ga o'tadi.
 */

import { useMemo } from "react";
import type { GarmentType, PatternPiece } from "../../shared/types.ts";
import { GARMENTS } from "../../shared/types.ts";
import { bbox } from "../lib/geometry.ts";

/** Bo'lak konturini SVG path ga aylantirish (Bezier bilan) */
function konturPath(b: PatternPiece): string {
  const a = b.anchors;
  if (!a.length) return "";
  let d = `M ${a[0].x} ${a[0].y}`;
  for (let i = 1; i < a.length; i++) {
    const oldingi = a[i - 1];
    const joriy = a[i];
    const c1 = oldingi.cpOut;
    const c2 = joriy.cpIn;
    if (c1 || c2) {
      const p1x = c1 ? oldingi.x + (c1.x - oldingi.x) : oldingi.x;
      const p1y = c1 ? c1.y : oldingi.y;
      const p2x = c2 ? c2.x : joriy.x;
      const p2y = c2 ? c2.y : joriy.y;
      d += ` C ${p1x} ${p1y}, ${p2x} ${p2y}, ${joriy.x} ${joriy.y}`;
    } else {
      d += ` L ${joriy.x} ${joriy.y}`;
    }
  }
  if (b.closed) d += " Z";
  return d;
}

export function UmumiyChizma({
  pieces,
  garment,
  rang = "#e8e2d6",
  olchovKorsat = true,
}: {
  pieces: PatternPiece[];
  garment: GarmentType;
  /** Mato rangi — andoza shu rangda ko'rsatiladi */
  rang?: string;
  olchovKorsat?: boolean;
}) {
  /* Ko'rinadigan bo'laklar */
  const korinadigan = useMemo(() => pieces.filter((p) => !p.hidden), [pieces]);

  /* Umumiy chegara — barcha bo'laklar shu ichida */
  const chegaralar = useMemo(() => {
    if (!korinadigan.length) return { x0: 0, y0: 0, x1: 100, y1: 100 };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of korinadigan) {
      const q = bbox(b);
      /* `ox`/`oy` — bo'lakning varaqdagi siljishi. Ular SVG da
         `translate()` bilan qo'llanadi, shuning uchun chegarani ham
         shu siljish bilan hisoblash SHART — aks holda viewBox noto'g'ri
         bo'lib, chizma kesilib qoladi. */
      const ox = b.ox ?? 0;
      const oy = b.oy ?? 0;
      x0 = Math.min(x0, q.x0 + ox); y0 = Math.min(y0, q.y0 + oy);
      x1 = Math.max(x1, q.x1 + ox); y1 = Math.max(y1, q.y1 + oy);
    }
    return { x0, y0, x1, y1 };
  }, [korinadigan]);

  const chegara = 40;
  const en = Math.max(chegaralar.x1 - chegaralar.x0, 1);
  const boy = Math.max(chegaralar.y1 - chegaralar.y0, 1);
  const vx = chegaralar.x0 - chegara;
  const vy = chegaralar.y0 - chegara;
  const vw = en + chegara * 2;
  const vh = boy + chegara * 2;

  const meta = GARMENTS[garment];

  if (!korinadigan.length) {
    return (
      <div className="flex h-full items-center justify-center text-[11px] text-cad-mute">
        Bo'laklar yo'q — chizma bo'sh
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#12141a]">
      <svg
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        className="h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Grid — santimetr kataklari */}
        <defs>
          <pattern id="umumiy-grid" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#262c38" strokeWidth="1" />
          </pattern>
          <pattern id="umumiy-grid-mayda" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1c212b" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect x={vx} y={vy} width={vw} height={vh} fill="url(#umumiy-grid-mayda)" />
        <rect x={vx} y={vy} width={vw} height={vh} fill="url(#umumiy-grid)" />

        {korinadigan.map((b) => {
          const d = konturPath(b);
          if (!d) return null;
          const q = bbox(b);
          return (
            <g key={b.id}>
              {/* Chok payi (tashqi kontur) */}
              <path
                d={d}
                fill="none"
                stroke="#4b5563"
                strokeWidth="1.2"
                strokeDasharray="7 5"
                transform={`translate(${b.ox ?? 0} ${b.oy ?? 0}) scale(1)`}
                opacity="0.55"
              />
              {/* Mato bo'lagi */}
              <path
                d={d}
                fill={rang}
                fillOpacity="0.16"
                stroke="#8b93a1"
                strokeWidth="1.8"
                transform={`translate(${b.ox ?? 0} ${b.oy ?? 0})`}
              />
              {/* Ip yo'nalishi — bo'lak markazidan tik chiziq */}
              <line
                x1={q.cx + (b.ox ?? 0)}
                y1={q.y0 + 12 + (b.oy ?? 0)}
                x2={q.cx + (b.ox ?? 0)}
                y2={q.y1 - 12 + (b.oy ?? 0)}
                stroke="#6b7280"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.5"
              />
              {/* Nom */}
              <text
                x={q.cx + (b.ox ?? 0)}
                y={q.y0 + 26 + (b.oy ?? 0)}
                textAnchor="middle"
                fill="#c7cdd8"
                fontSize="15"
                fontWeight="700"
                letterSpacing="0.6"
                style={{ userSelect: "none" }}
              >
                {b.label}
              </text>
              {/* O'lchamlar (mm) */}
              {olchovKorsat && (
                <text
                  x={q.cx + (b.ox ?? 0)}
                  y={q.y0 + 40 + (b.oy ?? 0)}
                  textAnchor="middle"
                  fill="#7c8595"
                  fontSize="11"
                  style={{ userSelect: "none" }}
                >
                  {Math.round(q.w)} × {Math.round(q.h)} mm
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Sarlavha — kiyim turi va bo'lak soni */}
      <div className="pointer-events-none absolute left-3 top-3 rounded-md border border-cad-line-2/60 bg-black/75 px-2 py-1 backdrop-blur">
        <span className="idx text-[8px] font-bold uppercase tracking-[0.12em] text-cad-text">
          {meta?.labelUz ?? garment} · umumiy chizma
        </span>
        <span className="idx ml-1.5 text-[8px] text-cad-faint">
          {korinadigan.length} bo'lak · {Math.round(en)}×{Math.round(boy)} mm
        </span>
      </div>
    </div>
  );
}
