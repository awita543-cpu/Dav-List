"use client";

import { useEffect, useState } from "react";

export const PREFS_KEY = "dav-prefs";
export const PREFS_EVENT = "dav-prefs";

export type ListView = "cards" | "rows" | "grid";

export type Prefs = {
  sound: boolean;
  volume: number;
  clickSound: "soft" | "pop" | "retro" | "wood";
  hoverSound: boolean;
  anim: "full" | "reduced" | "off";
  layout: "auto" | "desktop" | "mobile";
  density: "compact" | "normal" | "roomy";
  font: "s" | "m" | "l" | "xl";
  radius: "sharp" | "normal" | "round";
  bg: "glow" | "plain" | "grid" | "aurora" | "oled";
  cards: "solid" | "glass";
  accent: string;
  podiumGlow: boolean;
  banners: boolean;
  ripple: boolean;
  stickyNav: boolean;
  confetti: boolean;
  thumbs: "full" | "cover";
  viewPlayers: ListView;
  viewDemons: ListView;
  viewUnrated: ListView;
  showDesc: boolean;
  showCreator: boolean;
  showPoints: boolean;
  showBadges: boolean;
  showFlags: boolean;
  contrast: boolean;
  plainFont: boolean;
  underline: boolean;
  bigTouch: boolean;
  night: "off" | "auto" | "on";
  startView: "players" | "demons" | "submit" | "credits" | "last";
  demonTab: "" | "extreme" | "insane" | "hard" | "medium" | "easy";
  remember: boolean;
  pageSize: 20 | 50 | 100;
  dock: "right" | "left";
  quickSearch: boolean;
  quickTop: boolean;
  netToast: boolean;
  confirmExternal: boolean;
};

export const DEFAULT_PREFS: Prefs = {
  sound: true,
  volume: 45,
  clickSound: "soft",
  hoverSound: false,
  anim: "full",
  layout: "auto",
  density: "normal",
  font: "m",
  radius: "normal",
  bg: "glow",
  cards: "solid",
  accent: "",
  podiumGlow: true,
  banners: true,
  ripple: true,
  stickyNav: true,
  confetti: false,
  thumbs: "full",
  viewPlayers: "cards",
  viewDemons: "cards",
  viewUnrated: "cards",
  showDesc: true,
  showCreator: true,
  showPoints: true,
  showBadges: true,
  showFlags: true,
  contrast: false,
  plainFont: false,
  underline: false,
  bigTouch: false,
  night: "off",
  startView: "players",
  demonTab: "",
  remember: true,
  pageSize: 20,
  dock: "right",
  quickSearch: true,
  quickTop: true,
  netToast: true,
  confirmExternal: false,
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function readPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      return reduce ? { ...DEFAULT_PREFS, anim: "reduced" } : { ...DEFAULT_PREFS };
    }
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    const merged = { ...DEFAULT_PREFS, ...parsed };
    merged.volume = Math.min(100, Math.max(0, Number(merged.volume) || 0));
    if (merged.accent && !HEX.test(merged.accent)) merged.accent = "";
    if (![20, 50, 100].includes(merged.pageSize)) merged.pageSize = 20;
    return merged;
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function effectiveView(layout: Prefs["layout"]): "desktop" | "mobile" {
  if (layout === "desktop") return "desktop";
  if (layout === "mobile") return "mobile";
  return window.innerWidth >= 1024 ? "desktop" : "mobile";
}

export function applyPrefs(prefs: Prefs) {
  const root = document.documentElement;
  root.setAttribute("data-anim", prefs.anim);
  root.setAttribute("data-density", prefs.density);
  root.setAttribute("data-font", prefs.font);
  root.setAttribute("data-radius", prefs.radius);
  root.setAttribute("data-bg", prefs.bg);
  root.setAttribute("data-cards", prefs.cards);
  root.setAttribute("data-glow", prefs.podiumGlow ? "on" : "off");
  root.setAttribute("data-banners", prefs.banners ? "on" : "off");
  root.setAttribute("data-sticky", prefs.stickyNav ? "on" : "off");
  root.setAttribute("data-view", effectiveView(prefs.layout));
  for (const [name, on] of [
    ["desc", prefs.showDesc],
    ["creator", prefs.showCreator],
    ["points", prefs.showPoints],
    ["badges", prefs.showBadges],
    ["flags", prefs.showFlags],
  ] as const) root.setAttribute(`data-${name}`, on ? "on" : "off");
  root.setAttribute("data-thumbs", prefs.thumbs);
  root.setAttribute("data-contrast", prefs.contrast ? "high" : "normal");
  root.setAttribute("data-plainfont", prefs.plainFont ? "on" : "off");
  root.setAttribute("data-underline", prefs.underline ? "on" : "off");
  root.setAttribute("data-touch", prefs.bigTouch ? "big" : "normal");
  root.setAttribute("data-dock", prefs.dock);
  const hour = new Date().getHours();
  root.setAttribute("data-night", prefs.night === "on" || (prefs.night === "auto" && (hour >= 20 || hour < 7)) ? "on" : "off");
  if (prefs.accent) root.style.setProperty("--accent", prefs.accent);
  else if (root.style.getPropertyValue("--accent")) root.style.removeProperty("--accent");
}

export function savePrefs(patch: Partial<Prefs>) {
  const next = { ...readPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {}
  applyPrefs(next);
  window.dispatchEvent(new Event(PREFS_EVENT));
  return next;
}

export function resetPrefs() {
  try {
    localStorage.removeItem(PREFS_KEY);
  } catch {}
  applyPrefs(readPrefs());
  window.dispatchEvent(new Event(PREFS_EVENT));
}

export function usePrefs(): Prefs {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    const sync = () => setPrefs(readPrefs());
    sync();
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return prefs;
}

export const PREFS_SCRIPT = `try{var r=document.documentElement,p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}"),d={anim:"full",density:"normal",font:"m",radius:"normal",bg:"glow",cards:"solid",layout:"auto"};if(!localStorage.getItem("${PREFS_KEY}")&&matchMedia("(prefers-reduced-motion: reduce)").matches)d.anim="reduced";function g(k){return p[k]||d[k]}r.setAttribute("data-anim",g("anim"));r.setAttribute("data-density",g("density"));r.setAttribute("data-font",g("font"));r.setAttribute("data-radius",g("radius"));r.setAttribute("data-bg",g("bg"));r.setAttribute("data-cards",g("cards"));r.setAttribute("data-glow",p.podiumGlow===false?"off":"on");r.setAttribute("data-banners",p.banners===false?"off":"on");r.setAttribute("data-sticky",p.stickyNav===false?"off":"on");["desc","creator","points","badges","flags"].forEach(function(n){r.setAttribute("data-"+n,p["show"+n[0].toUpperCase()+n.slice(1)]===false?"off":"on")});r.setAttribute("data-thumbs",p.thumbs==="cover"?"cover":"full");r.setAttribute("data-contrast",p.contrast?"high":"normal");r.setAttribute("data-plainfont",p.plainFont?"on":"off");r.setAttribute("data-underline",p.underline?"on":"off");r.setAttribute("data-touch",p.bigTouch?"big":"normal");r.setAttribute("data-dock",p.dock==="left"?"left":"right");var h=new Date().getHours();r.setAttribute("data-night",p.night==="on"||(p.night==="auto"&&(h>=20||h<7))?"on":"off");var l=g("layout");r.setAttribute("data-view",l==="auto"?(innerWidth>=1024?"desktop":"mobile"):l);if(/^#[0-9a-fA-F]{6}$/.test(p.accent||""))r.style.setProperty("--accent",p.accent)}catch(e){}`;
