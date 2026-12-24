"use client";

import { useEffect, useRef, useState } from "react";

/** A Spline 3D scene. The fallback stays until the scene has loaded, and for good if it can't. */
export function SplineScene({ url, children }: { url: string; children: React.ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let gone = false;
    let app: { load(url: string): Promise<void>; dispose(): void } | undefined;
    // Loaded on demand: the runtime is large and only needed when there is a scene.
    import("@splinetool/runtime")
      .then(async ({ Application }) => {
        if (gone || !canvas.current) return;
        app = new Application(canvas.current);
        await app.load(url);
        if (!gone) setReady(true);
      })
      .catch((error) => console.warn("Spline scene did not load", error));
    return () => {
      gone = true;
      app?.dispose();
    };
  }, [url]);

  return (
    <div className={`spline${ready ? " ready" : ""}`} aria-hidden="true">
      {!ready && children}
      <canvas ref={canvas} />
    </div>
  );
}
