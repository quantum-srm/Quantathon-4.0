import type { Metadata, Viewport } from "next";
import { Anton, Archivo } from "next/font/google";

import { SiteAnalytics } from "@/frontend/components/SiteAnalytics";

import "./theme.css";
import "./globals.css";
import "./sections.css";

const display = Anton({ subsets: ["latin"], weight: "400", variable: "--font-display", display: "swap" });
const body = Archivo({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Quantathon 4.0 | SRM Quantum Computing Club",
  description: "A two-day quantum computing hackathon, 17–18 March 2027. Imagine. Innovate. Quantum. Register your team for Quantathon 4.0.",
  openGraph: {
    title: "Quantathon 4.0",
    description: "Imagine. Innovate. Quantum.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#050505", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
