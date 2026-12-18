"use client";

import { FormEvent, useState } from "react";
import { ImagePicker } from "@/components/ImagePicker";
import { uploadImage } from "@/lib/images";
import { fmtPoints, parsePoints } from "@/lib/points";
import { useSiteSettings } from "@/lib/site";
import type { Completion, Ctx, Player, UnratedLevel } from "./types";

type UnratedTabProps = { ctx: Ctx; levels: UnratedLevel[]; players: Player[]; completions: Completion[] };

export function UnratedTab({ ctx, levels, players, completions }: UnratedTabProps) {
  const settings = useSiteSettings();
  const [name, setName] = useState("");
  const [creator, setCreator] = useState("");
  const [points, setPoints] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const add = (event: FormEvent) => {
    event.preventDefault();
    const value = parsePoints(points || settings.unrated_default_points || "0");
    if (!Number.isFinite(value) || value < 0) return ctx.fail("Los puntos deben ser 0 o más.");
    return ctx.run("unrated-add", async () => {
      const imageUrl = file ? await uploadImage(file, "levels") : null;
      const last = levels.reduce((max, level) => Math.max(max, level.position), 0);
      const { error } = await ctx.db.from("unrated_levels").insert({
        name: name.trim(),
        creator: creator.trim() || null,
        description: description.trim() || null,
        points: value,
        image_url: imageUrl,
        position: last + 1,
      });
      if (error) throw error;
      setName("");
      setCreator("");
      setPoints("");
      setDescription("");
      setFile(null);
      return "Nivel añadido a la lista unrated.";
    });
  };

  const move = (index: number, step: -1 | 1) => {
    const other = levels[index + step];
    const current = levels[index];
    if (!other) return;
    return ctx.run(current.id, async () => {
      const first = await ctx.db.from("unrated_levels").update({ position: other.position }).eq("id", current.id);
      if (first.error) throw first.error;
      const second = await ctx.db.from("unrated_levels").update({ position: current.position }).eq("id", other.id);
      if (second.error) throw second.error;
    });
  };

  const save = (level: UnratedLevel, values: Partial<UnratedLevel>) =>
    ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("unrated_levels").update(values).eq("id", level.id);
      if (error) throw error;
      return "Nivel actualizado.";
    });

  const savePoints = (level: UnratedLevel, text: string) => {
    const value = parsePoints(text);
    if (!Number.isFinite(value) || value < 0) return ctx.fail("Los puntos deben ser 0 o más.");
    if (value === Number(level.points)) return;
    return save(level, { points: value });
  };

  const remove = (level: UnratedLevel) => {
    if (!window.confirm(`¿Quitar "${level.name}" de la lista unrated? Se borran también las completaciones de este nivel.`)) return;
    return ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("unrated_levels").delete().eq("id", level.id);
      if (error) throw error;
      return "Nivel eliminado.";
    });
  };

  const changeImage = (level: UnratedLevel, picked: File | null) => {
    if (!picked) return;
    return ctx.run(level.id, async () => {
      const url = await uploadImage(picked, "levels");
      const { error } = await ctx.db.from("unrated_levels").update({ image_url: url }).eq("id", level.id);
      if (error) throw error;
      return "Imagen actualizada.";
    });
  };

  return (
    <section>
      <div className="section-head">
        <h2>Lista unrated</h2>
        <span>{levels.length} NIVELES SIN RATE</span>
      </div>
      <form className="form-card" onSubmit={add}>
        <div className="admin-grid">
          <div className="field">
            <label>NOMBRE DEL NIVEL *</label>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
          </div>
          <div className="field">
            <label>CREADOR</label>
            <input value={creator} onChange={(e) => setCreator(e.target.value)} maxLength={60} />
          </div>
          <div className="field">
            <label>PUNTOS QUE DA AL COMPLETARLO</label>
            <input type="number" min="0" step="0.01" value={points} onChange={(e) => setPoints(e.target.value)} placeholder={`Por defecto: ${settings.unrated_default_points || "0"}`} />
          </div>
        </div>
        <div className="field">
          <label>DESCRIPCIÓN (opcional)</label>
          <textarea rows={2} maxLength={600} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <ImagePicker label="IMAGEN" file={file} onChange={setFile} />
        <button className="primary" disabled={ctx.busy === "unrated-add"}>Añadir a unrated</button>
      </form>
      <div className="stack">
        {levels.map((level, index) => (
          <LevelCard
            key={level.id}
            ctx={ctx}
            level={level}
            index={index}
            last={index === levels.length - 1}
            players={players}
            completions={completions.filter((item) => item.unrated_id === level.id)}
            onMove={move}
            onSave={save}
            onPoints={savePoints}
            onRemove={remove}
            onImage={changeImage}
          />
        ))}
        {!levels.length && <div className="empty panel">Todavía no hay niveles unrated.</div>}
      </div>
    </section>
  );
}

type LevelCardProps = {
  ctx: Ctx;
  level: UnratedLevel;
  index: number;
  last: boolean;
  players: Player[];
  completions: Completion[];
  onMove: (index: number, step: -1 | 1) => void;
  onSave: (level: UnratedLevel, values: Partial<UnratedLevel>) => void;
  onPoints: (level: UnratedLevel, text: string) => void;
  onRemove: (level: UnratedLevel) => void;
  onImage: (level: UnratedLevel, file: File | null) => void;
};

