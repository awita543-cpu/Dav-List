"use client";

import { useCallback, useEffect, useState } from "react";
import type { Ctx } from "./types";

type Log = { id: string; email: string | null; action: string; created_at: string };

export function OwnerTab({ ctx }: { ctx: Ctx }) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [days, setDays] = useState("30");

  const loadLogs = useCallback(async () => {
    const { data } = await ctx.db.from("audit_log").select("id,email,action,created_at").order("created_at", { ascending: false }).limit(100);
    setLogs((data ?? []) as Log[]);
  }, [ctx.db]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const backup = () =>
    ctx.run("backup", async () => {
      const tables = ["players", "demons", "completions", "submissions", "profiles", "staff", "site_settings"];
      const out: Record<string, unknown> = { exported_at: new Date().toISOString() };
      for (const table of tables) {
        const { data, error } = await ctx.db.from(table).select("*");
        if (error) throw new Error(`${table}: ${error.message}`);
        out[table] = data;
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `dav-list-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      return "Copia de seguridad descargada.";
    });

  const askWord = (text: string) => window.prompt(`${text}\n\nEscribe BORRAR para confirmar:`)?.trim() === "BORRAR";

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

  const resetPoints = () => {
    if (!askWord("Se pondrán a 0 los puntos manuales de TODOS los jugadores (los puntos de niveles no cambian).")) return;
    return ctx.run("reset-points", async () => {
      const { error } = await ctx.db.from("players").update({ manual_points: 0 }).neq("manual_points", 0);
      if (error) throw error;
      return "Puntos manuales de todos los jugadores puestos a 0.";
    });
  };

  return (
    <section>
      <div className="section-head">
        <h2>Owner</h2>
        <span>AUDITORÍA · COPIA · LIMPIEZA</span>
      </div>

      <div className="form-card">
        <h3>Copia de seguridad</h3>
        <p className="muted help">Descarga un archivo JSON con jugadores, demons, completaciones, envíos, cuentas (sin contraseñas), equipo y ajustes.</p>
        <button className="primary" disabled={ctx.busy === "backup"} onClick={backup}>
          {ctx.busy === "backup" ? "Preparando…" : "⬇ Descargar copia de seguridad"}
        </button>
      </div>

      <div className="form-card">
        <h3>Registro de actividad</h3>
        <p className="muted help">Lo que ha hecho el equipo en el panel (últimas 100 acciones).</p>
        <div className="audit-list">
          {logs.map((log) => (
            <div className="audit-row" key={log.id}>
              <small className="muted">{new Date(log.created_at).toLocaleString("es-CO")} · {log.email ?? "?"}</small>
              <span>{log.action}</span>
            </div>
          ))}
          {!logs.length && <div className="empty panel">Todavía no hay actividad registrada.</div>}
        </div>
        <button className="secondary" onClick={loadLogs}>Actualizar</button>
      </div>

      <div className="form-card danger-zone">
        <h3>Zona peligrosa</h3>
        <p className="muted help">Cada acción pide escribir BORRAR. No se puede deshacer: descarga una copia antes.</p>
        <div className="action-row">
          <button className="danger-btn" disabled={!!ctx.busy} onClick={clearRejected}>Borrar envíos rechazados</button>
          <button className="danger-btn" disabled={!!ctx.busy} onClick={resetPoints}>Poner a 0 todos los puntos manuales</button>
        </div>
        <div className="field">
          <label>BORRAR ENVÍOS REVISADOS DE HACE MÁS DE (días)</label>
          <input type="number" min={1} value={days} onChange={(e) => setDays(e.target.value)} />
          <button className="danger-btn" disabled={!!ctx.busy} onClick={clearOld}>Borrar envíos antiguos</button>
        </div>
      </div>
    </section>
  );
}
