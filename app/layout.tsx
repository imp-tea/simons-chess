import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "Simon’s Chess — Think in Squares";
const description = "Learn chess coordinates by sight, sound, and rhythm with Square Sprint and Chess Flow.";

export const metadata: Metadata = {
  metadataBase: new URL("https://imp-tea.github.io/simons-chess/"),
  title,
  description,
  openGraph: {
    title,
    description,
    type: "website",
    url: "https://imp-tea.github.io/simons-chess/",
    images: [{ url: "/simons-chess/og.png", width: 1736, height: 909, alt: "Simon’s Chess — Think in Squares" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/simons-chess/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
