"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { countryByName } from "@/lib/countries";
import { banActive } from "@/lib/perms";
import { embedFor } from "@/lib/embed";
import { DIFFICULTIES, diffInfo, unratedInfo } from "@/lib/difficulty";
import { fmtPoints, parsePoints, round2 } from "@/lib/points";
import { fmtPercent, parsePercent, progressError } from "@/lib/progress";
import type { Ctx, Demon, Player, Submission, UnratedLevel, VideoLinks } from "./types";

type Template = { id: string; kind: string; label: string; body: string };

type InboxProps = {
  ctx: Ctx;
  submissions: Submission[];
  players: Player[];
  demons: Demon[];
  unrated: UnratedLevel[];
  videoLinks: Record<string, VideoLinks>;
};

export function Inbox({ ctx, submissions, players, demons, unrated, videoLinks }: InboxProps) {
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [openId, setOpenId] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [messageText, setMessageText] = useState("");
  const [fromText, setFromText] = useState("0");
  const [toText, setToText] = useState("100");
  const [levelKey, setLevelKey] = useState("");
  const [search, setSearch] = useState("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tplLabel, setTplLabel] = useState("");
  const [tplBody, setTplBody] = useState("");

  const loadTemplates = useCallback(async () => {
    const { data, error } = await ctx.db.from("reply_templates").select("id,kind,label,body").order("created_at");
    if (!error) setTemplates((data ?? []) as Template[]);
  }, [ctx.db]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const addTemplate = () =>
    ctx.run("tpl-add", async () => {
      const label = tplLabel.trim();
      const body = tplBody.trim();
      if (!label || !body) throw new Error("Escribe un nombre y el texto de la plantilla.");
      const { error } = await ctx.db.from("reply_templates").insert({ kind: "any", label, body, created_by: ctx.userId });
      if (error) throw error;
      setTplLabel("");
      setTplBody("");
      await loadTemplates();
      return `Plantilla "${label}" guardada.`;
    });

  const removeTemplate = (tpl: Template) =>
    ctx.run("tpl-del", async () => {
      const { error } = await ctx.db.from("reply_templates").delete().eq("id", tpl.id);
      if (error) throw error;
      await loadTemplates();
      return `Plantilla "${tpl.label}" eliminada.`;
    });

  const dupes = useMemo(() => {
    const result: Record<string, number> = {};
    for (const item of submissions) {
      if (item.status !== "pending") continue;
      const name = item.player_name.trim().toLowerCase();
      const level = item.demon_name.trim().toLowerCase();
      const url = (item.video_url ?? "").trim().toLowerCase();
      result[item.id] = submissions.filter(
        (other) =>
          other.id !== item.id &&
          ((url && (other.video_url ?? "").trim().toLowerCase() === url) ||
            (other.status !== "rejected" && other.player_name.trim().toLowerCase() === name && other.demon_name.trim().toLowerCase() === level)),
      ).length;
    }
    return result;
  }, [submissions]);

  const sortedDemons = [...demons].sort(
    (a, b) =>
      DIFFICULTIES.findIndex((item) => item.value === a.difficulty) - DIFFICULTIES.findIndex((item) => item.value === b.difficulty) ||
      a.position - b.position,
  );

  const levelPoints = (key: string): number => {
    if (key.startsWith("d:")) return Number(demons.find((entry) => `d:${entry.id}` === key)?.points ?? 0);
    if (key.startsWith("u:")) return Number(unrated.find((entry) => `u:${entry.id}` === key)?.points ?? 0);
    return 0;
  };

  const openPanel = (item: Submission, approving = true) => {
    const wanted = item.demon_name.trim().toLowerCase();
    const demon = demons.find((entry) => entry.name.toLowerCase() === wanted);
    const rest = unrated.find((entry) => entry.name.toLowerCase() === wanted);
    const key = demon ? `d:${demon.id}` : rest ? `u:${rest.id}` : "";
    const from = Number(item.progress_from ?? 0);
    const to = Number(item.progress_to ?? 100);
    setOpenId(item.id);
    setPointsText(approving && key ? String(to >= 100 ? levelPoints(key) : 0) : "");
    setMessageText("");
    setFromText(String(from));
    setToText(String(to));
    setLevelKey(key);
  };
  const pending = submissions.filter((item) => item.status === "pending").length;
  const needle = search.trim().toLowerCase();
  const shown = (filter === "pending" ? submissions.filter((item) => item.status === "pending") : submissions).filter(
    (item) => !needle || `${item.player_name} ${item.demon_name} ${item.country ?? ""}`.toLowerCase().includes(needle),
  );

  const approve = (item: Submission) =>
    ctx.run(item.id, async () => {
      const points = parsePoints(pointsText);
      if (!Number.isFinite(points) || points < 0) throw new Error("Escribe cuántos puntos dar (0 o más, hasta 2 decimales).");
      const from = parsePercent(fromText);
      const to = parsePercent(toText);
      const invalid = progressError(from, to);
      if (invalid) throw new Error(invalid);
      const wanted = item.player_name.trim().toLowerCase();
      let playerId = (item.player_id && players.find((player) => player.id === item.player_id)?.id) || players.find((player) => player.username.toLowerCase() === wanted)?.id;
      const existing = players.find((player) => player.id === playerId);
      if (existing && banActive(existing)) throw new Error("Este jugador está baneado. Quítale el baneo o rechaza el envío.");
      if (!playerId) {
        const country = countryByName(item.country);
        const { data, error } = await ctx.db
          .from("players")
          .insert({
            username: item.player_name.trim(),
            country: country?.name ?? item.country,
            country_code: country?.code ?? null,
          })
          .select("id")
          .single();
        if (error) throw error;
        playerId = data.id as string;
      }
      const isDemon = levelKey.startsWith("d:");
      const level = isDemon ? demons.find((entry) => `d:${entry.id}` === levelKey) : unrated.find((entry) => `u:${entry.id}` === levelKey);
      const column = isDemon ? "demon_id" : "unrated_id";
      const moment = new Date().toISOString();
      const full = to >= 100;
      let counted = false;
      if (level) {
        const existing = await ctx.db.from("completions").select("progress,status").eq("player_id", playerId).eq(column, level.id).maybeSingle();
        if (existing.error) throw existing.error;
        const keep = !!existing.data && existing.data.status === "approved" && Number(existing.data.progress) > to;
        if (!keep) {
          const gives = !full || points > 0;
          const custom = full && points > 0 && points !== round2(Number(level.points)) ? points : null;
          const completion = await ctx.db.from("completions").upsert(
            {
              player_id: playerId,
              [column]: level.id,
              progress: to,
              progress_from: from,
              video_url: item.video_url,
              played_from: item.played_from,
              played_to: item.played_to,
              gives_points: gives,
              points_override: custom,
              status: "approved",
              reviewed_at: moment,
              reviewed_by: ctx.userId,
            },
            { onConflict: `player_id,${column}` },
          );
          if (completion.error) throw completion.error;
          counted = full;
        }
      }
      const extra = counted ? 0 : points;
      if (extra !== 0) {
        if (!ctx.can("manage_points")) throw new Error("No tienes permiso para dar puntos distintos a los del nivel.");
        const current = await ctx.db.from("players").select("manual_points").eq("id", playerId).single();
        if (current.error) throw current.error;
        const give = await ctx.db
          .from("players")
          .update({ manual_points: round2(Number(current.data.manual_points ?? 0) + extra) })
          .eq("id", playerId);
        if (give.error) throw give.error;
      }
      const note =
        messageText.trim() ||
        `¡Enhorabuena! Tu vídeo de ${item.demon_name} ha sido aceptado${to < 100 ? ` (de ${fmtPercent(from)} a ${fmtPercent(to)})` : ""} y has ganado ${fmtPoints(points)} puntos.`;
      const update = await ctx.db
        .from("submissions")
        .update({ status: "approved", reviewed_at: moment, reviewed_by: ctx.userId, review_note: note, points_awarded: points, progress_from: from, progress_to: to })
        .eq("id", item.id);
      if (update.error) throw update.error;
      setOpenId("");
      return `Aprobado: ${fmtPoints(points)} puntos para ${item.player_name}. El jugador verá tu mensaje en su cuenta.`;
    });

  const reject = (item: Submission) =>
    ctx.run(item.id, async () => {
      const { error } = await ctx.db
        .from("submissions")
        .update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: ctx.userId, review_note: messageText.trim() || null })
        .eq("id", item.id);
      if (error) throw error;
      setOpenId("");
      return "Envío rechazado.";
    });

  return (
    <section>
      <div className="section-head">
        <h2>Bandeja de entrada</h2>
        <span>{pending} PENDIENTES · {submissions.length} TOTAL</span>
      </div>
      <div className="tabs">
        <button className={`tab${filter === "pending" ? " on" : ""}`} onClick={() => setFilter("pending")}>
          Pendientes
        </button>
        <button className={`tab${filter === "all" ? " on" : ""}`} onClick={() => setFilter("all")}>
          Todos los envíos
        </button>
      </div>
      <div className="inbox-tools">
        <label className="field">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por jugador, nivel o país…" />
        </label>
        <span className="muted">{shown.length} mostrados</span>
      </div>
      {ctx.me.is_owner && (
        <details className="form-card">
          <summary>✎ Plantillas de respuesta ({templates.length})</summary>
          <div className="tpl-row">
            {templates.map((tpl) => (
              <span className="chip" key={tpl.id}>
                {tpl.label}
                <button type="button" aria-label={`Eliminar ${tpl.label}`} disabled={!!ctx.busy} onClick={() => removeTemplate(tpl)}>✕</button>
              </span>
            ))}
          </div>
          <div className="admin-grid">
            <label className="field">
              <span>Nombre corto</span>
              <input value={tplLabel} maxLength={40} onChange={(event) => setTplLabel(event.target.value)} />
            </label>
            <label className="field">
              <span>Texto</span>
              <input value={tplBody} maxLength={500} onChange={(event) => setTplBody(event.target.value)} />
            </label>
          </div>
          <button className="secondary" disabled={!!ctx.busy} onClick={addTemplate}>Guardar plantilla</button>
        </details>
      )}
      {shown.length ? (
        shown.map((item) => (
          <article className="submission-card" key={item.id}>
            <div className="submission-top">
              <div>
                <span className="pill">{item.status.toUpperCase()}</span>{!!dupes[item.id] && <span className="dup-flag">⚠ Posible duplicado ({dupes[item.id]})</span>}{item.user_id && <span className="role-tag">✔ Cuenta{item.player_id ? " vinculada" : ""}</span>}
                <h3>
                  {item.player_name} <span className="muted">→</span> {item.demon_name}
                </h3>
                <small className="muted">
                  {new Date(item.submitted_at).toLocaleString("es-CO")} {item.country ? `· ${item.country}` : ""}
                </small>
              </div>
            </div>
            <p className="muted run-meta">
              {item.level_source === "unrated" ? "Nivel unrated" : item.level_source === "custom" ? "Nivel fuera de la lista" : "Nivel de la Demon List"}
              {` · Run de ${fmtPercent(item.progress_from ?? 0)} a ${fmtPercent(item.progress_to ?? 100)}`}
              {item.played_from || item.played_to ? ` · Run hecha ${item.played_from ? `desde ${new Date(`${item.played_from}T00:00:00`).toLocaleDateString("es-CO")}` : ""}${item.played_to ? ` hasta ${new Date(`${item.played_to}T00:00:00`).toLocaleDateString("es-CO")}` : ""}` : " · Sin fechas indicadas"}
            </p>
            {item.description ? <p>{item.description}</p> : <p className="muted">Sin descripción.</p>}
            <div className="evidence-links">
              {item.video_path && !videoLinks[item.id] && <span className="muted">Cargando vídeo…</span>}
              {item.video_url && (
                <a href={item.video_url} target="_blank" rel="noreferrer">
                  ↗ Abrir enlace enviado
                </a>
              )}
              {!item.video_path && !item.video_url && <span className="muted">Sin vídeo</span>}
            </div>
            {(() => {
              const embed = embedFor(item.video_url);
              return embed ? (
                <div className={`embed-box${embed.vertical ? " vertical" : ""}`}>
                  <iframe src={embed.src} title={`Vídeo de ${item.player_name}`} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="lazy" />
                </div>
              ) : null;
            })()}
            {item.video_path && videoLinks[item.id] && (
              <div className="video-box">
                <video controls playsInline preload="metadata" src={videoLinks[item.id].play} />
                <a className="link-btn" href={videoLinks[item.id].download}>
                  ⬇ Descargar vídeo
                </a>
              </div>
            )}
            {item.status === "pending" && openId !== item.id && (
              <div className="action-row">
                <button className="primary" disabled={!!ctx.busy} onClick={() => openPanel(item)}>
                  Aprobar y asignar puntos
                </button>
                <button className="secondary" disabled={!!ctx.busy} onClick={() => openPanel(item, false)}>
                  Rechazar
                </button>
              </div>
            )}
            {item.status === "pending" && openId === item.id && (
              <div className="review-panel">
                <label className="field">
                  <span>Nivel donde se registra la run</span>
                  <select value={levelKey} onChange={(event) => setLevelKey(event.target.value)}>
                    <option value="">Ninguno (solo puntos)</option>
                    <optgroup label="Demon List">
                      {sortedDemons.map((entry) => (
                        <option key={entry.id} value={`d:${entry.id}`}>{entry.name} · {diffInfo(entry.difficulty).label}</option>
                      ))}
                    </optgroup>
                    {!!unrated.length && (
                      <optgroup label="Sin rate (Unrated)">
                        {unrated.map((entry) => (
                          <option key={entry.id} value={`u:${entry.id}`}>{entry.name} · {unratedInfo.label}</option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
                <div className="admin-grid">
                  <label className="field">
                    <span>Run desde (%)</span>
                    <input type="number" min={0} max={99} step={1} inputMode="decimal" value={fromText} onChange={(event) => setFromText(event.target.value)} />
                  </label>
                  <label className="field">
                    <span>Run hasta (%)</span>
                    <input type="number" min={1} max={100} step={1} inputMode="decimal" value={toText} onChange={(event) => setToText(event.target.value)} />
                  </label>
                </div>
                <label className="field">
                  <span>Puntos a dar (los que tú quieras, hasta 2 decimales)</span>
                  <input type="number" min={0} step="0.01" inputMode="decimal" value={pointsText} onChange={(event) => setPointsText(event.target.value)} placeholder="Ej: 90" />
                </label>
                {!!templates.length && (
                  <div className="tpl-row">
                    {templates.map((tpl) => (
                      <button type="button" className="tpl-chip" key={tpl.id} onClick={() => setMessageText(tpl.body)}>{tpl.label}</button>
                    ))}
                  </div>
                )}
                <label className="field">
                  <span>Mensaje para el jugador (opcional)</span>
                  <textarea rows={3} maxLength={500} value={messageText} onChange={(event) => setMessageText(event.target.value)} placeholder={`¡Enhorabuena! Tu vídeo ha sido aceptado y has ganado ${pointsText || "X"} puntos.`} />
                </label>
                {!levelKey && <small className="muted">Sin nivel: se darán solo los puntos, sin registrar la run. Con nivel, si escribes 0 puntos la run se registra sin puntos.</small>}
                <div className="action-row">
                  <button className="primary" disabled={!!ctx.busy || pointsText === ""} onClick={() => approve(item)}>
                    {ctx.busy === item.id ? "Procesando…" : "Confirmar y enviar"}
                  </button>
                  <button className="secondary" disabled={!!ctx.busy} onClick={() => reject(item)}>
                    Rechazar (con el mensaje)
                  </button>
                  <button className="secondary" disabled={!!ctx.busy} onClick={() => setOpenId("")}>
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {item.status !== "pending" && item.review_note && (
              <p className="muted">Mensaje enviado: {item.review_note}{item.points_awarded ? ` (${fmtPoints(item.points_awarded)} pts)` : ""}</p>
            )}
          </article>
        ))
      ) : (
        <div className="empty panel">{filter === "pending" ? "No hay envíos pendientes." : "Todavía no hay envíos."}</div>
      )}
    </section>
  );
}
