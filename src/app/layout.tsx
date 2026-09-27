import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";

import { getPublicEnvironment } from "@/lib/env";
import "./globals.css";

const { appUrl } = getPublicEnvironment();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "GlobePlay — Explore Earth through play",
    template: "%s · GlobePlay",
  },
  description:
    "Explore Earth, play geography challenges, and build interactive expeditions.",
  applicationName: "GlobePlay",
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    title: "GlobePlay",
    description: "Explore Earth through play.",
    siteName: "GlobePlay",
  },
};

export const viewport: Viewport = {
  themeColor: "#020617",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">
        <a className="skip-link" href="#workspace-content">
          Skip to workspace controls
        </a>
        {children}
      </body>
    </html>
  );
}
