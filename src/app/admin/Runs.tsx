"use client";

import { useEffect, useMemo, useState } from "react";
import { DIFFICULTIES, diffInfo } from "@/lib/difficulty";
import { safeColor } from "@/lib/perms";
import { fmtPercent, parsePercent, progressError } from "@/lib/progress";
import type { Completion, Ctx, Demon, Player } from "./types";

const STATUSES = [
  { value: "approved", label: "Aprobada" },
  { value: "pending", label: "Pendiente" },
  { value: "rejected", label: "Rechazada" },
];

const order = (value?: string | null) => DIFFICULTIES.findIndex((item) => item.value === value);

const sortDemons = (list: Demon[]) =>
  [...list].sort((a, b) => order(a.difficulty) - order(b.difficulty) || a.position - b.position);

type PlayerRunsProps = { ctx: Ctx; player: Player; demons: Demon[]; runs: Completion[] };

export function PlayerRuns({ ctx, player, demons, runs }: PlayerRunsProps) {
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
          <RunEditor key={run.id} ctx={ctx} player={player} run={run} demons={demons} taken={own.filter((item) => item.id !== run.id).map((item) => item.demon_id)} canEdit={canEdit} />
        ))}
        {!own.length && <span className="muted">Este jugador todavía no tiene runs.</span>}
      </div>
      {canEdit && <AddRun ctx={ctx} player={player} demons={demons} taken={own.map((item) => item.demon_id)} />}
    </>
  );
}

type RunEditorProps = { ctx: Ctx; player: Player; run: Completion; demons: Demon[]; taken: string[]; canEdit: boolean };

