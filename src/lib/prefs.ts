"use client";

import { useEffect, useState } from "react";

export const PREFS_KEY = "dav-prefs";
export const PREFS_EVENT = "dav-prefs";

export type Prefs = {
  sound: boolean;
  volume: number; // 0-100
  clickSound: "soft" | "pop" | "retro" | "wood";
  hoverSound: boolean;
  anim: "full" | "reduced" | "off";
  layout: "auto" | "desktop" | "mobile";
  density: "compact" | "normal" | "roomy";
  font: "s" | "m" | "l" | "xl";
  radius: "sharp" | "normal" | "round";
  bg: "glow" | "plain" | "grid" | "aurora";
  cards: "solid" | "glass";
  accent: string; // "" = usar tema
  podiumGlow: boolean;
  banners: boolean;
  ripple: boolean;
  stickyNav: boolean;
  confetti: boolean;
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

/** Script inline que aplica las preferencias antes de pintar (sin parpadeo). */
export const PREFS_SCRIPT = `try{var r=document.documentElement,p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"{}"),d={anim:"full",density:"normal",font:"m",radius:"normal",bg:"glow",cards:"solid",layout:"auto"};if(!localStorage.getItem("${PREFS_KEY}")&&matchMedia("(prefers-reduced-motion: reduce)").matches)d.anim="reduced";function g(k){return p[k]||d[k]}r.setAttribute("data-anim",g("anim"));r.setAttribute("data-density",g("density"));r.setAttribute("data-font",g("font"));r.setAttribute("data-radius",g("radius"));r.setAttribute("data-bg",g("bg"));r.setAttribute("data-cards",g("cards"));r.setAttribute("data-glow",p.podiumGlow===false?"off":"on");r.setAttribute("data-banners",p.banners===false?"off":"on");r.setAttribute("data-sticky",p.stickyNav===false?"off":"on");var l=g("layout");r.setAttribute("data-view",l==="auto"?(innerWidth>=1024?"desktop":"mobile"):l);if(/^#[0-9a-fA-F]{6}$/.test(p.accent||""))r.style.setProperty("--accent",p.accent)}catch(e){}`;
