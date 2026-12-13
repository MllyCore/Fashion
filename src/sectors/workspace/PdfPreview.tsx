/**
 * ATELIER.OS — 2D preview of a design file.
 * PDF pages are drawn to a canvas with PDF.js; nothing is executed or embedded as a document.
 */

import { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

const TOOL =
  "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[15px] font-bold text-slate-600 transition-pro hover:bg-slate-100 disabled:pointer-events-none disabled:opacity-30";

export default function PdfPreview({ url, name }: { url: string; name: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load the document whenever the file changes.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPage(1);
    setPages(0);
    docRef.current?.destroy();
    docRef.current = null;

    void (async () => {
      try {
        const res = await fetch(url, { credentials: "same-origin" });
        if (!res.ok) throw new Error(`Faylni yuklab bo'lmadi (${res.status})`);
        const data = new Uint8Array(await res.arrayBuffer());
        const doc = await getDocument({ data }).promise;
        if (cancelled) {
          doc.destroy();
          return;
        }
        docRef.current = doc;
        setPages(doc.numPages);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Faylni ochib bo'lmadi");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      docRef.current?.destroy();
      docRef.current = null;
    };
  }, [url]);

  // Draw the current page, fitted to the panel width and scaled by the zoom.
  useEffect(() => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!doc || !canvas || !host || pages === 0) return;

    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;

    void (async () => {
      try {
        const pdfPage = await doc.getPage(page);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const fit = Math.min(2.5, Math.max(0.3, (host.clientWidth - 32) / base.width));
        const dpr = window.devicePixelRatio || 1;
        const viewport = pdfPage.getViewport({ scale: fit * zoom * dpr });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        const context = canvas.getContext("2d");
        if (!context) return;
        task = pdfPage.render({ canvasContext: context, viewport });
        await task.promise;
      } catch {
        if (!cancelled) setError("Sahifani ko'rsatib bo'lmadi");
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [page, pages, zoom]);

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-slate-100/70 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="idx truncate text-[11px] font-semibold text-slate-600">{name}</span>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} disabled={loading || !!error} aria-label="Kichraytirish" className={TOOL}>
            −
          </button>
          <span className="idx w-12 text-center text-[11px] text-slate-500">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} disabled={loading || !!error} aria-label="Kattalashtirish" className={TOOL}>
            +
          </button>
          {pages > 1 && (
            <>
              <span className="mx-1 h-4 w-px bg-slate-300" />
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Oldingi sahifa" className={TOOL}>
                ‹
              </button>
              <span className="idx px-1 text-[11px] text-slate-500">
                {page} / {pages}
              </span>
              <button type="button" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages} aria-label="Keyingi sahifa" className={TOOL}>
                ›
              </button>
            </>
          )}
        </div>
      </div>

      <div ref={hostRef} className="max-h-[70vh] overflow-auto rounded-xl bg-white p-4">
        {loading && <div className="py-16 text-center text-[12px] text-slate-400">Yuklanmoqda…</div>}
        {error && <div className="py-16 text-center text-[12px] text-rose-600">{error}</div>}
        <canvas ref={canvasRef} className={`mx-auto block ${loading || error ? "hidden" : ""}`} />
      </div>
    </div>
  );
}