function RunEditor({ ctx, player, run, demons, taken, canEdit }: RunEditorProps) {
  const [open, setOpen] = useState(false);
  const [demonId, setDemonId] = useState(run.demon_id);
  const [from, setFrom] = useState(String(run.progress_from));
  const [to, setTo] = useState(String(run.progress));
  const [status, setStatus] = useState(run.status);
  const [video, setVideo] = useState(run.video_url ?? "");
  const [playedFrom, setPlayedFrom] = useState(run.played_from ?? "");
  const [playedTo, setPlayedTo] = useState(run.played_to ?? "");
  const busy = ctx.busy === run.id;
  const demon = demons.find((item) => item.id === run.demon_id);
  const options = useMemo(() => sortDemons(demons.filter((item) => !taken.includes(item.id))), [demons, taken]);

  useEffect(() => {
    setDemonId(run.demon_id);
    setFrom(String(run.progress_from));
    setTo(String(run.progress));
    setStatus(run.status);
    setVideo(run.video_url ?? "");
    setPlayedFrom(run.played_from ?? "");
    setPlayedTo(run.played_to ?? "");
  }, [run.demon_id, run.progress_from, run.progress, run.status, run.video_url, run.played_from, run.played_to]);

  const save = () => {
    const a = parsePercent(from);
    const b = parsePercent(to);
    const invalid = progressError(a, b);
    if (invalid) return ctx.fail(invalid);
    if (playedFrom && playedTo && playedTo < playedFrom) return ctx.fail("La fecha final no puede ser anterior a la inicial.");
    return ctx.run(run.id, async () => {
      const { error } = await ctx.db
        .from("completions")
        .update({
          demon_id: demonId,
          progress: b,
          progress_from: a,
          status,
          video_url: video.trim() || null,
          played_from: playedFrom || null,
          played_to: playedTo || null,
          reviewed_at: new Date().toISOString(),
          reviewed_by: ctx.userId,
        })
        .eq("id", run.id);
      if (error) throw error;
      return `Run de ${player.username} actualizada.`;
    });
  };

  const remove = () => {
    if (!window.confirm(`¿Borrar la run de ${player.username} en ${demon?.name ?? "este nivel"}?`)) return;
    return ctx.run(run.id, async () => {
      const { error } = await ctx.db.from("completions").delete().eq("id", run.id);
      if (error) throw error;
      return `Run de ${player.username} en ${demon?.name ?? "un nivel"} borrada.`;
    });
  };

  return (
    <div className="run-edit">
      <button type="button" className="run-edit-head" onClick={() => setOpen(!open)}>
        <strong style={{ color: safeColor(demon?.name_color) }}>{demon?.name ?? "Nivel eliminado"}</strong>
        <span className="points">{fmtPercent(run.progress_from)} → {fmtPercent(run.progress)}</span>
        <span className={`badge${run.status === "rejected" ? " danger" : ""}`}>{(STATUSES.find((item) => item.value === run.status)?.label ?? run.status).toUpperCase()}</span>
        <span className="chevron">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="run-edit-body">
          {canEdit ? (
            <>
              <div className="field">
                <label>NIVEL DE LA RUN</label>
                <select value={demonId} onChange={(event) => setDemonId(event.target.value)}>
                  {options.map((item) => (
                    <option key={item.id} value={item.id}>{item.name} · {diffInfo(item.difficulty).label}</option>
                  ))}
                </select>
              </div>
              <div className="admin-grid">
                <div className="field">
                  <label>DESDE (%)</label>
                  <input type="number" min="0" max="99" step="1" value={from} onChange={(event) => setFrom(event.target.value)} />
                </div>
                <div className="field">
                  <label>HASTA (%)</label>
                  <input type="number" min="1" max="100" step="1" value={to} onChange={(event) => setTo(event.target.value)} />
                </div>
                <div className="field">
                  <label>ESTADO</label>
                  <select value={status} onChange={(event) => setStatus(event.target.value)}>
                    {STATUSES.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>ENLACE DEL VÍDEO</label>
                  <input type="url" value={video} onChange={(event) => setVideo(event.target.value)} placeholder="https://…" />
                </div>
                <div className="field">
                  <label>RUN HECHA DESDE</label>
                  <input type="date" value={playedFrom} onChange={(event) => setPlayedFrom(event.target.value)} />
                </div>
                <div className="field">
                  <label>RUN HECHA HASTA</label>
                  <input type="date" min={playedFrom || undefined} value={playedTo} onChange={(event) => setPlayedTo(event.target.value)} />
                </div>
              </div>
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

type AddRunProps = { ctx: Ctx; player: Player; demons: Demon[]; taken: string[] };

function AddRun({ ctx, player, demons, taken }: AddRunProps) {
  const [demonId, setDemonId] = useState("");
  const [from, setFrom] = useState("0");
  const [to, setTo] = useState("100");
  const [status, setStatus] = useState("approved");
  const [video, setVideo] = useState("");
  const [playedFrom, setPlayedFrom] = useState("");
  const [playedTo, setPlayedTo] = useState("");
  const busy = ctx.busy === `add-run-${player.id}`;
  const options = useMemo(() => sortDemons(demons.filter((item) => !taken.includes(item.id))), [demons, taken]);

  const add = () => {
    if (!demonId) return ctx.fail("Elige el nivel de la run.");
    const a = parsePercent(from);
    const b = parsePercent(to);
    const invalid = progressError(a, b);
    if (invalid) return ctx.fail(invalid);
    if (playedFrom && playedTo && playedTo < playedFrom) return ctx.fail("La fecha final no puede ser anterior a la inicial.");
    return ctx.run(`add-run-${player.id}`, async () => {
      const { error } = await ctx.db.from("completions").insert({
        player_id: player.id,
        demon_id: demonId,
        progress: b,
        progress_from: a,
        status,
        video_url: video.trim() || null,
        played_from: playedFrom || null,
        played_to: playedTo || null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: ctx.userId,
      });
      if (error) throw error;
      setDemonId("");
      setFrom("0");
      setTo("100");
      setVideo("");
      setPlayedFrom("");
      setPlayedTo("");
      return `Run añadida a ${player.username}.`;
    });
  };

  return (
    <div className="run-add">
      <h4>Añadir run</h4>
      <div className="field">
        <label>NIVEL</label>
        <select value={demonId} onChange={(event) => setDemonId(event.target.value)}>
          <option value="">Elige un nivel…</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>{item.name} · {diffInfo(item.difficulty).label}</option>
          ))}
        </select>
      </div>
      <div className="admin-grid">
        <div className="field">
          <label>DESDE (%)</label>
          <input type="number" min="0" max="99" step="1" value={from} onChange={(event) => setFrom(event.target.value)} />
        </div>
        <div className="field">
          <label>HASTA (%)</label>
          <input type="number" min="1" max="100" step="1" value={to} onChange={(event) => setTo(event.target.value)} />
        </div>
        <div className="field">
          <label>ESTADO</label>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            {STATUSES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>ENLACE DEL VÍDEO</label>
          <input type="url" value={video} onChange={(event) => setVideo(event.target.value)} placeholder="https://…" />
        </div>
        <div className="field">
          <label>RUN HECHA DESDE</label>
          <input type="date" value={playedFrom} onChange={(event) => setPlayedFrom(event.target.value)} />
        </div>
        <div className="field">
          <label>RUN HECHA HASTA</label>
          <input type="date" min={playedFrom || undefined} value={playedTo} onChange={(event) => setPlayedTo(event.target.value)} />
        </div>
      </div>
      <button className="secondary" disabled={busy} onClick={add}>{busy ? "Añadiendo…" : "Añadir run"}</button>
    </div>
  );
}
