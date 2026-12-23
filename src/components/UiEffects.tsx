"use client";

import { useEffect } from "react";
import { applyPrefs, PREFS_EVENT, readPrefs } from "@/lib/prefs";
import { playSound } from "@/lib/sound";

const CLICKABLE = "button,a[href],[role=tab],[role=switch],[role=button],summary,select,input[type=checkbox],input[type=radio],.clickable,.tab,.theme-tile,.chip,label.upload-label";
const RIPPLE = "button,.tab,.nav a,.more-btn,.theme-tile,.seg button";

export function UiEffects() {
  useEffect(() => {
    applyPrefs(readPrefs());
    const sync = () => applyPrefs(readPrefs());
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener("resize", sync);

    const clock = setInterval(sync, 300000);

    const onExternal = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[target="_blank"]') as HTMLAnchorElement | null;
      if (!link || !readPrefs().confirmExternal) return;
      if (!window.confirm(`Vas a abrir un enlace externo:\n${link.href}\n\n¿Continuar?`)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const el = target?.closest?.(CLICKABLE) as HTMLElement | null;
      if (!el || (el as HTMLButtonElement).disabled || el.closest(".no-sound")) return;
      const role = el.getAttribute("role");
      if (role === "tab" || el.classList.contains("tab")) playSound("tab");
      else if (role === "switch" || (el as HTMLInputElement).type === "checkbox") playSound("toggle");
      else playSound("click");

      const prefs = readPrefs();
      if (prefs.ripple && prefs.anim !== "off") {
        const host = el.closest(RIPPLE) as HTMLElement | null;
        if (host && !host.classList.contains("modal-close")) {
          const rect = host.getBoundingClientRect();
          const size = Math.max(rect.width, rect.height) * 1.6;
          const dot = document.createElement("span");
          dot.className = "fx-ripple";
          dot.style.width = dot.style.height = `${size}px`;
          dot.style.left = `${event.clientX - rect.left - size / 2}px`;
          dot.style.top = `${event.clientY - rect.top - size / 2}px`;
          host.appendChild(dot);
          setTimeout(() => dot.remove(), 650);
        }
      }
    };

    const lastHover = { el: null as Element | null };
    const onOver = (event: MouseEvent) => {
      if (!readPrefs().hoverSound) return;
      const el = (event.target as Element | null)?.closest?.("button,a[href],.tab,.clickable");
      if (el && el !== lastHover.el) {
        lastHover.el = el;
        playSound("hover");
      }
    };

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        mutation.addedNodes.forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          if (node.classList.contains("toast")) playSound(node.classList.contains("error") ? "error" : "success");
          else if (node.classList.contains("modal-backdrop")) playSound("open");
        });
        mutation.removedNodes.forEach((node) => {
          if (node instanceof HTMLElement && node.classList.contains("modal-backdrop")) playSound("close");
        });
      }
    });
    observer.observe(document.body, { childList: true });
    document.addEventListener("click", onExternal, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("mouseover", onOver, true);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener("resize", sync);
      clearInterval(clock);
      document.removeEventListener("click", onExternal, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("mouseover", onOver, true);
      observer.disconnect();
    };
  }, []);
  return null;
}
