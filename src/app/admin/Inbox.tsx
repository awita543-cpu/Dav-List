"use client";

import { useState } from "react";
import { countryByName } from "@/lib/countries";
import { banActive } from "@/lib/perms";
import { embedFor } from "@/lib/embed";
import type { Ctx, Demon, Player, Submission, VideoLinks } from "./types";

type InboxProps = {
  ctx: Ctx;
  submissions: Submission[];
  players: Player[];
  demons: Demon[];
  videoLinks: Record<string, VideoLinks>;
};

export function Inbox({ ctx, submissions, players, demons, videoLinks }: InboxProps) {
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [openId, setOpenId] = useState("");
  const [pointsText, setPointsText] = useState("");
  const [messageText, setMessageText] = useState("");

  const openPanel = (item: Submission) => {
    const demon = demons.find((entry) => entry.name.toLowerCase() === item.demon_name.trim().toLowerCase());
    setOpenId(item.id);
    setPointsText(demon ? String(demon.points) : "");
    setMessageText("");
  };
  const pending = submissions.filter((item) => item.status === "pending").length;
  const shown = filter === "pending" ? submissions.filter((item) => item.status === "pending") : submissions;

  const approve = (item: Submission) =>
    ctx.run(item.id, async () => {
      const points = Math.floor(Number(pointsText));
      if (!Number.isFinite(points) || points < 0) throw new Error("Escribe cuántos puntos dar (0 o más).");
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
      const demon = demons.find((entry) => entry.name.toLowerCase() === item.demon_name.trim().toLowerCase());
      const moment = new Date().toISOString();
      if (demon) {
        const completion = await ctx.db.from("completions").upsert(
          {
            player_id: playerId,
            demon_id: demon.id,
            progress: 100,
            video_url: item.video_url,
            status: "approved",
            reviewed_at: moment,
            reviewed_by: ctx.userId,
          },
          { onConflict: "player_id,demon_id" },
        );
        if (completion.error) throw completion.error;
      }
      const extra = points - (demon ? demon.points : 0);
      if (extra !== 0) {
        if (!ctx.can("manage_points")) throw new Error("No tienes permiso para dar puntos distintos a los del nivel.");
        const current = await ctx.db.from("players").select("manual_points").eq("id", playerId).single();
        if (current.error) throw current.error;
        const give = await ctx.db
          .from("players")
          .update({ manual_points: Number(current.data.manual_points ?? 0) + extra })
          .eq("id", playerId);
        if (give.error) throw give.error;
      }
      const note =
        messageText.trim() ||
        `¡Enhorabuena! Tu vídeo de ${item.demon_name} ha sido aceptado y has ganado ${points} puntos.`;
      const update = await ctx.db
        .from("submissions")
        .update({ status: "approved", reviewed_at: moment, reviewed_by: ctx.userId, review_note: note, points_awarded: points })
        .eq("id", item.id);
      if (update.error) throw update.error;
      setOpenId("");
      return `Aprobado: ${points} puntos para ${item.player_name}. El jugador verá tu mensaje en su cuenta.`;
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
      {shown.length ? (
        shown.map((item) => (
          <article className="submission-card" key={item.id}>
            <div className="submission-top">
              <div>
                <span className="pill">{item.status.toUpperCase()}</span>{item.user_id && <span className="role-tag">✔ Cuenta{item.player_id ? " vinculada" : ""}</span>}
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
                <button className="secondary" disabled={!!ctx.busy} onClick={() => { setOpenId(item.id); setPointsText(""); setMessageText(""); }}>
                  Rechazar
                </button>
              </div>
            )}
            {item.status === "pending" && openId === item.id && (
              <div className="review-panel">
                <label className="field">
                  <span>Puntos a dar (los que tú quieras)</span>
                  <input type="number" min={0} inputMode="numeric" value={pointsText} onChange={(event) => setPointsText(event.target.value)} placeholder="Ej: 90" />
                </label>
                <label className="field">
                  <span>Mensaje para el jugador (opcional)</span>
                  <textarea rows={3} maxLength={500} value={messageText} onChange={(event) => setMessageText(event.target.value)} placeholder={`¡Enhorabuena! Tu vídeo ha sido aceptado y has ganado ${pointsText || "X"} puntos.`} />
                </label>
                {!demons.some((entry) => entry.name.toLowerCase() === item.demon_name.trim().toLowerCase()) && (
                  <small className="muted">Este nivel no está en la lista: se darán solo los puntos, sin registrar récord de nivel.</small>
                )}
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
              <p className="muted">Mensaje enviado: {item.review_note}{item.points_awarded ? ` (${item.points_awarded} pts)` : ""}</p>
            )}
          </article>
        ))
      ) : (
        <div className="empty panel">{filter === "pending" ? "No hay envíos pendientes." : "Todavía no hay envíos."}</div>
      )}
    </section>
  );
}
