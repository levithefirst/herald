import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-jbmono", display: "swap", preload: false });

const PITCH =
  "Herald is the doorman for AI agents. It checks that a real person stands behind the agent at your door, then lets it pay, without ever showing you who that person is.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.HERALD_PUBLIC_URL || "http://localhost:3000"),
  title: { default: "Herald, the doorman for AI agents", template: "%s · Herald" },
  description: PITCH,
  applicationName: "Herald",
  authors: [{ name: "levithefirst" }],
  icons: {
    icon: [
      { url: "/brand/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/brand/herald-icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "Herald, the doorman for AI agents",
    description: PITCH,
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "Herald logo and pitch" }],
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Herald", description: PITCH, images: ["/brand/og-image.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0B0B09" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B09" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} dark`}>
      <body className="antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
