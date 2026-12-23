"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Shows a page of a PDF as a picture, drawn in the visitor's browser (pdf.js), so a PDF poster looks
 * like a poster instead of a download link. The address must allow cross-site reading; the club
 * site's poster and brochure addresses do. If the PDF cannot be drawn, a plain link is shown.
 */
export function PdfPreview({ url, title, page = 1 }: { url: string; title: string; page?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "done" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    let loading: { destroy: () => unknown } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const task = pdfjs.getDocument({ url, disableRange: true, disableStream: true });
        loading = task;
        const pdf = await task.promise;
        const p = await pdf.getPage(Math.min(page, pdf.numPages));
        const el = canvas.current;
        if (cancelled || !el) return;
        const base = p.getViewport({ scale: 1 });
        // Draw at twice the on-screen width (capped) so it stays sharp on dense screens.
        const scale = Math.min(2400, Math.max(900, el.parentElement?.clientWidth ?? 900) * 2) / base.width;
        const viewport = p.getViewport({ scale });
        el.width = Math.floor(viewport.width);
        el.height = Math.floor(viewport.height);
        await p.render({ canvas: el, viewport }).promise;
        if (!cancelled) setState("done");
      } catch {
        if (!cancelled) setState("failed");
      }
    })();
    return () => {
      cancelled = true;
      void loading?.destroy();
    };
  }, [url, page]);

  if (state === "failed") {
    return (
      <a href={url} target="_blank" rel="noopener" className="pdf-fallback">
        Open {title} (PDF)
      </a>
    );
  }
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={title}
      className={`pdf-canvas${state === "loading" ? " is-loading" : ""}`}
    />
  );
}
