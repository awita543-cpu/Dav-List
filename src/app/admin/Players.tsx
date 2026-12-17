"use client";

import { useEffect, useMemo, useState } from "react";
import { CountrySelect } from "@/components/CountrySelect";
import { CountryLabel } from "@/components/Flag";
import { ImagePicker } from "@/components/ImagePicker";
import { countryByCode, countryByName } from "@/lib/countries";
import { uploadImage } from "@/lib/images";
import type { Ctx, Player, Ranked } from "./types";

type PlayersTabProps = { ctx: Ctx; players: Player[]; rankings: Ranked[] };

export function PlayersTab({ ctx, players, rankings }: PlayersTabProps) {
  const [query, setQuery] = useState("");
  const rankMap = useMemo(
    () => new Map(rankings.map((entry, index) => [entry.id, { rank: index + 1, points: entry.points }])),
    [rankings],
  );

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return [...players]
      .filter((player) => player.username.toLowerCase().includes(text))
      .sort((a, b) => {
        const rankA = rankMap.get(a.id)?.rank ?? 1_000_000;
        const rankB = rankMap.get(b.id)?.rank ?? 1_000_000;
        return rankA - rankB || a.username.localeCompare(b.username);
      });
  }, [players, query, rankMap]);

  return (
    <section>
      <div className="section-head">
        <h2>Jugadores</h2>
        <span>{players.length} REGISTRADOS</span>
      </div>
      <div className="field">
        <input placeholder="Buscar jugador…" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <div className="stack">
        {visible.map((player) => {
          const info = rankMap.get(player.id);
          return (
            <PlayerCard
              key={player.id}
              ctx={ctx}
              player={player}
              rank={info?.rank ?? null}
              points={info?.points ?? null}
            />
          );
        })}
        {!visible.length && <div className="empty panel">No hay jugadores.</div>}
      </div>
      <p className="muted help">
        El ranking se ordena solo por puntos. Para poner a alguien en el puesto que quieras usa “Mover al puesto”: los
        demás se acomodan automáticamente, sin borrar a nadie.
      </p>
    </section>
  );
}

type PlayerCardProps = { ctx: Ctx; player: Player; rank: number | null; points: number | null };

