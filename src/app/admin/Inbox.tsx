"use client";

import { useState } from "react";
import { countryByName } from "@/lib/countries";
import { banActive } from "@/lib/perms";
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
  const pending = submissions.filter((item) => item.status === "pending").length;
  const shown = filter === "pending" ? submissions.filter((item) => item.status === "pending") : submissions;

  const approve = (item: Submission) =>
    ctx.run(item.id, async () => {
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
      if (!demon) throw new Error("El nivel no existe en la Demon List. Añádelo primero o rechaza el envío.");
      const moment = new Date().toISOString();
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
      const update = await ctx.db
        .from("submissions")
        .update({ status: "approved", reviewed_at: moment, reviewed_by: ctx.userId })
        .eq("id", item.id);
      if (update.error) throw update.error;
      return "Récord aprobado y puntos de nivel aplicados.";
    });

  const reject = (item: Submission) =>
    ctx.run(item.id, async () => {
      const { error } = await ctx.db
        .from("submissions")
        .update({ status: "rejected", reviewed_at: new Date().toISOString(), reviewed_by: ctx.userId })
        .eq("id", item.id);
      if (error) throw error;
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
            {item.video_path && videoLinks[item.id] && (
              <div className="video-box">
                <video controls playsInline preload="metadata" src={videoLinks[item.id].play} />
                <a className="link-btn" href={videoLinks[item.id].download}>
                  ⬇ Descargar vídeo
                </a>
              </div>
            )}
            {item.status === "pending" && (
              <div className="action-row">
                <button className="primary" disabled={!!ctx.busy} onClick={() => approve(item)}>
                  {ctx.busy === item.id ? "Procesando…" : "Aprobar y asignar puntos"}
                </button>
                <button className="secondary" disabled={!!ctx.busy} onClick={() => reject(item)}>
                  Rechazar
                </button>
              </div>
            )}
          </article>
        ))
      ) : (
        <div className="empty panel">{filter === "pending" ? "No hay envíos pendientes." : "Todavía no hay envíos."}</div>
      )}
    </section>
  );
}
