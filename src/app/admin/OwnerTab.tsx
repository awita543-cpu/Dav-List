"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fmtPoints, parsePoints, round2 } from "@/lib/points";
import { sortUnrated } from "@/lib/unrated";
import type { Completion, Ctx, Demon, Player, Ranked, UnratedLevel } from "./types";

type Log = { id: string; email: string | null; action: string; created_at: string };

type OwnerProps = {
  ctx: Ctx;
  players: Player[];
  rankings: Ranked[];
  demons: Demon[];
  unrated: UnratedLevel[];
  completions: Completion[];
  pending: number;
};

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

const csvCell = (value: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const toCsv = (rows: unknown[][]) => "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\n");
const today = () => new Date().toISOString().slice(0, 10);

export function OwnerTab({ ctx, players, rankings, demons, unrated, completions, pending }: OwnerProps) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [logQuery, setLogQuery] = useState("");
  const [days, setDays] = useState("30");
  const [logDays, setLogDays] = useState("90");
  const [site, setSite] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState("");
  const [maintenance, setMaintenance] = useState("");
  const [scope, setScope] = useState<"all" | "top" | "country" | "zero">("top");
  const [topN, setTopN] = useState("10");
  const [country, setCountry] = useState("");
  const [bulk, setBulk] = useState("");
  const [sign, setSign] = useState<1 | -1>(1);

  const loadLogs = useCallback(async () => {
    const { data } = await ctx.db.from("audit_log").select("id,email,action,created_at").order("created_at", { ascending: false }).limit(300);
    setLogs((data ?? []) as Log[]);
  }, [ctx.db]);

  const loadSite = useCallback(async () => {
    const { data } = await ctx.db.from("site_settings").select("key,value");
    const map: Record<string, string> = {};
    for (const row of (data ?? []) as { key: string; value: string }[]) map[row.key] = row.value;
    setSite(map);
    setAnnouncement(map.announcement ?? "");
    setMaintenance(map.maintenance_text ?? "");
  }, [ctx.db]);

  useEffect(() => {
    loadLogs();
    loadSite();
  }, [loadLogs, loadSite]);

  const setting = (key: string, value: string, text: string) =>
    ctx.run(`set-${key}`, async () => {
      const { error } = await ctx.db.from("site_settings").upsert({ key, value, updated_at: new Date().toISOString(), updated_by: ctx.userId }, { onConflict: "key" });
      if (error) throw error;
      await loadSite();
      return text;
    });

  const askWord = (text: string) => window.prompt(`${text}\n\nEscribe BORRAR para confirmar:`)?.trim() === "BORRAR";
  const askYes = (text: string) => window.confirm(text);

  /* ---------- resumen ---------- */
  const totalPoints = useMemo(() => rankings.reduce((sum, row) => sum + Number(row.points), 0), [rankings]);
  const banned = players.filter((player) => player.is_banned).length;
  const approved = completions.filter((item) => item.status === "approved").length;
  const stats: [string, string][] = [
    ["Jugadores", String(players.length)],
    ["Demons", String(demons.length)],
    ["Sin rate", String(unrated.length)],
    ["Runs aprobadas", String(approved)],
    ["Envíos pendientes", String(pending)],
    ["Baneados", String(banned)],
    ["Puntos en juego", fmtPoints(totalPoints)],
    ["Líder", rankings[0] ? `${rankings[0].username}` : "—"],
  ];

  /* ---------- puntos masivos ---------- */
  const countries = useMemo(() => [...new Set(players.map((player) => player.country).filter((c): c is string => !!c))].sort(), [players]);
  const targets = useMemo(() => {
    const n = Math.max(1, Math.floor(Number(topN)) || 1);
    if (scope === "all") return players.filter((player) => !player.is_banned);
    if (scope === "top") {
      const ids = new Set(rankings.slice(0, n).map((row) => row.id));
      return players.filter((player) => ids.has(player.id));
    }
    if (scope === "zero") {
      const zero = new Set(rankings.filter((row) => Number(row.points) === 0).map((row) => row.id));
      return players.filter((player) => zero.has(player.id));
    }
    return country ? players.filter((player) => player.country === country) : [];
  }, [scope, topN, country, players, rankings]);

  const applyBulk = () => {
    const value = parsePoints(bulk);
    if (!Number.isFinite(value) || value <= 0) return ctx.fail("Escribe una cantidad mayor que 0.");
    if (!targets.length) return ctx.fail("No hay jugadores en ese grupo.");
    const delta = sign * value;
    if (!askWord(`${delta > 0 ? "Se sumarán" : "Se restarán"} ${fmtPoints(value)} puntos a ${targets.length} jugadores.`)) return;
    return ctx.run("bulk", async () => {
      for (let i = 0; i < targets.length; i += 8) {
        const chunk = targets.slice(i, i + 8);
        const results = await Promise.all(chunk.map((player) => ctx.db.from("players").update({ manual_points: round2(Number(player.manual_points) + delta) }).eq("id", player.id)));
        const failed = results.find((result) => result.error);
        if (failed?.error) throw failed.error;
      }
      setBulk("");
      return `${delta > 0 ? "+" : ""}${fmtPoints(delta)} puntos para ${targets.length} jugadores.`;
    });
  };

  /* ---------- exportaciones ---------- */
  const backup = () =>
    ctx.run("backup", async () => {
      const tables = ["players", "demons", "completions", "submissions", "profiles", "staff", "site_settings", "unrated_levels"];
      const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
      for (const table of tables) {
        const { data, error } = await ctx.db.from(table).select("*");
        if (error) throw new Error(`${table}: ${error.message}`);
        out[table] = data;
      }
      download(`dav-list-backup-${today()}.json`, JSON.stringify(out, null, 2), "application/json");
      return "Copia de seguridad descargada.";
    });

  const exportPlayers = () => {
    const byId = new Map(players.map((player) => [player.id, player]));
    const rows: unknown[][] = [["Puesto", "Jugador", "País", "Puntos", "Completaciones", "Baneado"]];
    rankings.forEach((row, index) => {
      const player = byId.get(row.id);
      rows.push([index + 1, row.username, player?.country ?? "", row.points, row.completions, player?.is_banned ? "sí" : "no"]);
    });
    download(`ranking-jugadores-${today()}.csv`, toCsv(rows), "text/csv");
    ctx.run("noop", async () => "Ranking de jugadores exportado (CSV).");
  };

  const exportDemons = () => {
    const rows: unknown[][] = [["Lista", "Puesto", "Nivel", "Creador", "Puntos", "Activo"]];
    demons.forEach((demon) => rows.push([demon.difficulty, demon.position, demon.name, demon.creator ?? "", demon.points, demon.is_active ? "sí" : "no"]));
    sortUnrated(unrated, "points").forEach((level, index) => rows.push(["unrated", index + 1, level.name, level.creator ?? "", level.points, "sí"]));
    download(`niveles-${today()}.csv`, toCsv(rows), "text/csv");
    ctx.run("noop", async () => "Lista de niveles exportada (CSV).");
  };

  const exportLogs = () => {
    download(`registro-${today()}.csv`, toCsv([["Fecha", "Usuario", "Acción"], ...logs.map((log) => [log.created_at, log.email ?? "", log.action])]), "text/csv");
  };

  /* ---------- herramientas ---------- */
  const unbanAll = () => {
    if (!askYes(`¿Quitar el baneo a los ${banned} jugadores baneados?`)) return;
    return ctx.run("unban-all", async () => {
      const { error } = await ctx.db.from("players").update({ is_banned: false, ban_until: null, ban_reason: null }).eq("is_banned", true);
      if (error) throw error;
      return "Todos los jugadores fueron desbaneados.";
    });
  };

  const reorderUnrated = () =>
    ctx.run("reorder-unrated", async () => {
      const sorted = sortUnrated(unrated, "points");
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i].position === i + 1) continue;
        const { error } = await ctx.db.from("unrated_levels").update({ position: i + 1 }).eq("id", sorted[i].id);
        if (error) throw error;
      }
      return "Lista unrated reordenada por puntos.";
    });

  const clearAnnouncements = () =>
    ctx.run("clear-ann", async () => {
      const { error } = await ctx.db.from("site_settings").upsert(
        [
          { key: "announcement", value: "", updated_at: new Date().toISOString(), updated_by: ctx.userId },
          { key: "maintenance_text", value: "", updated_at: new Date().toISOString(), updated_by: ctx.userId },
        ],
        { onConflict: "key" },
      );
      if (error) throw error;
      await loadSite();
      return "Anuncio y aviso de mantenimiento quitados.";
    });

  /* ---------- zona peligrosa ---------- */
  const deleteSubmissions = async (rows: { id: string; video_path: string | null }[]) => {
    const paths = rows.map((row) => row.video_path).filter((path): path is string => !!path);
    if (paths.length) await ctx.db.storage.from("dav-media").remove(paths);
    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await ctx.db.from("submissions").delete().in("id", rows.slice(i, i + 100).map((row) => row.id));
      if (error) throw error;
    }
  };

  const clearRejected = () => {
    if (!askWord("Se borrarán todos los envíos rechazados y sus vídeos.")) return;
    return ctx.run("clear-rejected", async () => {
      const { data, error } = await ctx.db.from("submissions").select("id,video_path").eq("status", "rejected");
      if (error) throw error;
      await deleteSubmissions(data ?? []);
      await loadLogs();
      return `${data?.length ?? 0} envíos rechazados borrados.`;
    });
  };

  const clearOld = () => {
    const n = Math.floor(Number(days));
    if (!Number.isFinite(n) || n < 1) return ctx.fail("Indica los días (mínimo 1).");
    if (!askWord(`Se borrarán los envíos ya revisados (aprobados o rechazados) de hace más de ${n} días, con sus vídeos.`)) return;
    return ctx.run("clear-old", async () => {
      const limit = new Date(Date.now() - n * 86400000).toISOString();
      const { data, error } = await ctx.db.from("submissions").select("id,video_path").neq("status", "pending").lt("submitted_at", limit);
      if (error) throw error;
      await deleteSubmissions(data ?? []);
      await loadLogs();
      return `${data?.length ?? 0} envíos antiguos borrados.`;
    });
  };

  const clearLogs = () => {
    const n = Math.floor(Number(logDays));
    if (!Number.isFinite(n) || n < 1) return ctx.fail("Indica los días (mínimo 1).");
    if (!askWord(`Se borrarán los registros de actividad de hace más de ${n} días.`)) return;
    return ctx.run("clear-logs", async () => {
      const limit = new Date(Date.now() - n * 86400000).toISOString();
      const { error } = await ctx.db.from("audit_log").delete().lt("created_at", limit);
      if (error) throw new Error(`${error.message}. Ejecuta el schema.sql actualizado para activar esta función.`);
      await loadLogs();
      return "Registros antiguos borrados.";
    });
  };

  const resetPoints = () => {
    if (!askWord("Se pondrán a 0 los puntos manuales de TODOS los jugadores (los puntos de niveles no cambian).")) return;
    return ctx.run("reset-points", async () => {
      const { error } = await ctx.db.from("players").update({ manual_points: 0 }).neq("manual_points", 0);
      if (error) throw error;
      return "Puntos manuales de todos los jugadores puestos a 0.";
    });
  };

  const shownLogs = logs.filter((log) => !logQuery.trim() || `${log.email ?? ""} ${log.action}`.toLowerCase().includes(logQuery.trim().toLowerCase())).slice(0, 120);
  const subsOpen = site.submissions_open !== "no";
  const signupsOpen = site.signups_open !== "no";

  return (
    <section>
      <div className="section-head">
        <h2>👑 Centro de mando</h2>
        <span>CONTROL TOTAL DEL OWNER</span>
      </div>

      <div className="stat-grid">
        {stats.map(([label, value]) => (
          <div className="stat" key={label}>
            <span>{label.toUpperCase()}</span>
            <strong style={{ fontSize: value.length > 9 ? 17 : undefined }}>{value}</strong>
          </div>
        ))}
      </div>

      <div className="owner-grid">
        <div className="form-card">
          <h3>🎛 Controles rápidos</h3>
          <div className="switch-row">
            <div>
              <b>Recibir récords</b>
              <small>{subsOpen ? "Cualquiera puede enviar runs." : "Los envíos están cerrados."}</small>
            </div>
            <button type="button" role="switch" aria-checked={subsOpen} className={`cfg-switch${subsOpen ? " on" : ""}`} disabled={!!ctx.busy} onClick={() => setting("submissions_open", subsOpen ? "no" : "yes", subsOpen ? "Envíos cerrados." : "Envíos abiertos.")}>
              <span className="cfg-track" />
              <span className="cfg-state">{subsOpen ? "Abierto" : "Cerrado"}</span>
            </button>
          </div>
          <div className="switch-row">
            <div>
              <b>Crear cuentas nuevas</b>
              <small>{signupsOpen ? "El registro está abierto." : "Nadie nuevo puede registrarse."}</small>
            </div>
            <button type="button" role="switch" aria-checked={signupsOpen} className={`cfg-switch${signupsOpen ? " on" : ""}`} disabled={!!ctx.busy} onClick={() => setting("signups_open", signupsOpen ? "no" : "yes", signupsOpen ? "Registro cerrado." : "Registro abierto.")}>
              <span className="cfg-track" />
              <span className="cfg-state">{signupsOpen ? "Abierto" : "Cerrado"}</span>
            </button>
          </div>
          <div className="field">
            <label>ANUNCIO EN LA PORTADA</label>
            <input value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="Vacío = sin anuncio" />
            <button className="secondary" disabled={!!ctx.busy || announcement === (site.announcement ?? "")} onClick={() => setting("announcement", announcement.trim(), "Anuncio actualizado.")}>Publicar anuncio</button>
          </div>
          <div className="field">
            <label>AVISO DE MANTENIMIENTO (TODAS LAS PÁGINAS)</label>
            <input value={maintenance} onChange={(e) => setMaintenance(e.target.value)} placeholder="Vacío = sin aviso" />
            <button className="secondary" disabled={!!ctx.busy || maintenance === (site.maintenance_text ?? "")} onClick={() => setting("maintenance_text", maintenance.trim(), "Aviso de mantenimiento actualizado.")}>Publicar aviso</button>
          </div>
        </div>

        <div className="form-card">
          <h3>🎁 Puntos masivos</h3>
          <p className="muted help">Da o quita puntos a un grupo entero de jugadores de una vez (por ejemplo, un evento).</p>
          <div className="field">
            <label>A QUIÉN</label>
            <select value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
              <option value="top">Los primeros del ranking</option>
              <option value="all">Todos los jugadores (sin baneados)</option>
              <option value="country">Los de un país</option>
              <option value="zero">Los que tienen 0 puntos</option>
            </select>
          </div>
          {scope === "top" && (
            <div className="field">
              <label>CUÁNTOS DEL TOP</label>
              <input type="number" min={1} value={topN} onChange={(e) => setTopN(e.target.value)} />
            </div>
          )}
          {scope === "country" && (
            <div className="field">
              <label>PAÍS</label>
              <select value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="">Elige un país…</option>
                {countries.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          )}
          <div className="inline-form">
            <select value={sign} onChange={(e) => setSign(Number(e.target.value) as 1 | -1)} style={{ maxWidth: 120 }}>
              <option value={1}>Sumar</option>
              <option value={-1}>Restar</option>
            </select>
            <input type="number" min="0" step="0.01" placeholder="Puntos para cada uno" value={bulk} onChange={(e) => setBulk(e.target.value)} />
          </div>
          <div className="qp-preview">
            <span>Afecta a <b>{targets.length}</b> jugadores</span>
            <span className="muted">{targets.slice(0, 4).map((player) => player.username).join(", ")}{targets.length > 4 ? "…" : ""}</span>
          </div>
          <button className="primary" disabled={!!ctx.busy || !targets.length} onClick={applyBulk}>{ctx.busy === "bulk" ? "Aplicando…" : "Aplicar a todos"}</button>
        </div>

        <div className="form-card">
          <h3>📤 Exportar y copia de seguridad</h3>
          <p className="muted help">Descarga los datos para guardarlos o abrirlos en Excel / Google Sheets.</p>
          <div className="action-row">
            <button className="primary" disabled={ctx.busy === "backup"} onClick={backup}>{ctx.busy === "backup" ? "Preparando…" : "⬇ Copia completa (JSON)"}</button>
            <button className="secondary" onClick={exportPlayers}>Ranking de jugadores (CSV)</button>
            <button className="secondary" onClick={exportDemons}>Niveles y unrated (CSV)</button>
          </div>
        </div>

        <div className="form-card">
          <h3>🧰 Herramientas</h3>
          <div className="action-row">
            <button className="secondary" disabled={!!ctx.busy} onClick={reorderUnrated}>Reordenar unrated por puntos</button>
            <button className="secondary" disabled={!!ctx.busy || !banned} onClick={unbanAll}>Desbanear a todos ({banned})</button>
            <button className="secondary" disabled={!!ctx.busy} onClick={clearAnnouncements}>Quitar anuncio y mantenimiento</button>
          </div>
        </div>

        <div className="form-card span2">
          <h3>🧾 Registro de actividad</h3>
          <p className="muted help">Lo que ha hecho el equipo en el panel (últimas 300 acciones).</p>
          <div className="inline-form">
            <input type="search" placeholder="🔍 Buscar por persona o acción…" value={logQuery} onChange={(e) => setLogQuery(e.target.value)} />
            <button className="secondary" onClick={loadLogs}>Actualizar</button>
            <button className="secondary" onClick={exportLogs}>CSV</button>
          </div>
          <div className="audit-list">
            {shownLogs.map((log) => (
              <div className="audit-row" key={log.id}>
                <small className="muted">{new Date(log.created_at).toLocaleString("es-CO")} · {log.email ?? "?"}</small>
                <span>{log.action}</span>
              </div>
            ))}
            {!shownLogs.length && <div className="empty panel">No hay actividad que mostrar.</div>}
          </div>
        </div>

        <div className="form-card danger-zone span2">
          <h3>⚠ Zona peligrosa</h3>
          <p className="muted help">Cada acción pide escribir BORRAR. No se puede deshacer: descarga una copia antes.</p>
          <div className="action-row">
            <button className="danger-btn" disabled={!!ctx.busy} onClick={clearRejected}>Borrar envíos rechazados</button>
            <button className="danger-btn" disabled={!!ctx.busy} onClick={resetPoints}>Poner a 0 todos los puntos manuales</button>
          </div>
          <div className="admin-grid">
            <div className="field">
              <label>BORRAR ENVÍOS REVISADOS DE HACE MÁS DE (días)</label>
              <input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
              <button className="danger-btn" disabled={!!ctx.busy} onClick={clearOld}>Borrar envíos antiguos</button>
            </div>
            <div className="field">
              <label>BORRAR REGISTRO DE ACTIVIDAD DE HACE MÁS DE (días)</label>
              <input type="number" min={1} value={logDays} onChange={(e) => setLogDays(e.target.value)} />
              <button className="danger-btn" disabled={!!ctx.busy} onClick={clearLogs}>Borrar registros antiguos</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
