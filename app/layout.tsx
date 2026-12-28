import type { Metadata, Viewport } from "next";
import { Cinzel, Cinzel_Decorative, EB_Garamond, IM_Fell_English, IM_Fell_English_SC } from "next/font/google";

import { SiteAnalytics } from "@/frontend/components/SiteAnalytics";
import { SITE_URL } from "@/frontend/site";

import "./theme.css";
import "./globals.css";
import "./sections.css";

const title = Cinzel_Decorative({ subsets: ["latin"], weight: "700", variable: "--font-title", display: "swap" });
const heading = Cinzel({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const story = EB_Garamond({ subsets: ["latin"], variable: "--font-story", display: "swap" });
// Cast from type of the 1600s, worn edges and all: for the words on the old stones and the ticket.
const old = IM_Fell_English({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-old", display: "swap", preload: false });
const oldCaps = IM_Fell_English_SC({ subsets: ["latin"], weight: "400", variable: "--font-old-caps", display: "swap", preload: false });

const description =
  "Quantathon 4.0 is a three-day quantum computing event at SRM Institute of Science and Technology, Chennai, tentatively 16–18 March 2027: talks, an app sprint and the Quantathon final.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Quantathon 4.0 | SRM Quantum Computing Club",
  description,
  applicationName: "Quantathon 4.0",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Quantathon 4.0: Learn. Build. Present.",
    description,
    url: "/",
    siteName: "Quantathon 4.0",
    locale: "en_IN",
    type: "website",
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "Quantathon 4.0: a castle under a night sky" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#07090f", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${title.variable} ${heading.variable} ${story.variable} ${old.variable} ${oldCaps.variable}`}>
      <body>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
