"use client";

import { HEX } from "@/lib/perms";

type ColorFieldProps = { label: string; value: string; onChange: (value: string) => void };

const PRESETS = ["#ff3b3b", "#ff9f1c", "#ffd23f", "#77d6a2", "#4cc9f0", "#9b8cff", "#ff6bd6", "#ffffff"];

export function ColorField({ label, value, onChange }: ColorFieldProps) {
  const valid = HEX.test(value);
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="color-row">
        <input type="color" value={valid ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} aria-label={label} />
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="#ff3b3b (vacío = normal)" maxLength={7} />
        {PRESETS.map((color) => (
          <button key={color} type="button" className="swatch" style={{ background: color }} onClick={() => onChange(color)} aria-label={color} />
        ))}
        {value && <button type="button" className="secondary" onClick={() => onChange("")}>Quitar</button>}
      </div>
    </div>
  );
}
