"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { THEMES } from "@/lib/themes";
import { setTheme, useTheme } from "@/lib/useTheme";
import { Modal } from "./Modal";

export function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const theme = useTheme();
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button type="button" className="settings-fab" aria-label="Ajustes" title="Ajustes" onClick={() => setOpen(true)}>
        {"\u2699\uFE0E"}
      </button>
      <Modal open={open} onClose={close} label="Ajustes">
        <div className="settings-body">
          <div className="eyebrow">AJUSTES</div>
          <h2>Tema de color</h2>
          <p className="muted">Elige el color de la página. Se guarda en este dispositivo y solo lo ves tú.</p>
          <div className="theme-grid">
            {THEMES.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={theme === item.id}
                className={`theme-tile${item.id === "red" ? " featured" : ""}${theme === item.id ? " on" : ""}`}
                style={{ "--tile": item.color } as CSSProperties}
                onClick={() => setTheme(item.id)}
              >
                <span className="theme-dot" />
                <span className="theme-name">{item.label}</span>
                {item.id === "red" && <span className="theme-tag">Destacado</span>}
                {item.id === "purple" && <span className="theme-tag soft">Original</span>}
                {theme === item.id && <span className="theme-check">✓</span>}
              </button>
            ))}
          </div>
          {theme && (
            <button type="button" className="secondary" onClick={() => setTheme(null)}>
              Usar el color del sitio
            </button>
          )}
        </div>
      </Modal>
    </>
  );
}
