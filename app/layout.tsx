import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CREDIQ — Proof Over Hype",
  description:
    "Every prediction has a track record. Every claim needs proof. CREDIQ tracks, verifies and scores crypto market predictions against real on-chain and market data.",
  metadataBase: new URL("https://crediq.tech"),
  icons: { icon: "/favicon.png" },
  openGraph: {
    title: "CREDIQ — Proof Over Hype",
    description: "Every prediction has a track record. Every claim needs proof.",
    url: "https://crediq.tech",
    siteName: "CREDIQ",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
