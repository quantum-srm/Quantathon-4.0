import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";

import "./theme.css";
import "./globals.css";
import "./sections.css";

const sans = Figtree({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "Quantathon 4.0 | SRM Quantum Computing Club",
  description: "A two-day quantum computing hackathon, 17–18 March 2027. Imagine. Innovate. Quantum. Register your team for Quantathon 4.0.",
  openGraph: {
    title: "Quantathon 4.0",
    description: "Imagine. Innovate. Quantum.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
