import type { Metadata } from "next";
import { Qol } from "@/components/Qol";
import { PrefsSync } from "@/components/PrefsSync";
import { QuickNav } from "@/components/QuickNav";
import { RulesGate } from "@/components/RulesGate";
import { SeenPing } from "@/components/SeenPing";
import { SettingsMenu } from "@/components/SettingsMenu";
import { SiteChrome } from "@/components/SiteChrome";
import { UiEffects } from "@/components/UiEffects";
import { PREFS_SCRIPT } from "@/lib/prefs";
import { THEME_SCRIPT } from "@/lib/themes";
import "./globals.css";
import "./polish.css";
import "./redesign.css";
import "./unrated.css";
import "./prefs.css";

export const metadata: Metadata = {
  title: "DAV List — Geometry Dash Rankings",
  description: "Independent Geometry Dash player and demon rankings."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700&family=Figtree:wght@400;500;600;700&display=swap" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PREFS_SCRIPT }} />
      </head>
      <body>
        <SiteChrome />
        {children}
        <RulesGate />
        <SeenPing />
        <SettingsMenu />
        <UiEffects />
        <PrefsSync />
        <QuickNav />
        <Qol />
      </body>
    </html>
  );
}
