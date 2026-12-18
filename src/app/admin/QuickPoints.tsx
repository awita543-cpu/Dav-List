"use client";

import { FormEvent, useMemo, useState } from "react";
import { fmtPoints, parsePoints, round2 } from "@/lib/points";
import type { Ctx, Player } from "./types";

type Props = { ctx: Ctx; players: Player[]; rankMap: Map<string, { rank: number; points: number }> };
type Undo = { id: string; name: string; manual: number };

const CHIPS = [1, 5, 10, 25, 50, 100];

export function QuickPoints({ ctx, players, rankMap }: Props) {
  const [query, setQuery] = useState("");
  const [amount, setAmount] = useState("");
  const [undo, setUndo] = useState<Undo | null>(null);
  const [recent, setRecent] = useState<string[]>([]);

  const needle = query.trim().toLowerCase();
  const exact = players.find((player) => player.username.toLowerCase() === needle);
  const matches = useMemo(() => (needle ? players.filter((player) => player.username.toLowerCase().includes(needle)).slice(0, 6) : []), [players, needle]);
  const target = exact ?? (matches.length === 1 ? matches[0] : undefined);
  const info = target ? rankMap.get(target.id) : undefined;
  const current = info?.points ?? Number(target?.manual_points ?? 0);
  const value = parsePoints(amount);

  const apply = (delta: number | null, absolute?: number) => {
    if (!target) return ctx.fail("Primero elige un jugador.");
    const nextManual = absolute !== undefined ? round2(absolute - (current - Number(target.manual_points))) : round2(Number(target.manual_points) + (delta ?? 0));
    if (!Number.isFinite(nextManual)) return ctx.fail("Escribe una cantidad válida.");
    const before = Number(target.manual_points);
    return ctx.run(target.id, async () => {
      const { error } = await ctx.db.from("players").update({ manual_points: nextManual }).eq("id", target.id);
      if (error) throw error;
      setUndo({ id: target.id, name: target.username, manual: before });
      setRecent((list) => [target.username, ...list.filter((name) => name !== target.username)].slice(0, 6));
      const diff = round2(nextManual - before);
      return `${diff >= 0 ? "+" : ""}${fmtPoints(diff)} puntos para ${target.username} (ahora ${fmtPoints(round2(current + diff))}).`;
    });
  };

  const give = (sign: 1 | -1) => {
    if (!Number.isFinite(value) || value <= 0) return ctx.fail("Escribe una cantidad mayor que 0.");
    return apply(sign * value);
  };

  const revert = () => {
    if (!undo) return;
    const last = undo;
    return ctx.run(last.id, async () => {
      const { error } = await ctx.db.from("players").update({ manual_points: last.manual }).eq("id", last.id);
      if (error) throw error;
      setUndo(null);
      return `Deshecho el último cambio de ${last.name}.`;
    });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void give(1);
  };

  const preview = Number.isFinite(value) && value > 0 && target ? round2(current + value) : null;
  const previewMinus = Number.isFinite(value) && value > 0 && target ? round2(current - value) : null;

  return (
    <form className="quick-points" onSubmit={submit}>
      <h3>⚡ Dar puntos rápido</h3>
      <p className="muted help">Escribe el nombre, toca una cantidad y listo. Si te equivocas, pulsa “Deshacer”.</p>
      <div className="qp-grid">
        <div>
          <div className="field" style={{ margin: 0 }}>
            <label>JUGADOR</label>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Empieza a escribir un nombre…" autoComplete="off" />
          </div>
          <div className="qp-chips">
            {(needle ? matches : recent.map((name) => players.find((p) => p.username === name)).filter((p): p is Player => !!p)).map((player) => (
              <button type="button" key={player.id} className="qp-chip" style={target?.id === player.id ? { borderColor: "var(--accent)" } : undefined} onClick={() => setQuery(player.username)}>
                {player.username}
              </button>
            ))}
            {!needle && !recent.length && <span className="muted">Los últimos jugadores a los que des puntos aparecerán aquí.</span>}
          </div>
        </div>
        <div>
          <div className="field" style={{ margin: 0 }}>
            <label>CANTIDAD</label>
            <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Ej: 12,5" />
          </div>
          <div className="qp-chips">
            {CHIPS.map((n) => (
              <button type="button" key={n} className="qp-chip pos" disabled={!target || !!ctx.busy} onClick={() => apply(n)} title={`Sumar ${n} al instante`}>
                +{n}
              </button>
            ))}
          </div>
          <div className="qp-chips">
            {[1, 5, 10].map((n) => (
              <button type="button" key={n} className="qp-chip neg" disabled={!target || !!ctx.busy} onClick={() => apply(-n)} title={`Restar ${n} al instante`}>
                −{n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="qp-preview">
        {target ? (
          <>
            <span>
              <b>{target.username}</b> · puesto {info ? `#${info.rank}` : "—"}
            </span>
            <span>Puntos: <b>{fmtPoints(current)}</b></span>
            {preview !== null && <span className="muted">→ sumando: {fmtPoints(preview)} · restando: {fmtPoints(previewMinus)}</span>}
          </>
        ) : (
          <span className="muted">{needle && matches.length > 1 ? "Elige uno de los jugadores de arriba." : "Elige un jugador para empezar."}</span>
        )}
      </div>
      <div className="qp-actions">
        <button className="primary" disabled={!target || !!ctx.busy}>Sumar</button>
        <button type="button" className="secondary" disabled={!target || !!ctx.busy} onClick={() => give(-1)}>Restar</button>
        <button type="button" className="secondary" disabled={!target || !!ctx.busy || !Number.isFinite(value) || value < 0} onClick={() => apply(null, value)}>Fijar total en esa cantidad</button>
        {undo && (
          <button type="button" className="secondary" disabled={!!ctx.busy} onClick={revert}>
            ↶ Deshacer ({undo.name})
          </button>
        )}
      </div>
    </form>
  );
}
