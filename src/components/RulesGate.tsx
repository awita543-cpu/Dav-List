"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { lines, useSiteSettings } from "@/lib/site";

const KEY = "dav-rules-accepted";

function hash(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return String(h);
}

export function RulesGate() {
  const settings = useSiteSettings();
  const version = hash(settings.rules_es + "|" + settings.rules_en);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [atBottom, setAtBottom] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let accepted = "";
    try {
      accepted = localStorage.getItem(KEY) ?? "";
    } catch {}
    if (settings.rules_required === "no") setOpen(false);
    else if (accepted !== version) setOpen(true);
    setReady(true);
  }, [version, settings.rules_required]);

  useEffect(() => {
    const show = () => {
      setAtBottom(false);
      setOpen(true);
    };
    window.addEventListener("dav-show-rules", show);
    return () => window.removeEventListener("dav-show-rules", show);
  }, []);

  const check = useCallback(() => {
    const el = box.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setAtBottom(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setAtBottom(false);
    const id = setTimeout(check, 50);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(id);
      document.body.style.overflow = "";
    };
  }, [open, check, settings.rules_es, settings.rules_en]);

  if (!ready || !open) return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, version);
    } catch {}
    setOpen(false);
  };

  return (
    <div className="rules-overlay" role="dialog" aria-modal="true" aria-labelledby="rules-title">
      <div className="rules-card">
        <div className="eyebrow">DAV LIST</div>
        <h2 id="rules-title">Reglas · Rules</h2>
        <p className="muted rules-hint">Lee hasta el final para continuar. · Read to the bottom to continue.</p>
        <div className="rules-scroll" ref={box} onScroll={check}>
          <h3>🇪🇸 Reglas</h3>
          <ol>{lines(settings.rules_es).map((rule, i) => <li key={i}>{rule}</li>)}</ol>
          <h3>🇬🇧 Rules</h3>
          <ol>{lines(settings.rules_en).map((rule, i) => <li key={i}>{rule}</li>)}</ol>
          <p className="muted rules-end">— Fin de las reglas · End of the rules —</p>
        </div>
        <button className="primary" disabled={!atBottom} onClick={accept}>
          {atBottom ? "He leído y acepto · I have read and accept" : "Desplázate hasta abajo · Scroll to the bottom ↓"}
        </button>
      </div>
    </div>
  );
}
