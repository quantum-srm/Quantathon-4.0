import type { MetadataRoute } from "next";

import { SITE_URL } from "@/frontend/site";

/** The site is one page. Add an entry here if it ever gains another. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL }];
}
