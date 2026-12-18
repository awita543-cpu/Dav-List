"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export const DEFAULT_RULES_ES = [
  "Puedes usar mi mod Dynamic After DAV. El máximo de ticks permitido con mi mod es de 120 ticks; solo así será aceptable tu victoria.",
  "No está permitido usar Path Assist.",
  "Solo puedes usar el Input Buffer y el Orb Buffer (los de mi mod).",
  "Prohibido hacer showcase o no clip. Si nos enteramos, serás baneado de forma permanente y masiva.",
  "El vídeo debe mostrar el nivel completo, de principio a fin, sin cortes ni ediciones que oculten partes de la run.",
  "No te hagas pasar por otro jugador. Si tu nombre coincide con el de alguien del top, el staff puede pedirte verificación.",
  "Podemos pedirte pruebas adicionales en cualquier momento. La decisión del staff es final.",
].join("\n");

export const DEFAULT_RULES_EN = [
  "You may use my mod Dynamic After DAV. The maximum allowed with my mod is 120 ticks; only then will your victory be accepted.",
  "Path Assist is not allowed.",
  "You may only use Input Buffer and Orb Buffer (the ones from my mod).",
  "Showcase or noclip runs are forbidden. If we find out, you will be permanently banned across the board.",
  "The video must show the whole level from start to finish, with no cuts or edits hiding parts of the run.",
  "Do not impersonate other players. If your name matches someone in the top, staff may ask you to verify.",
  "We may ask for extra proof at any time. The staff's decision is final.",
].join("\n");

export const DEFAULT_MOD_URL = "https://github.com/awita543-cpu/Afterdav/releases/latest";

export const DEFAULT_CREDITS = "Creador del mod y de la lista: DavStudio\nMod: [{#ff3b3b|AfterDav}](https://github.com/awita543-cpu/Afterdav/releases/latest)";

export const SETTING_KEYS = ["rules_es", "rules_en", "credits", "announcement", "hero_text", "mod_url", "submissions_open", "signups_open", "max_per_ip", "maintenance_text", "accent_color", "discord_url", "youtube_url", "banner_top_n", "home_players_count", "home_demons_count", "show_stats", "show_run_dates", "show_run_videos", "rules_required", "video_required", "default_run_gives_points", "unrated_default_points", "max_video_mb", "unrated_sort", "demon_podium", "unrated_podium", "desktop_two_columns", "show_admin_link", "footer_text", "demon_banner_top_n", "dms_open", "dm_daily_limit", "chat_max_mb"] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
export type Settings = Record<SettingKey, string>;

export const DEFAULT_SETTINGS: Settings = {
  rules_es: DEFAULT_RULES_ES,
  rules_en: DEFAULT_RULES_EN,
  credits: DEFAULT_CREDITS,
  announcement: "",
  mod_url: DEFAULT_MOD_URL,
  submissions_open: "yes",
  signups_open: "yes",
  max_per_ip: "3",
  maintenance_text: "",
  accent_color: "",
  discord_url: "",
  youtube_url: "",
  banner_top_n: "3",
  home_players_count: "10",
  home_demons_count: "10",
  show_stats: "yes",
  show_run_dates: "yes",
  show_run_videos: "yes",
  rules_required: "yes",
  video_required: "yes",
  default_run_gives_points: "yes",
  unrated_default_points: "0",
  max_video_mb: "50",
  unrated_sort: "points",
  demon_podium: "yes",
  unrated_podium: "yes",
  desktop_two_columns: "yes",
  show_admin_link: "yes",
  footer_text: "",
  demon_banner_top_n: "3",
  dms_open: "yes",
  dm_daily_limit: "100",
  chat_max_mb: "50",
  hero_text: "Una clasificación independiente de Geometry Dash basada en récords enviados por la comunidad y revisados por el equipo DAV.",
};

export function useSiteSettings(): Settings {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("site_settings")
      .select("key,value")
      .then(({ data }) => {
        if (!data?.length) return;
        const next = { ...DEFAULT_SETTINGS };
        for (const row of data as { key: string; value: string }[]) {
          if ((SETTING_KEYS as readonly string[]).includes(row.key) && row.value.trim()) next[row.key as SettingKey] = row.value;
        }
        setSettings(next);
      });
  }, []);
  return settings;
}

export const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
