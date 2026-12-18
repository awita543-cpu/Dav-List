"use client";

import { useEffect, useMemo, useState } from "react";
import { DIFFICULTIES, diffInfo, unratedInfo } from "@/lib/difficulty";
import { safeColor } from "@/lib/perms";
import { fmtPoints, parsePoints } from "@/lib/points";
import { fmtPercent, parsePercent, progressError } from "@/lib/progress";
import { useSiteSettings } from "@/lib/site";
import type { Completion, Ctx, Demon, Player, UnratedLevel } from "./types";

const STATUSES = [
  { value: "approved", label: "Aprobada" },
  { value: "pending", label: "Pendiente" },
  { value: "rejected", label: "Rechazada" },
];

const order = (value?: string | null) => DIFFICULTIES.findIndex((item) => item.value === value);

const sortDemons = (list: Demon[]) =>
  [...list].sort((a, b) => order(a.difficulty) - order(b.difficulty) || a.position - b.position);

const keyOf = (run: { demon_id: string | null; unrated_id: string | null }) => (run.demon_id ? `d:${run.demon_id}` : `u:${run.unrated_id}`);

const columnsOf = (level: string) => {
  const id = level.slice(2);
  return level.startsWith("d:") ? { demon_id: id, unrated_id: null } : { demon_id: null, unrated_id: id };
};

type Form = {
  level: string;
  from: string;
  to: string;
  status: string;
  video: string;
  playedFrom: string;
  playedTo: string;
  gives: boolean;
  override: string;
};

const formOf = (run: Completion): Form => ({
  level: keyOf(run),
  from: String(run.progress_from),
  to: String(run.progress),
  status: run.status,
  video: run.video_url ?? "",
  playedFrom: run.played_from ?? "",
  playedTo: run.played_to ?? "",
  gives: run.gives_points !== false,
  override: run.points_override === null || run.points_override === undefined ? "" : String(run.points_override),
});

const formError = (form: Form): string => {
  if (!form.level) return "Elige el nivel de la run.";
  const invalid = progressError(parsePercent(form.from), parsePercent(form.to));
  if (invalid) return invalid;
  if (form.playedFrom && form.playedTo && form.playedTo < form.playedFrom) return "La fecha final no puede ser anterior a la inicial.";
  if (form.gives && form.override.trim()) {
    const value = parsePoints(form.override);
    if (!Number.isFinite(value) || value < 0) return "Los puntos de la run deben ser 0 o más.";
  }
  return "";
};

const rowOf = (form: Form, ctx: Ctx) => ({
  ...columnsOf(form.level),
  progress: parsePercent(form.to),
  progress_from: parsePercent(form.from),
  status: form.status,
  video_url: form.video.trim() || null,
  played_from: form.playedFrom || null,
  played_to: form.playedTo || null,
  gives_points: form.gives,
  points_override: form.gives && form.override.trim() ? parsePoints(form.override) : null,
  reviewed_at: new Date().toISOString(),
  reviewed_by: ctx.userId,
});

type RunFormProps = {
  form: Form;
  onChange: (next: Form) => void;
  demons: Demon[];
  unrated: UnratedLevel[];
  taken: string[];
};

