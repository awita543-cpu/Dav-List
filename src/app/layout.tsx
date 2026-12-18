import type { Metadata } from "next";
import { RulesGate } from "@/components/RulesGate";
import { SeenPing } from "@/components/SeenPing";
import { SettingsMenu } from "@/components/SettingsMenu";
import { SiteChrome } from "@/components/SiteChrome";
import { THEME_SCRIPT } from "@/lib/themes";
import "./globals.css";

export const metadata: Metadata = {
  title: "DAV List — Geometry Dash Rankings",
  description: "Independent Geometry Dash player and demon rankings."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <SiteChrome />
        {children}
        <RulesGate />
        <SeenPing />
        <SettingsMenu />
      </body>
    </html>
  );
}
