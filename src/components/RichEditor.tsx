"use client";

import { useRef, useState } from "react";
import { HEX } from "@/lib/perms";
import { Rich } from "@/lib/rich";

const PRESETS = ["#ff3b3b", "#ff9f1c", "#ffd23f", "#77d6a2", "#4cc9f0", "#9b8cff", "#ff6bd6", "#ffffff"];

type RichEditorProps = { value: string; onChange: (value: string) => void; rows?: number };

export function RichEditor({ value, onChange, rows = 6 }: RichEditorProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [color, setColor] = useState("#ff3b3b");

  const wrap = (before: string, after: string, fallback: string) => {
    const element = ref.current;
    if (!element) return;
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const chosen = value.slice(start, end) || fallback;
    onChange(value.slice(0, start) + before + chosen + after + value.slice(end));
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + before.length, start + before.length + chosen.length);
    });
  };

  const paint = () => {
    if (HEX.test(color)) wrap(`{${color}|`, "}", "texto");
  };

  const makeLink = () => {
    const url = (window.prompt("Pega el enlace completo (https://…)") ?? "").trim();
    if (!/^https?:\/\//i.test(url)) return;
    wrap("[", `](${url})`, "texto del enlace");
  };

  return (
    <div>
      <div className="color-row">
        <input type="color" value={HEX.test(color) ? color : "#ffffff"} onChange={(event) => setColor(event.target.value)} aria-label="Color" />
        <input value={color} onChange={(event) => setColor(event.target.value)} maxLength={7} placeholder="#ff3b3b" />
        {PRESETS.map((preset) => (
          <button key={preset} type="button" className="swatch" style={{ background: preset }} onClick={() => setColor(preset)} aria-label={preset} />
        ))}
      </div>
      <div className="action-row">
        <button type="button" className="secondary" onClick={paint}>Pintar el texto seleccionado</button>
        <button type="button" className="secondary" onClick={makeLink}>Convertir en enlace</button>
      </div>
      <textarea ref={ref} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
      <small className="muted">Selecciona un texto y usa los botones. Se guarda así: {"{#ff3b3b|texto}"} para color y [texto](https://enlace) para enlaces.</small>
      <div className="panel credits-box rich-preview">
        {value.split("\n").map((line) => line.trim()).filter(Boolean).map((line, index) => (
          <p key={index}><Rich text={line} /></p>
        ))}
      </div>
    </div>
  );
}
