import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import "./globals.css";

// Preloaded: the serif display weight (500, the headline) and Plex Sans 400. The verdict's serif 600 and Plex Mono
// load with swap, no preload. Self-hosted by next/font, Latin only.
const serifDisplay = Source_Serif_4({ subsets: ["latin"], weight: ["500"], variable: "--font-source-serif-500", display: "swap", preload: true });
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["600"], variable: "--font-source-serif", display: "swap", preload: false });
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-sans", display: "swap", preload: true });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-mono", display: "swap", preload: false });

const PITCH =
  "Herald is the doorman for AI agents. It checks that a real person, over 18, birthday never shown, stands behind the agent at your door, then lets it pay, without ever showing you who that person is.";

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
    { media: "(prefers-color-scheme: light)", color: "#F7F3ED" },
    { media: "(prefers-color-scheme: dark)", color: "#120E10" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serifDisplay.variable} ${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body className="antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
