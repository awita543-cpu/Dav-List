"use client";

import { useEffect, useState } from "react";
import { isTheme, THEME_EVENT, THEME_KEY, type ThemeId } from "./themes";

function read(): ThemeId | null {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function apply(id: ThemeId | null) {
  const root = document.documentElement;
  if (id) root.setAttribute("data-theme", id);
  else root.removeAttribute("data-theme");
}

export function setTheme(id: ThemeId | null) {
  apply(id);
  try {
    if (id) localStorage.setItem(THEME_KEY, id);
    else localStorage.removeItem(THEME_KEY);
  } catch {}
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useTheme(): ThemeId | null {
  const [theme, setCurrent] = useState<ThemeId | null>(null);
  useEffect(() => {
    const sync = () => {
      const saved = read();
      apply(saved);
      setCurrent(saved);
    };
    sync();
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return theme;
}
