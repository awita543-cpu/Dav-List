"use client";

import { useEffect } from "react";
import { HEX } from "@/lib/perms";
import { useSiteSettings } from "@/lib/site";

// Aplica el color de acento elegido por el owner y muestra el aviso de mantenimiento.
export function SiteChrome() {
  const settings = useSiteSettings();
  useEffect(() => {
    const root = document.documentElement;
    if (HEX.test(settings.accent_color)) root.style.setProperty("--accent", settings.accent_color);
    else root.style.removeProperty("--accent");
  }, [settings.accent_color]);
  if (!settings.maintenance_text.trim()) return null;
  return <div className="maintenance-bar">🛠 {settings.maintenance_text}</div>;
}
