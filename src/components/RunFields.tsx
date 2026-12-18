"use client";

import { useEffect, useState } from "react";
import { parsePercent, progressError } from "@/lib/progress";
import { supabase } from "@/lib/supabase";

export type LevelSource = "list" | "unrated" | "custom";

export type RunValue = {
  demon_name: string;
  level_source: LevelSource;
  played_from: string;
  played_to: string;
  progress_from: string;
  progress_to: string;
};

export const EMPTY_RUN: RunValue = { demon_name: "", level_source: "list", played_from: "", played_to: "", progress_from: "0", progress_to: "100" };

const today = () => new Date().toISOString().slice(0, 10);

export function validateRun(run: RunValue): string {
  if (!run.demon_name.trim()) return "Elige un nivel o escribe su nombre.";
  const range = progressError(parsePercent(run.progress_from), parsePercent(run.progress_to));
  if (range) return range;
  if (run.played_from && run.played_to && run.played_to < run.played_from) return "La fecha final no puede ser anterior a la inicial.";
  if (run.played_from > today() || run.played_to > today()) return "Las fechas no pueden estar en el futuro.";
  return "";
}

export const runPayload = (run: RunValue) => ({
  demon_name: run.demon_name.trim(),
  level_source: run.level_source,
  played_from: run.played_from || null,
  played_to: run.played_to || null,
  progress_from: parsePercent(run.progress_from),
  progress_to: parsePercent(run.progress_to),
});

type RunFieldsProps = { value: RunValue; onChange: (next: RunValue) => void };

export function RunFields({ value, onChange }: RunFieldsProps) {
  const [listed, setListed] = useState<string[]>([]);
  const [unrated, setUnrated] = useState<string[]>([]);
  const [custom, setCustom] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    Promise.all([
      supabase.from("demons").select("name").eq("is_active", true).order("position"),
      supabase.from("unrated_levels").select("name").order("position"),
    ]).then(([demons, rest]) => {
      setListed(((demons.data ?? []) as { name: string }[]).map((row) => row.name));
      setUnrated(((rest.data ?? []) as { name: string }[]).map((row) => row.name));
    });
  }, []);

  useEffect(() => {
    if (value.level_source !== "custom") setCustom(false);
  }, [value.level_source]);

  const selected = custom ? "__custom" : value.demon_name ? `${value.level_source}:${value.demon_name}` : "";

  const pick = (raw: string) => {
    if (raw === "__custom") {
      setCustom(true);
      onChange({ ...value, demon_name: "", level_source: "custom" });
      return;
    }
    setCustom(false);
    if (!raw) return onChange({ ...value, demon_name: "", level_source: "list" });
    const split = raw.indexOf(":");
    onChange({ ...value, level_source: raw.slice(0, split) as LevelSource, demon_name: raw.slice(split + 1) });
  };

  return (
    <>
      <div className="field">
        <label>NIVEL COMPLETADO *</label>
        <select value={selected} onChange={(event) => pick(event.target.value)} required>
          <option value="">Elige un nivel…</option>
          {!!listed.length && (
            <optgroup label="Demon List">
              {listed.map((name) => <option key={`l-${name}`} value={`list:${name}`}>{name}</option>)}
            </optgroup>
          )}
          {!!unrated.length && (
            <optgroup label="Unrated">
              {unrated.map((name) => <option key={`u-${name}`} value={`unrated:${name}`}>{name}</option>)}
            </optgroup>
          )}
          <option value="__custom">Otro nivel (no está en la lista)</option>
        </select>
        {custom && (
          <input
            value={value.demon_name}
            onChange={(event) => onChange({ ...value, demon_name: event.target.value })}
            maxLength={100}
            required
            placeholder="Nombre del nivel"
          />
        )}
      </div>
      <div className="field">
        <label>PORCENTAJE DESDE EL QUE EMPEZASTE *</label>
        <input type="number" min={0} max={99} step={1} inputMode="decimal" required value={value.progress_from} onChange={(event) => onChange({ ...value, progress_from: event.target.value })} />
      </div>
      <div className="field">
        <label>PORCENTAJE HASTA EL QUE LLEGASTE *</label>
        <input type="number" min={1} max={100} step={1} inputMode="decimal" required value={value.progress_to} onChange={(event) => onChange({ ...value, progress_to: event.target.value })} />
        <small className="muted">Run completa: de 0 a 100. Con menos de 100 no se suman los puntos del nivel.</small>
      </div>
      <div className="field">
        <label>RUN HECHA DESDE (OPCIONAL)</label>
        <input type="date" max={today()} value={value.played_from} onChange={(event) => onChange({ ...value, played_from: event.target.value })} />
      </div>
      <div className="field">
        <label>RUN HECHA HASTA (OPCIONAL)</label>
        <input type="date" min={value.played_from || undefined} max={today()} value={value.played_to} onChange={(event) => onChange({ ...value, played_to: event.target.value })} />
      </div>
    </>
  );
}