function LevelCard({ ctx, level, index, last, players, completions, onMove, onSave, onPoints, onRemove, onImage }: LevelCardProps) {
  const settings = useSiteSettings();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [gives, setGives] = useState(settings.default_run_gives_points !== "no");
  const [override, setOverride] = useState("");
  const [video, setVideo] = useState("");
  const canComplete = ctx.can("manage_completions");
  const done = completions.filter((item) => item.status === "approved");
  const doneIds = completions.map((item) => item.player_id);
  const candidates = players.filter((player) => !doneIds.includes(player.id));
  const busy = ctx.busy === level.id;

  const complete = () => {
    if (!pick) return ctx.fail("Elige primero un jugador.");
    const custom = override.trim() ? parsePoints(override) : null;
    if (custom !== null && (!Number.isFinite(custom) || custom < 0)) return ctx.fail("Los puntos deben ser 0 o más.");
    const player = players.find((item) => item.id === pick);
    return ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("completions").insert({
        player_id: pick,
        unrated_id: level.id,
        progress: 100,
        progress_from: 0,
        status: "approved",
        gives_points: gives,
        points_override: gives ? custom : null,
        video_url: video.trim() || null,
        reviewed_at: new Date().toISOString(),
        reviewed_by: ctx.userId,
      });
      if (error) throw error;
      setPick("");
      setOverride("");
      setVideo("");
      const worth = gives ? (custom ?? Number(level.points)) : 0;
      return `${player?.username ?? "El jugador"} completó ${level.name}${worth > 0 ? ` (+${fmtPoints(worth)} pts)` : " (sin puntos)"}.`;
    });
  };

  const uncomplete = (item: Completion) => {
    const player = players.find((entry) => entry.id === item.player_id);
    return ctx.run(level.id, async () => {
      const { error } = await ctx.db.from("completions").delete().eq("id", item.id);
      if (error) throw error;
      return `Se quitó la completación de ${player?.username ?? "un jugador"} en ${level.name}.`;
    });
  };

  return (
    <article className="manage-card">
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="rank">#{index + 1}</span>
        {level.image_url ? <img className="demon-thumb" src={level.image_url} alt="" /> : <span className="avatar-placeholder">◆</span>}
        <span className="manage-title">
          <strong>{level.name}</strong>
          <small className="muted">{level.creator || "Sin creador"} · {fmtPoints(level.points)} pts · {done.length} completaciones</small>
        </span>
        <span className="chevron">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="manage-body">
          <div className="admin-grid">
            <div className="field">
              <label>NOMBRE</label>
              <input defaultValue={level.name} maxLength={100} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== level.name && onSave(level, { name: e.target.value.trim() })} />
            </div>
            <div className="field">
              <label>CREADOR</label>
              <input defaultValue={level.creator ?? ""} maxLength={60} onBlur={(e) => e.target.value.trim() !== (level.creator ?? "") && onSave(level, { creator: e.target.value.trim() || null })} />
            </div>
            <div className="field">
              <label>PUNTOS QUE DA AL COMPLETARLO</label>
              <input type="number" min="0" step="0.01" defaultValue={level.points} onBlur={(e) => onPoints(level, e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label>DESCRIPCIÓN</label>
            <textarea rows={2} maxLength={600} defaultValue={level.description ?? ""} onBlur={(e) => e.target.value.trim() !== (level.description ?? "") && onSave(level, { description: e.target.value.trim() || null })} />
          </div>
          <label className="upload-label">
            Cambiar imagen
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { onImage(level, e.target.files?.[0] ?? null); e.target.value = ""; }} />
          </label>

          <h4>Jugadores que lo completaron ({done.length})</h4>
          <div className="chips">
            {completions.map((item) => {
              const player = players.find((entry) => entry.id === item.player_id);
              return (
                <span className="chip" key={item.id}>
                  {player?.username ?? "Jugador"}
                  {item.gives_points === false ? " · sin puntos" : item.points_override !== null && item.points_override !== undefined ? ` · ${fmtPoints(item.points_override)} pts` : ""}
                  {item.status !== "approved" ? ` · ${item.status === "pending" ? "pendiente" : "rechazada"}` : ""}
                  {canComplete && (
                    <button type="button" aria-label={`Quitar a ${player?.username ?? "jugador"}`} disabled={busy} onClick={() => uncomplete(item)}>
                      ✕
                    </button>
                  )}
                </span>
              );
            })}
            {!completions.length && <span className="muted">Nadie lo ha completado todavía.</span>}
          </div>
          {canComplete && (
            <div className="points-box">
              <div className="field">
                <label>MARCAR COMO COMPLETADO A</label>
                <select value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Elige un jugador…</option>
                  {candidates.map((player) => (
                    <option key={player.id} value={player.id}>{player.username}</option>
                  ))}
                </select>
              </div>
              <label className="check">
                <input type="checkbox" checked={gives} onChange={(e) => setGives(e.target.checked)} />
                Esta completación da puntos
              </label>
              {gives && (
                <div className="field">
                  <label>PUNTOS PARA ESTE JUGADOR (opcional)</label>
                  <input type="number" min="0" step="0.01" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={`Vacío = los del nivel (${fmtPoints(level.points)})`} />
                </div>
              )}
              <div className="field">
                <label>ENLACE DEL VÍDEO (opcional)</label>
                <input type="url" value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://…" />
              </div>
              <button className="secondary" disabled={busy} onClick={complete}>Añadir completación</button>
            </div>
          )}

          <div className="action-row">
            <button className="secondary" disabled={!!ctx.busy || index === 0} onClick={() => onMove(index, -1)}>↑ Subir</button>
            <button className="secondary" disabled={!!ctx.busy || last} onClick={() => onMove(index, 1)}>↓ Bajar</button>
            <button className="danger-btn" disabled={!!ctx.busy} onClick={() => onRemove(level)}>Eliminar nivel</button>
          </div>
        </div>
      )}
    </article>
  );
}
