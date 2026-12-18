"use client";

import { useEffect } from "react";
import { HEX } from "@/lib/perms";
import { useSiteSettings } from "@/lib/site";
import { readPrefs } from "@/lib/prefs";
import { useTheme } from "@/lib/useTheme";

export function SiteChrome() {
  const settings = useSiteSettings();
  const theme = useTheme();
  useEffect(() => {
    const root = document.documentElement;
    if (readPrefs().accent) return;
    if (!theme && !root.hasAttribute("data-theme") && HEX.test(settings.accent_color)) root.style.setProperty("--accent", settings.accent_color);
    else root.style.removeProperty("--accent");
  }, [settings.accent_color, theme]);
  if (!settings.maintenance_text.trim()) return null;
  return <div className="maintenance-bar">🛠 {settings.maintenance_text}</div>;
}
