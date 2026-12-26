import type { Metadata, Viewport } from "next";
import { Cinzel, Cinzel_Decorative, EB_Garamond } from "next/font/google";

import { SiteAnalytics } from "@/frontend/components/SiteAnalytics";

import "./theme.css";
import "./globals.css";
import "./sections.css";

const title = Cinzel_Decorative({ subsets: ["latin"], weight: "700", variable: "--font-title", display: "swap" });
const heading = Cinzel({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const story = EB_Garamond({ subsets: ["latin"], variable: "--font-story", display: "swap" });

export const metadata: Metadata = {
  title: "Quantathon 4.0 | SRM Quantum Computing Club",
  description: "Learn. Build. Present. A three-day quantum computing event, tentatively 16–18 March 2027: talks, an app sprint and the Quantathon final.",
  openGraph: {
    title: "Quantathon 4.0",
    description: "Learn. Build. Present.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#07090f", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${title.variable} ${heading.variable} ${story.variable}`}>
      <body>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
