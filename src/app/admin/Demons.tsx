"use client";

import { useEffect, useMemo, useState } from "react";
import { ColorField } from "@/components/ColorField";
import { ImagePicker } from "@/components/ImagePicker";
import { DIFFICULTIES, diffInfo } from "@/lib/difficulty";
import { uploadImage } from "@/lib/images";
import { banActive, safeColor } from "@/lib/perms";
import { fmtPoints, parsePoints } from "@/lib/points";
import type { Completion, Ctx, Demon, Player } from "./types";

type DemonsTabProps = { ctx: Ctx; demons: Demon[]; players: Player[]; completions: Completion[] };

export function DemonsTab({ ctx, demons, players, completions }: DemonsTabProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const order = (value?: string | null) => DIFFICULTIES.findIndex((item) => item.value === value);
  const visible = demons
    .filter(
      (demon) =>
        demon.name.toLowerCase().includes(query.trim().toLowerCase()) && (filter === "all" || demon.difficulty === filter),
    )
    .sort((a, b) => order(a.difficulty) - order(b.difficulty) || a.position - b.position);

  return (
    <section>
      <div className="section-head">
        <h2>Demon List</h2>
        <span>{demons.length} NIVELES</span>
      </div>
      <div className="field">
        <input placeholder="Buscar nivel…" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="tabs">
        <button type="button" className={`tab${filter === "all" ? " on" : ""}`} onClick={() => setFilter("all")}>
          Todas ({demons.length})
        </button>
        {DIFFICULTIES.map((item) => (
          <button
            type="button"
            key={item.value}
            className={`tab${filter === item.value ? " on" : ""}`}
            onClick={() => setFilter(item.value)}
          >
            {item.label} ({demons.filter((demon) => demon.difficulty === item.value).length})
          </button>
        ))}
      </div>
      <div className="stack">
        {visible.map((demon) => (
          <DemonCard
            key={demon.id}
            ctx={ctx}
            demon={demon}
            players={players}
            completerIds={completions.filter((item) => item.demon_id === demon.id).map((item) => item.player_id)}
          />
        ))}
        {!visible.length && <div className="empty panel">No hay niveles.</div>}
      </div>
      <p className="muted help">
        Cada lista (Extreme, Insane, Hard, Medium, Easy) tiene su propio Top 1. Al mover un nivel de puesto, los demás de esa misma lista suben o bajan solos. Cambiar los puntos de un nivel recalcula a todos sus
        completadores.
      </p>
    </section>
  );
}

type DemonCardProps = { ctx: Ctx; demon: Demon; players: Player[]; completerIds: string[] };

