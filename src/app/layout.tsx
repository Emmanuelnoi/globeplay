import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "GlobePlay",
    template: "%s · GlobePlay",
  },
  description:
    "Explore Earth, play geography challenges, and build interactive expeditions.",
};

export const viewport: Viewport = {
  themeColor: "#050a12",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
