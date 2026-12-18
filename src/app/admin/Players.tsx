"use client";

import { useEffect, useMemo, useState } from "react";
import { BanForm } from "@/components/BanForm";
import { ColorField } from "@/components/ColorField";
import { CountrySelect } from "@/components/CountrySelect";
import { CountryLabel } from "@/components/Flag";
import { ImagePicker } from "@/components/ImagePicker";
import { countryByCode, countryByName } from "@/lib/countries";
import { uploadImage } from "@/lib/images";
import { banActive, banText, safeColor } from "@/lib/perms";
import { fmtPoints, parsePoints, round2 } from "@/lib/points";
import { PlayerRuns } from "./Runs";
import { QuickPoints } from "./QuickPoints";
import type { Completion, Ctx, Demon, Player, Ranked, UnratedLevel } from "./types";

type PlayersTabProps = { ctx: Ctx; players: Player[]; rankings: Ranked[]; demons: Demon[]; unrated: UnratedLevel[]; runs: Completion[] };

export function PlayersTab({ ctx, players, rankings, demons, unrated, runs }: PlayersTabProps) {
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
      {ctx.can("manage_points") && <QuickPoints ctx={ctx} players={players} rankMap={rankMap} />}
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
              demons={demons}
              unrated={unrated}
              runs={runs}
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

type PlayerCardProps = { ctx: Ctx; player: Player; rank: number | null; points: number | null; demons: Demon[]; unrated: UnratedLevel[]; runs: Completion[] };

function PlayerCard({ ctx, player, rank, points, demons, unrated, runs }: PlayerCardProps) {
  const initialCode = player.country_code ?? countryByName(player.country)?.code ?? "";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(player.username);
  const [code, setCode] = useState(initialCode);
  const [file, setFile] = useState<File | null>(null);
  const [rankInput, setRankInput] = useState(rank ? String(rank) : "");
  const [amount, setAmount] = useState("");
  const [totalInput, setTotalInput] = useState(points !== null ? String(points) : "");
  const [color, setColor] = useState(player.name_color ?? "");
  const [description, setDescription] = useState(player.description ?? "");
  const [lockAvatar, setLockAvatar] = useState(player.lock_avatar);
  const [lockName, setLockName] = useState(player.lock_name);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [lockBanner, setLockBanner] = useState(player.lock_banner);
  const baseline = points !== null ? round2(points - Number(player.manual_points)) : 0;
  const busy = ctx.busy === player.id;
  const banned = banActive(player);
  const canName = ctx.can("edit_player_name");
  const canPhoto = ctx.can("edit_any_player_photo") || (ctx.can("edit_own_player_photo") && player.created_by === ctx.userId);
  const canProfile = ctx.can("edit_profiles");
  const canPoints = ctx.can("manage_points");
  const canBanner = ctx.can("edit_banners");
  const isOwner = ctx.me.is_owner;

  useEffect(() => {
    setColor(player.name_color ?? "");
    setDescription(player.description ?? "");
    setLockAvatar(player.lock_avatar);
    setLockName(player.lock_name);
    setLockBanner(player.lock_banner);
    setName(player.username);
    setCode(initialCode);
    setRankInput(rank ? String(rank) : "");
    setTotalInput(points !== null ? String(points) : "");
  }, [player.username, initialCode, rank, points, player.name_color, player.description, player.lock_avatar, player.lock_name, player.lock_banner]);

  const updatePlayer = (values: Record<string, unknown>, text: string) =>
    ctx.run(player.id, async () => {
      const { error } = await ctx.db.from("players").update(values).eq("id", player.id);
      if (error) throw error;
      return text;
    });

  const save = () => {
    const nickname = name.trim();
    if (canName && !nickname) return ctx.fail("El nickname no puede quedar vacío.");
    return ctx.run(player.id, async () => {
      const values: Record<string, unknown> = {};
      if (canName) {
        const country = countryByCode(code);
        values.username = nickname;
        values.country = country?.name ?? null;
        values.country_code = country?.code ?? null;
      }
      if (canPhoto && file) values.avatar_url = await uploadImage(file, "avatars");
      if (canProfile) {
        values.name_color = safeColor(color) ?? null;
        values.description = description.trim() || null;
        values.lock_avatar = lockAvatar;
        values.lock_name = lockName;
      }
      if (canBanner && bannerFile) values.banner_url = await uploadImage(bannerFile, "avatars");
      if (isOwner) values.lock_banner = lockBanner;
      if (!Object.keys(values).length) throw new Error("No tienes permiso para modificar este jugador.");
      const { error } = await ctx.db.from("players").update(values).eq("id", player.id);
      if (error) throw error;
      setFile(null);
      setBannerFile(null);
      return "Jugador actualizado.";
    });
  };

  const shift = (sign: 1 | -1) => {
    const value = parsePoints(amount);
    if (!Number.isFinite(value) || value <= 0) return ctx.fail("Escribe una cantidad de puntos válida (hasta 2 decimales).");
    setAmount("");
    return updatePlayer(
      { manual_points: round2(Number(player.manual_points) + sign * value) },
      `${sign > 0 ? "+" : "-"}${fmtPoints(value)} puntos para ${player.username}.`,
    );
  };

  const setTotal = () => {
    const value = parsePoints(totalInput);
    if (!Number.isFinite(value) || value < 0) return ctx.fail("Escribe un total de puntos válido (hasta 2 decimales).");
    return updatePlayer({ manual_points: round2(value - baseline) }, `Puntos de ${player.username} fijados en ${fmtPoints(value)}.`);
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

  const applyBan = (reason: string, until: string | null) => {
    if (!window.confirm(`¿Banear a ${player.username}${until ? ` hasta ${new Date(until).toLocaleString("es-CO")}` : " de forma permanente"}? Dejará de aparecer en el ranking público.`)) return;
    return updatePlayer(
      { is_banned: true, ban_until: until, ban_reason: reason || null },
      `${player.username} fue baneado${until ? " temporalmente" : " permanentemente"}.`,
    );
  };

  const liftBan = () =>
    updatePlayer({ is_banned: false, ban_until: null, ban_reason: null }, `${player.username} fue desbaneado.`);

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
    <article className={`manage-card${banned ? " banned" : ""}`}>
      <button type="button" className="manage-head" onClick={() => setOpen(!open)}>
        <span className="rank">{rank ? `#${rank}` : "—"}</span>
        {player.avatar_url ? (
          <img className="avatar" src={player.avatar_url} alt="" />
        ) : (
          <span className="avatar-placeholder">{player.username.slice(0, 1).toUpperCase()}</span>
        )}
        <span className="manage-title">
          <strong style={{ color: safeColor(player.name_color) }}>{player.username}</strong>
          <small className="muted">
            <CountryLabel code={initialCode} name={player.country} />
          </small>
        </span>
        <span className="manage-side">
          {banned ? <span className="badge danger">BANEADO</span> : <span className="points">{fmtPoints(points ?? 0)} pts</span>}
          <span className="chevron">{open ? "▲" : "▼"}</span>
        </span>
      </button>

      {open && (
        <div className="manage-body">
          {banned && <div className="ban-note">Baneado {banText(player)}</div>}
          {canName && (
            <div className="admin-grid">
              <div className="field">
                <label>NICKNAME</label>
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} />
              </div>
              <CountrySelect value={code} onChange={setCode} />
            </div>
          )}
          {canName && !initialCode && player.country && <small className="muted">País escrito originalmente: {player.country}</small>}
          {canPhoto ? (
            <ImagePicker label="FOTO DE PERFIL" file={file} currentUrl={player.avatar_url} onChange={setFile} />
          ) : (
            <p className="muted help">🔒 La foto de este jugador solo la puede cambiar quien lo añadió o el owner.</p>
          )}
          {canProfile && (
            <>
              <label className="check">
                <input type="checkbox" checked={lockAvatar} onChange={(event) => setLockAvatar(event.target.checked)} />
                🔒 Bloquear la foto: el jugador (si tiene cuenta) no podrá cambiarla
              </label>
              <label className="check">
                <input type="checkbox" checked={lockName} onChange={(event) => setLockName(event.target.checked)} />
                🔒 Bloquear el nombre: el jugador (si tiene cuenta) no podrá cambiarlo
              </label>
              <ColorField label="COLOR DEL NOMBRE" value={color} onChange={setColor} />
              <div className="field">
                <label>DESCRIPCIÓN (se ve en “Ver más”)</label>
                <textarea rows={3} maxLength={600} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ej.: Pasó 12 niveles extreme en 2026…" />
              </div>
            </>
          )}
          {canBanner ? (
            <ImagePicker label="BANNER DEL RANKING" file={bannerFile} currentUrl={player.banner_url} onChange={setBannerFile} wide />
          ) : (
            <p className="muted help">🔒 Solo el owner (o quien tenga el permiso) puede cambiar el banner de este jugador.</p>
          )}
          {isOwner && (
            <label className="check">
              <input type="checkbox" checked={lockBanner} onChange={(event) => setLockBanner(event.target.checked)} />
              🔒 Bloquear el banner: el jugador (si tiene cuenta) no podrá cambiarlo
            </label>
          )}
          {(canName || canPhoto || canProfile || canBanner || isOwner) && (
            <div className="action-row">
              <button className="primary" disabled={busy} onClick={save}>
                {busy ? "Guardando…" : "Guardar cambios"}
              </button>
              {canBanner && player.banner_url && (
                <button className="secondary" disabled={busy} onClick={() => updatePlayer({ banner_url: null }, "Banner eliminado.")}>
                  Quitar banner
                </button>
              )}
              {canPhoto && player.avatar_url && (
                <button className="secondary" disabled={busy} onClick={() => updatePlayer({ avatar_url: null }, "Foto eliminada.")}>
                  Quitar foto actual
                </button>
              )}
            </div>
          )}

          {!banned && (ctx.can("move_rank") || canPoints) && (
            <>
              <h4>Ranking y puntos</h4>
              {(ctx.can("move_rank") || canPoints) && (
                <div className="inline-form">
                  <input type="number" min="1" placeholder="Puesto" value={rankInput} onChange={(event) => setRankInput(event.target.value)} />
                  <button className="secondary" disabled={busy} onClick={moveRank}>
                    Mover al puesto
                  </button>
                </div>
              )}
              {canPoints && (
                <>
                  <div className="inline-form">
                    <input type="number" min="0" step="0.01" placeholder="Puntos totales" value={totalInput} onChange={(event) => setTotalInput(event.target.value)} />
                    <button className="secondary" disabled={busy} onClick={setTotal}>
                      Fijar puntos totales
                    </button>
                  </div>
                  <div className="inline-form">
                    <input type="number" min="0.01" step="0.01" placeholder="Cantidad" value={amount} onChange={(event) => setAmount(event.target.value)} />
                    <button className="secondary" disabled={busy} onClick={() => shift(1)}>
                      Sumar
                    </button>
                    <button className="secondary" disabled={busy} onClick={() => shift(-1)}>
                      Restar
                    </button>
                  </div>
                  <div className="qp-chips">
                    {[1, 5, 10, 25, 50].map((n) => (
                      <button type="button" key={n} className="qp-chip" disabled={busy} onClick={() => setAmount(String(n))}>{n}</button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          <PlayerRuns ctx={ctx} player={player} demons={demons} unrated={unrated} runs={runs} />

          {(ctx.can("ban_players") || canPoints || ctx.can("delete_players")) && <h4>Zona de control</h4>}
          {ctx.can("ban_players") && (
            <>
              {banned ? (
                <div className="action-row">
                  <button className="secondary" disabled={busy} onClick={liftBan}>
                    Quitar baneo
                  </button>
                </div>
              ) : (
                <BanForm busy={busy} label="Banear jugador" onSubmit={applyBan} />
              )}
            </>
          )}
          <div className="action-row">
            {canPoints && (
              <button className="secondary" disabled={busy} onClick={resetPoints}>
                Quitar todos los puntos
              </button>
            )}
            {ctx.can("delete_players") && (
              <button className="danger-btn" disabled={busy} onClick={removePlayer}>
                Eliminar jugador
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