function DemonCard({ ctx, demon, players, completerIds }: DemonCardProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(demon.name);
  const [creator, setCreator] = useState(demon.creator ?? "");
  const [points, setPoints] = useState(String(demon.points));
  const [position, setPosition] = useState(String(demon.position));
  const [active, setActive] = useState(demon.is_active);
  const [file, setFile] = useState<File | null>(null);
  const [pick, setPick] = useState("");
  const [nameColor, setNameColor] = useState(demon.name_color ?? "");
  const [creatorColor, setCreatorColor] = useState(demon.creator_color ?? "");
  const [description, setDescription] = useState(demon.description ?? "");
  const [difficulty, setDifficulty] = useState(demon.difficulty ?? "extreme");
  const busy = ctx.busy === demon.id;
  const canEdit = ctx.can("edit_demons");
  const canComplete = ctx.can("manage_completions");

  useEffect(() => {
    setName(demon.name);
    setCreator(demon.creator ?? "");
    setPoints(String(demon.points));
    setPosition(String(demon.position));
    setActive(demon.is_active);
    setNameColor(demon.name_color ?? "");
    setCreatorColor(demon.creator_color ?? "");
    setDescription(demon.description ?? "");
    setDifficulty(demon.difficulty ?? "extreme");
  }, [demon.name, demon.creator, demon.points, demon.position, demon.is_active, demon.name_color, demon.creator_color, demon.description, demon.difficulty]);

  const completers = useMemo(
    () => players.filter((player) => completerIds.includes(player.id)),
    [players, completerIds],
  );
  const candidates = useMemo(
    () => players.filter((player) => !banActive(player) && !completerIds.includes(player.id)),
    [players, completerIds],
  );

  const save = () => {
    const title = name.trim();
    const value = parsePoints(points);
    const target = Math.floor(Number(position));
    if (!title) return ctx.fail("El nombre del nivel no puede quedar vacío.");
    if (!Number.isFinite(value) || value < 0) return ctx.fail("Los puntos deben ser un número igual o mayor que cero (hasta 2 decimales).");
    if (!Number.isFinite(target) || target < 1) return ctx.fail("La posición debe ser 1 o mayor.");
    return ctx.run(demon.id, async () => {
      const image = file ? await uploadImage(file, "levels") : demon.image_url;
      const { error } = await ctx.db
        .from("demons")
        .update({
          name: title,
          creator: creator.trim() || null,
          points: value,
          is_active: active,
          image_url: image,
          name_color: safeColor(nameColor) ?? null,
          creator_color: safeColor(creatorColor) ?? null,
          description: description.trim() || null,
          difficulty,
        })
        .eq("id", demon.id);
      if (error) throw error;
      if (target !== demon.position) {
        const moved = await ctx.db.rpc("demon_move", { p_id: demon.id, p_position: target });
        if (moved.error) throw moved.error;
      }
      setFile(null);
      return "Nivel actualizado.";
    });
  };

  const moveTo = (value: string) => {
    setDifficulty(value);
    if (value === demon.difficulty) return;
    return ctx.run(demon.id, async () => {
      const { error } = await ctx.db.from("demons").update({ difficulty: value }).eq("id", demon.id);
      if (error) throw error;
      return `${demon.name} pasó a la lista ${diffInfo(value).label}.`;
    });
  };

  const removeImage = () =>
    ctx.run(demon.id, async () => {
      const { error } = await ctx.db.from("demons").update({ image_url: null }).eq("id", demon.id);
      if (error) throw error;
      return "Imagen eliminada.";
    });

  const addCompletion = () => {
    if (!pick) return ctx.fail("Selecciona primero un jugador.");
    return ctx.run(demon.id, async () => {
      const { error } = await ctx.db.from("completions").upsert(
        {
          player_id: pick,
          demon_id: demon.id,
          progress: 100,
          progress_from: 0,
          status: "approved",
          reviewed_at: new Date().toISOString(),
          reviewed_by: ctx.userId,
        },
        { onConflict: "player_id,demon_id" },
      );
      if (error) throw error;
      setPick("");
      return `Completación añadida (+${fmtPoints(demon.points)} pts).`;
    });
  };

  const removeCompletion = (player: Player) =>
    ctx.run(demon.id, async () => {
      const { error } = await ctx.db.from("completions").delete().eq("player_id", player.id).eq("demon_id", demon.id);
      if (error) throw error;
      return `Completación de ${player.username} eliminada (-${fmtPoints(demon.points)} pts).`;
    });

  const removeDemon = () => {
    if (!window.confirm(`¿Eliminar "${demon.name}"? Se borran también sus completaciones y los niveles de abajo suben un puesto.`)) return;
    return ctx.run(demon.id, async () => {
      const { error } = await ctx.db.rpc("demon_delete", { p_id: demon.id });
      if (error) throw error;
      return `${demon.name} fue eliminado.`;
    });
  };

  return (
    <article className={`manage-card${demon.is_active ? "" : " banned"}`}>
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="rank">#{demon.position}</span>
        {demon.image_url ? <img className="demon-thumb" src={demon.image_url} alt="" /> : <span className="avatar-placeholder">◆</span>}
        <span className="manage-title">
          <strong style={{ color: safeColor(demon.name_color) }}>
            {demon.name} <span className="diff-badge" style={{ color: diffInfo(demon.difficulty).color, borderColor: diffInfo(demon.difficulty).color }}>{diffInfo(demon.difficulty).label}</span>
          </strong>
          <small className="muted" style={{ color: safeColor(demon.creator_color) }}>{demon.creator || "Sin creador"}</small>
        </span>
        <span className="manage-side">
          {demon.is_active ? <span className="points">{fmtPoints(demon.points)} pts</span> : <span className="badge danger">OCULTO</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <div className="manage-body">
          {canEdit ? (
            <>
          <div className="field">
            <label>MOVER A LA LISTA (se guarda al instante)</label>
            <select value={difficulty} disabled={busy} onChange={(event) => moveTo(event.target.value)}>
              {DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className="admin-grid">
            <div className="field">
              <label>NOMBRE</label>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} />
            </div>
            <div className="field">
              <label>CREADOR</label>
              <input value={creator} onChange={(event) => setCreator(event.target.value)} maxLength={60} />
            </div>
            <div className="field">
              <label>POSICIÓN EN SU LISTA</label>
              <input type="number" min="1" value={position} onChange={(event) => setPosition(event.target.value)} />
            </div>
            <div className="field">
              <label>PUNTOS DEL NIVEL</label>
              <input type="number" min="0" step="0.01" value={points} onChange={(event) => setPoints(event.target.value)} />
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
            Visible en la lista pública
          </label>
          <ColorField label="COLOR DEL NOMBRE DEL NIVEL" value={nameColor} onChange={setNameColor} />
          <ColorField label="COLOR DEL NOMBRE DEL CREADOR" value={creatorColor} onChange={setCreatorColor} />
          <div className="field">
            <label>DESCRIPCIÓN (se ve en “Ver más”)</label>
            <textarea rows={3} maxLength={600} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <ImagePicker label="IMAGEN DEL NIVEL" file={file} currentUrl={demon.image_url} onChange={setFile} wide />
          <div className="action-row">
            <button className="primary" disabled={busy} onClick={save}>
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
            {demon.image_url && (
              <button className="secondary" disabled={busy} onClick={removeImage}>
                Quitar imagen actual
              </button>
            )}
          </div>

            </>
          ) : (
            <p className="muted help">🔒 No tienes permiso para editar niveles.</p>
          )}

          <h4>Completaciones ({completers.length})</h4>
          <div className="chips">
            {completers.map((player) => (
              <span className="chip" key={player.id}>
                {player.username}
                {canComplete && (
                  <button type="button" aria-label={`Quitar a ${player.username}`} disabled={busy} onClick={() => removeCompletion(player)}>
                    ✕
                  </button>
                )}
              </span>
            ))}
            {!completers.length && <span className="muted">Nadie lo ha completado todavía.</span>}
          </div>
          {canComplete && <div className="inline-form">
            <select value={pick} onChange={(event) => setPick(event.target.value)}>
              <option value="">Seleccionar jugador</option>
              {candidates.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.username}
                </option>
              ))}
            </select>
            <button className="secondary" disabled={busy} onClick={addCompletion}>
              Añadir completación
            </button>
          </div>}

          {ctx.can("delete_demons") && (
            <>
              <h4>Zona de control</h4>
              <div className="action-row">
                <button className="danger-btn" disabled={busy} onClick={removeDemon}>
                  Eliminar nivel
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </article>
  );
}
