"use client";

import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/next";

import { countAction, type Action } from "@/frontend/analytics";

/** The club's Google Tag Manager container, the same one sqcc.in uses, so both sites report to one place. */
const CONTAINER_ID = "GTM-WVF7ZH66";
/** Google Analytics runs on this address only, so previews and `npm run dev` stay out of the numbers. */
const LIVE_ORIGIN = "https://quantathon.sqcc.in";

/**
 * Visit counting. Vercel Web Analytics counts visits; Google Analytics also counts clicks on
 * anything marked `data-count`.
 *
 * The container reports page views itself. Do not add a `page_view` here: every visit would
 * be counted twice.
 */
export function SiteAnalytics() {
  useEffect(() => {
    if (location.origin !== LIVE_ORIGIN) return;

    if (!document.getElementById("gtm")) {
      const w = window as unknown as { dataLayer?: unknown[] };
      (w.dataLayer ??= []).push({ "gtm.start": Date.now(), event: "gtm.js" });
      const script = document.createElement("script");
      script.id = "gtm";
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${CONTAINER_ID}`;
      document.head.appendChild(script);
    }

    const onClick = (event: MouseEvent) => {
      const marked = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-count]") : null;
      if (marked?.dataset.count) countAction(marked.dataset.count as Action);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return <Analytics />;
}