function PlayerCard({ ctx, player, rank, points }: PlayerCardProps) {
  const initialCode = player.country_code ?? countryByName(player.country)?.code ?? "";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(player.username);
  const [code, setCode] = useState(initialCode);
  const [file, setFile] = useState<File | null>(null);
  const [rankInput, setRankInput] = useState(rank ? String(rank) : "");
  const [amount, setAmount] = useState("");
  const [totalInput, setTotalInput] = useState(points !== null ? String(points) : "");
  const baseline = points !== null ? points - player.manual_points : 0;
  const busy = ctx.busy === player.id;

  useEffect(() => {
    setName(player.username);
    setCode(initialCode);
    setRankInput(rank ? String(rank) : "");
    setTotalInput(points !== null ? String(points) : "");
  }, [player.username, initialCode, rank, points]);

  const updatePlayer = (values: Record<string, unknown>, text: string) =>
    ctx.run(player.id, async () => {
      const { error } = await ctx.db.from("players").update(values).eq("id", player.id);
      if (error) throw error;
      return text;
    });

  const save = () => {
    const nickname = name.trim();
    if (!nickname) return ctx.fail("El nickname no puede quedar vacío.");
    return ctx.run(player.id, async () => {
      const avatar = file ? await uploadImage(file, "avatars") : player.avatar_url;
      const country = countryByCode(code);
      const { error } = await ctx.db
        .from("players")
        .update({
          username: nickname,
          country: country?.name ?? null,
          country_code: country?.code ?? null,
          avatar_url: avatar,
        })
        .eq("id", player.id);
      if (error) throw error;
      setFile(null);
      return "Jugador actualizado.";
    });
  };

  const shift = (sign: 1 | -1) => {
    const value = Math.floor(Number(amount));
    if (!Number.isFinite(value) || value <= 0) return ctx.fail("Escribe una cantidad de puntos válida.");
    setAmount("");
    return updatePlayer(
      { manual_points: player.manual_points + sign * value },
      `${sign > 0 ? "+" : "-"}${value} puntos para ${player.username}.`,
    );
  };

  const setTotal = () => {
    const value = Math.floor(Number(totalInput));
    if (!Number.isFinite(value) || value < 0) return ctx.fail("Escribe un total de puntos válido.");
    return updatePlayer({ manual_points: value - baseline }, `Puntos de ${player.username} fijados en ${value}.`);
  };

  const moveRank = () => {
    const value = Math.floor(Number(rankInput));
    if (!Number.isFinite(value) || value < 1) return ctx.fail("Escribe un puesto válido (1 o más).");
    return ctx.run(player.id, async () => {
      const { error } = await ctx.db.rpc("player_set_rank", { p_id: player.id, p_rank: value });
      if (error) throw error;
      return `${player.username} movido al puesto #${value}.`;
    });
  };

  const toggleBan = () => {
    if (!player.is_banned && !window.confirm(`¿Banear a ${player.username}? Dejará de aparecer en el ranking público.`)) return;
    return updatePlayer(
      { is_banned: !player.is_banned },
      player.is_banned ? `${player.username} fue desbaneado.` : `${player.username} fue baneado.`,
    );
  };

  const resetPoints = () => {
    if (!window.confirm(`¿Quitar TODOS los puntos de ${player.username}? Se borran sus completaciones y sus puntos manuales.`)) return;
    return ctx.run(player.id, async () => {
      const removal = await ctx.db.from("completions").delete().eq("player_id", player.id);
      if (removal.error) throw removal.error;
      const reset = await ctx.db.from("players").update({ manual_points: 0 }).eq("id", player.id);
      if (reset.error) throw reset.error;
      return `${player.username} quedó con 0 puntos.`;
    });
  };

  const removePlayer = () => {
    if (!window.confirm(`¿Eliminar a ${player.username} para siempre? Esta acción no se puede deshacer.`)) return;
    return ctx.run(player.id, async () => {
      const { error } = await ctx.db.from("players").delete().eq("id", player.id);
      if (error) throw error;
      return `${player.username} fue eliminado.`;
    });
  };

  return (
    <article className={`manage-card${player.is_banned ? " banned" : ""}`}>
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="rank">{rank ? `#${rank}` : "—"}</span>
        {player.avatar_url ? (
          <img className="avatar" src={player.avatar_url} alt="" />
        ) : (
          <span className="avatar-placeholder">{player.username.slice(0, 1).toUpperCase()}</span>
        )}
        <span className="manage-title">
          <strong>{player.username}</strong>
          <small className="muted">
            <CountryLabel code={initialCode} name={player.country} />
          </small>
        </span>
        <span className="manage-side">
          {player.is_banned ? <span className="badge danger">BANEADO</span> : <span className="points">{points ?? 0} pts</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <div className="manage-body">
          <div className="admin-grid">
            <div className="field">
              <label>NICKNAME</label>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
            </div>
            <CountrySelect value={code} onChange={setCode} />
          </div>
          {!initialCode && player.country && <small className="muted">País escrito originalmente: {player.country}</small>}
          <ImagePicker label="FOTO DE PERFIL" file={file} currentUrl={player.avatar_url} onChange={setFile} />
          <div className="action-row">
            <button className="primary" disabled={busy} onClick={save}>
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
            {player.avatar_url && (
              <button className="secondary" disabled={busy} onClick={() => updatePlayer({ avatar_url: null }, "Foto eliminada.")}>
                Quitar foto actual
              </button>
            )}
          </div>

          {!player.is_banned && (
            <>
              <h4>Ranking y puntos</h4>
              <div className="inline-form">
                <input type="number" min="1" placeholder="Puesto" value={rankInput} onChange={(event) => setRankInput(event.target.value)} />
                <button className="secondary" disabled={busy} onClick={moveRank}>
                  Mover al puesto
                </button>
              </div>
              <div className="inline-form">
                <input type="number" min="0" placeholder="Puntos totales" value={totalInput} onChange={(event) => setTotalInput(event.target.value)} />
                <button className="secondary" disabled={busy} onClick={setTotal}>
                  Fijar puntos totales
                </button>
              </div>
              <div className="inline-form">
                <input type="number" min="1" placeholder="Cantidad" value={amount} onChange={(event) => setAmount(event.target.value)} />
                <button className="secondary" disabled={busy} onClick={() => shift(1)}>
                  Sumar
                </button>
                <button className="secondary" disabled={busy} onClick={() => shift(-1)}>
                  Restar
                </button>
              </div>
            </>
          )}

          <h4>Zona de control</h4>
          <div className="action-row">
            <button className="secondary" disabled={busy} onClick={toggleBan}>
              {player.is_banned ? "Quitar baneo" : "Banear"}
            </button>
            <button className="secondary" disabled={busy} onClick={resetPoints}>
              Quitar todos los puntos
            </button>
            <button className="danger-btn" disabled={busy} onClick={removePlayer}>
              Eliminar jugador
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