function RunForm({ form, onChange, demons, unrated, taken }: RunFormProps) {
  const sorted = useMemo(() => sortDemons(demons), [demons]);
  const available = (key: string) => key === form.level || !taken.includes(key);
  const levelPoints = form.level.startsWith("d:")
    ? Number(demons.find((item) => `d:${item.id}` === form.level)?.points ?? 0)
    : Number(unrated.find((item) => `u:${item.id}` === form.level)?.points ?? 0);
  const set = (patch: Partial<Form>) => onChange({ ...form, ...patch });
  const full = Number(form.to) >= 100;
  const earned = form.override.trim() ? parsePoints(form.override) : levelPoints;

  return (
    <>
      <div className="field">
        <label>NIVEL DE LA RUN</label>
        <select value={form.level} onChange={(event) => set({ level: event.target.value })}>
          <option value="">Elige un nivel…</option>
          <optgroup label="Demon List">
            {sorted.filter((item) => available(`d:${item.id}`)).map((item) => (
              <option key={item.id} value={`d:${item.id}`}>{item.name} · {diffInfo(item.difficulty).label} · {fmtPoints(item.points)} pts</option>
            ))}
          </optgroup>
          {!!unrated.length && (
            <optgroup label="Sin rate (Unrated)">
              {unrated.filter((item) => available(`u:${item.id}`)).map((item) => (
                <option key={item.id} value={`u:${item.id}`}>{item.name} · {unratedInfo.label} · {fmtPoints(item.points)} pts</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      <div className="admin-grid">
        <div className="field">
          <label>EMPEZÓ EN (%)</label>
          <input type="number" min="0" max="99" step="1" value={form.from} onChange={(event) => set({ from: event.target.value })} />
        </div>
        <div className="field">
          <label>LLEGÓ A (%)</label>
          <input type="number" min="1" max="100" step="1" value={form.to} onChange={(event) => set({ to: event.target.value })} />
        </div>
        <div className="field">
          <label>ESTADO</label>
          <select value={form.status} onChange={(event) => set({ status: event.target.value })}>
            {STATUSES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>ENLACE DEL VÍDEO</label>
          <input type="url" value={form.video} onChange={(event) => set({ video: event.target.value })} placeholder="https://…" />
        </div>
        <div className="field">
          <label>RUN HECHA DESDE</label>
          <input type="date" value={form.playedFrom} onChange={(event) => set({ playedFrom: event.target.value })} />
        </div>
        <div className="field">
          <label>RUN HECHA HASTA</label>
          <input type="date" min={form.playedFrom || undefined} value={form.playedTo} onChange={(event) => set({ playedTo: event.target.value })} />
        </div>
      </div>
      <div className="points-box">
        <label className="check">
          <input type="checkbox" checked={form.gives} onChange={(event) => set({ gives: event.target.checked })} />
          Esta run da puntos al jugador
        </label>
        {form.gives ? (
          <div className="field">
            <label>PUNTOS DE ESTA RUN (opcional)</label>
            <input type="number" min="0" step="0.01" value={form.override} onChange={(event) => set({ override: event.target.value })} placeholder={form.level ? `Vacío = los del nivel (${fmtPoints(levelPoints)})` : "Vacío = los del nivel"} />
          </div>
        ) : null}
        <span className="points-note">
          {!form.gives
            ? "La run se ve en el perfil del jugador pero no suma ningún punto."
            : !full
              ? "Con menos de 100% la run se ve en el perfil pero no suma puntos."
              : form.status !== "approved"
                ? "Solo suma puntos cuando el estado es Aprobada."
                : `Esta run sumará ${fmtPoints(Number.isFinite(earned) ? earned : levelPoints)} puntos.`}
        </span>
      </div>
    </>
  );
}

type PlayerRunsProps = { ctx: Ctx; player: Player; demons: Demon[]; unrated: UnratedLevel[]; runs: Completion[] };

export function PlayerRuns({ ctx, player, demons, unrated, runs }: PlayerRunsProps) {
  const own = useMemo(
    () => runs.filter((item) => item.player_id === player.id).sort((a, b) => Number(b.progress) - Number(a.progress)),
    [runs, player.id],
  );
  const canEdit = ctx.can("manage_completions");

  return (
    <>
      <h4>Runs ({own.length})</h4>
      <div className="run-edit-list">
        {own.map((run) => (
          <RunEditor key={run.id} ctx={ctx} player={player} run={run} demons={demons} unrated={unrated} taken={own.filter((item) => item.id !== run.id).map(keyOf)} canEdit={canEdit} />
        ))}
        {!own.length && <span className="muted">Este jugador todavía no tiene runs.</span>}
      </div>
      {canEdit && <AddRun ctx={ctx} player={player} demons={demons} unrated={unrated} taken={own.map(keyOf)} />}
    </>
  );
}

type RunEditorProps = { ctx: Ctx; player: Player; run: Completion; demons: Demon[]; unrated: UnratedLevel[]; taken: string[]; canEdit: boolean };

function RunEditor({ ctx, player, run, demons, unrated, taken, canEdit }: RunEditorProps) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(formOf(run));
  const busy = ctx.busy === run.id;
  const demon = demons.find((item) => item.id === run.demon_id);
  const level = demon ?? unrated.find((item) => item.id === run.unrated_id);

  useEffect(() => {
    setForm(formOf(run));
  }, [run.demon_id, run.unrated_id, run.progress_from, run.progress, run.status, run.video_url, run.played_from, run.played_to, run.gives_points, run.points_override]);

  const save = () => {
    const invalid = formError(form);
    if (invalid) return ctx.fail(invalid);
    return ctx.run(run.id, async () => {
      const { error } = await ctx.db.from("completions").update(rowOf(form, ctx)).eq("id", run.id);
      if (error) throw error;
      return `Run de ${player.username} actualizada.`;
    });
  };

  const remove = () => {
    if (!window.confirm(`¿Borrar la run de ${player.username} en ${level?.name ?? "este nivel"}?`)) return;
    return ctx.run(run.id, async () => {
      const { error } = await ctx.db.from("completions").delete().eq("id", run.id);
      if (error) throw error;
      return `Run de ${player.username} en ${level?.name ?? "un nivel"} borrada.`;
    });
  };

  return (
    <div className="run-edit">
      <button type="button" className="run-edit-head" onClick={() => setOpen(!open)}>
        <strong style={{ color: safeColor(demon?.name_color) }}>{level?.name ?? "Nivel eliminado"}</strong>
        {!demon && <span className="diff-badge" style={{ color: unratedInfo.color, borderColor: unratedInfo.color }}>{unratedInfo.label}</span>}
        <span className="points">{fmtPercent(run.progress_from)} → {fmtPercent(run.progress)}</span>
        {run.gives_points === false && <span className="badge">SIN PUNTOS</span>}
        <span className={`badge${run.status === "rejected" ? " danger" : ""}`}>{(STATUSES.find((item) => item.value === run.status)?.label ?? run.status).toUpperCase()}</span>
        <span className="chevron">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="run-edit-body">
          {canEdit ? (
            <>
              <RunForm form={form} onChange={setForm} demons={demons} unrated={unrated} taken={taken} />
              <div className="action-row">
                <button className="primary" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar run"}</button>
                <button className="danger-btn" disabled={busy} onClick={remove}>Borrar run</button>
              </div>
            </>
          ) : (
            <p className="muted help">🔒 No tienes permiso para editar runs.</p>
          )}
        </div>
      )}
    </div>
  );
}

type AddRunProps = { ctx: Ctx; player: Player; demons: Demon[]; unrated: UnratedLevel[]; taken: string[] };

function AddRun({ ctx, player, demons, unrated, taken }: AddRunProps) {
  const settings = useSiteSettings();
  const blank = (): Form => ({ level: "", from: "0", to: "100", status: "approved", video: "", playedFrom: "", playedTo: "", gives: settings.default_run_gives_points !== "no", override: "" });
  const [form, setForm] = useState<Form>(blank);
  const busy = ctx.busy === `add-run-${player.id}`;

  const add = () => {
    const invalid = formError(form);
    if (invalid) return ctx.fail(invalid);
    return ctx.run(`add-run-${player.id}`, async () => {
      const { error } = await ctx.db.from("completions").insert({ player_id: player.id, ...rowOf(form, ctx) });
      if (error) throw error;
      setForm(blank());
      return `Run añadida a ${player.username}.`;
    });
  };

  return (
    <div className="run-add">
      <h4>Añadir run</h4>
      <RunForm form={form} onChange={setForm} demons={demons} unrated={unrated} taken={taken} />
      <button className="secondary" disabled={busy} onClick={add}>{busy ? "Añadiendo…" : "Añadir run"}</button>
    </div>
  );
}
