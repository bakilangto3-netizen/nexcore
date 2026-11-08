import type { Metadata, Viewport } from "next";
import "./globals.css";
import InteractionSounds from "@/components/InteractionSounds";

export const metadata: Metadata = {
  title: "NEXCORE — Build. Upgrade. Dominate.",
  description: "NEXCORE is a futuristic idle CPU game. Build, upgrade and dominate.",
  applicationName: "NEXCORE",
};

export const viewport: Viewport = {
  themeColor: "#080a0d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body><InteractionSounds />{children}</body>
    </html>
  );
}
