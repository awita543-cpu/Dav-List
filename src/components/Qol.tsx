"use client";

import { useEffect, useState } from "react";
import { usePrefs } from "@/lib/prefs";

export function Qol() {
  const [top, setTop] = useState(false);
  const [offline, setOffline] = useState(false);
  const [back, setBack] = useState(false);
  const prefs = usePrefs();

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setTop(window.scrollY > 600));
    };
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      setBack(true);
      setTimeout(() => setBack(false), 2500);
    };
    setOffline(!navigator.onLine);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return (
    <>
      {prefs.netToast && (offline || back) && <div className={`net-toast${offline ? " off" : ""}`} role="status">{offline ? "Sin conexión. Reintentaremos al volver." : "Conexión recuperada."}</div>}
      <div className="qol-dock no-sound">
        {prefs.quickSearch && <button type="button" className="qol-btn" aria-label="Búsqueda rápida" title="Búsqueda rápida (Ctrl+K o /)" onClick={() => window.dispatchEvent(new Event("dav-quicknav"))}>⌕</button>}
        {prefs.quickTop && top && <button type="button" className="qol-btn" aria-label="Volver arriba" title="Volver arriba" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>↑</button>}
      </div>
    </>
  );
}
