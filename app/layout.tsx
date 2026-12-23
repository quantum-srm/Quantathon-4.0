import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";

import "./theme.css";
import "./globals.css";
import "./sections.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Quantathon 4.0 | SRM Quantum Computing Club",
  description: "Superposition of ideas. One qubit of glory. Register your team for Quantathon 4.0.",
  openGraph: {
    title: "Quantathon 4.0",
    description: "Superposition of ideas. One qubit of glory.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#0b1210", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
